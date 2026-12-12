// ==========================================================================
//  Live view, phone side: mirrors this page to the watch page on your laptop.
//
//  How it works:
//    - PeerJS (free) opens a direct, encrypted connection from her browser to
//      the watch page. Its free cloud service only introduces the two devices;
//      if a direct link isn't possible it relays through PeerJS's free TURN
//      server. Nothing is stored anywhere.
//    - rrweb copies the page's HTML and every change to it (cards flipping,
//      dialogs opening, taps) so the watch page can rebuild her exact screen.
//
//    - Besides the page itself it passes on what the page can't show by
//      itself: every sound effect, every confetti burst, her phone's notch
//      and home-bar margins, and when she switches to another app.
//    - Big messages (the first copy of a page) are zipped before sending,
//      and recording starts when her phone has a quiet moment, so playing
//      stays smooth. A tick every second lets the watch page line up the
//      clocks and play everything back at her pace.
//
//  If the watch page isn't open, this quietly retries in the background and
//  the games work exactly the same. If anything fails, she never sees an error.
//
//  Turn it off on a device with ?live=off in the URL (and back on with ?live=on),
//  for example on your own phone while you test.
// ==========================================================================

import { config } from "./config.js";
import { loadProgress } from "./progress.js";
import { onSfx } from "./audio.js";
import { onBurst } from "./confetti.js";

const VENDOR = new URL("./vendor/", import.meta.url);
const OFF_KEY = "secret-santa-live-off";
const SEEN_KEY = "secret-santa-live-seen";
const RETRY_DELAYS = [1500, 3000, 6000, 10000];
const CHUNK_SIZE = 12000; // characters per message, well under every browser's limit
const ZIP_OVER = 8000;    // zip messages bigger than this (if the watch page can unzip)
const TICK_MS = 1000;     // the clock tick the watch page lines up with

let started = false;
let peer = null;
let conn = null;
let attempt = null;
let retryTimer = null;
let retries = 0;
let recording = false;
let chunkCounter = 0;
let pageInfo = {};
let badge = null;
let readyWaiters = [];
let canUnzip = false;     // the watch page said it can unzip
let capsFrom = null;      // the connection that said so
let capsWaiter = null;
let ticker = null;
let insets = null;
const outbox = [];        // events waiting to be sent, in order
let sending = false;
const familyHandlers = new Set();
const watchHandlers = new Set();

/**
 * fn(kind, text) runs when the family sends something from the watch page:
 * a cheer ("react" or "message"), or "unveil" when they open the big present.
 */
export function onFamilyMessage(fn) {
  familyHandlers.add(fn);
}

/** fn(watching) runs now and whenever the watch page connects or disconnects. */
export function onWatchChange(fn) {
  watchHandlers.add(fn);
  fn(familyWatching());
}

export function familyWatching() {
  return Boolean(conn?.open && recording);
}

// Read the on/off switch right away, before the hub tidies the address bar
const liveAllowed = (() => {
  if (!config.live?.enabled || !config.live.room) return false;
  const choice = new URLSearchParams(location.search).get("live");
  try {
    if (choice === "off") localStorage.setItem(OFF_KEY, "1");
    if (choice === "on") localStorage.removeItem(OFF_KEY);
    return localStorage.getItem(OFF_KEY) !== "1";
  } catch {
    return choice !== "off";
  }
})();

/**
 * Start sending this page to the watch page.
 *   startLive({ page: "Memory", kind: "game" })
 * page is shown to the family; kind is "hub" or "game".
 */
export async function startLive({ page = document.title, kind = "game" } = {}) {
  pageInfo = { page, kind };
  if (started || !liveAllowed) return;
  started = true;

  try {
    await Promise.all([loadScript("peerjs.min.js"), loadScript("rrweb-record.min.js")]);
  } catch {
    settleReady(false);
    return; // offline or blocked: the games still work
  }
  createPeer();

  // No watch page within a few seconds: stop assuming there is one
  setTimeout(() => {
    if (!conn?.open) markWatcherSeen(false);
  }, 8000);
}

function watcherSeenRecently() {
  try {
    return Date.now() - Number(sessionStorage.getItem(SEEN_KEY) ?? 0) < 15 * 60 * 1000;
  } catch {
    return false;
  }
}

function markWatcherSeen(seen) {
  try {
    if (seen) sessionStorage.setItem(SEEN_KEY, String(Date.now()));
    else sessionStorage.removeItem(SEEN_KEY);
  } catch {
    // ignore
  }
}

/** Update what the watch page is told about this page (e.g. at the front door, then inside). */
export function setLivePage(changes) {
  pageInfo = { ...pageInfo, ...changes };
}

/**
 * Resolves true once the watch page is connected, or false as soon as it's
 * clear it isn't open (or after `timeout` ms). Use it to hold a big moment,
 * like the unwrap, for a second so the family doesn't miss it.
 */
export function liveReady(timeout = 3500) {
  if (!started) return Promise.resolve(false);
  if (conn?.open && recording) return Promise.resolve(true);
  // Only wait if the watch page was connected on her last page; otherwise
  // it's probably not open, and she shouldn't wait for nothing
  if (!watcherSeenRecently()) return Promise.resolve(false);
  return new Promise((resolve) => {
    const settle = (value) => {
      clearTimeout(timer);
      readyWaiters = readyWaiters.filter((w) => w !== settle);
      resolve(value);
    };
    const timer = setTimeout(() => settle(false), timeout);
    readyWaiters.push(settle);
  });
}

function settleReady(value) {
  for (const settle of [...readyWaiters]) settle(value);
}

/** Tell the watch page something happened (shown in its feed, and confetti for wins). */
export function liveEvent(tag, payload = {}) {
  if (!recording || !conn?.open) return;
  try {
    window.rrwebRecord.record.addCustomEvent(tag, payload);
  } catch {
    // not recording yet
  }
}

// What the page can't show by itself: her sounds and confetti (played again on the laptop)
onSfx((name, args) => liveEvent("sfx", { n: name, a: args }));
onBurst((shot) => liveEvent("confetti", shot));

// When a touch turns into scrolling, the browser says "pointercancel" instead of
// "pointerup", and rrweb misses that her finger left the screen: say so ourselves
addEventListener("pointercancel", (event) => {
  if (event.pointerType === "touch") liveEvent("touch-up");
}, { capture: true, passive: true });

// ---------- Connection ----------

function peerOptions() {
  const options = { debug: 0, ...(config.live.server ?? {}) };
  if (config.live.iceServers) options.config = { iceServers: config.live.iceServers };
  return options;
}

function createPeer() {
  const p = new window.Peer(undefined, peerOptions()); // random id for this page
  peer = p;
  p.on("open", () => {
    if (p === peer) connect();
  });
  p.on("disconnected", () => {
    // Lost the introduction service (not the watch page). Get back on it.
    if (p === peer && !p.destroyed) p.reconnect();
  });
  p.on("error", (error) => {
    if (p !== peer) return;
    // "peer-unavailable" just means the watch page isn't open right now
    settleReady(false);
    if (["network", "server-error", "socket-error", "socket-closed"].includes(error.type)) {
      scheduleRetry(true);
    } else {
      scheduleRetry();
    }
  });
}

function connect() {
  const owner = peer;
  if (!owner?.open || conn?.open) return;

  // Drop a previous attempt that never got anywhere, without it re-triggering retries
  if (attempt && attempt !== conn) {
    attempt.removeAllListeners();
    attempt.close();
  }

  const next = owner.connect(config.live.room, { reliable: true, serialization: "raw" });
  attempt = next;

  // Give up on this attempt if it hasn't opened in 15 seconds
  const giveUp = setTimeout(() => {
    if (owner === peer && attempt === next && !next.open) scheduleRetry();
  }, 15000);

  next.on("open", () => {
    clearTimeout(giveUp);
    if (owner !== peer) return next.close();
    conn = next;
    retries = 0;
    clearTimeout(retryTimer);
    onConnected();
  });
  next.on("data", (message) => {
    if (typeof message !== "string") return;
    if (message.startsWith("caps:")) {
      canUnzip = message.includes("gzip") && typeof CompressionStream === "function";
      capsFrom = next;
      capsWaiter?.();
    } else if (message === "snapshot") takeSnapshot();
    else if (message[0] === "R") familyHandlers.forEach((fn) => fn("react", message.slice(1, 16)));
    else if (message[0] === "M") familyHandlers.forEach((fn) => fn("message", message.slice(1, 81)));
    else if (message === "U") familyHandlers.forEach((fn) => fn("unveil", ""));
  });
  next.on("close", () => {
    clearTimeout(giveUp);
    if (conn === next) {
      conn = null;
      outbox.length = 0;
      clearInterval(ticker);
      setBadge(false);
    }
    if (owner === peer) scheduleRetry();
  });
  next.on("error", () => {
    if (owner === peer) scheduleRetry();
  });
}

function scheduleRetry(rebuildPeer = false) {
  clearTimeout(retryTimer);
  const delay = RETRY_DELAYS[Math.min(retries, RETRY_DELAYS.length - 1)];
  retries += 1;
  retryTimer = setTimeout(() => {
    if (conn?.open) return;
    if (rebuildPeer || !peer || peer.destroyed) {
      const old = peer;
      peer = null; // so the old one's goodbye events are ignored
      old?.destroy();
      createPeer();
    } else if (peer.disconnected) {
      peer.reconnect(); // fires "open" again, which connects
    } else if (peer.open) {
      connect();
    }
    // otherwise it's still reaching the service, and its "open" will connect
  }, delay);
}

// Say goodbye properly when she leaves the page, so the watch page knows at once
addEventListener("pagehide", () => {
  clearTimeout(retryTimer);
  if (conn?.open) markWatcherSeen(true);
  conn?.close();
  peer?.destroy();
});

// Coming back with the browser's back button can restore this page from memory;
// reconnect in that case
addEventListener("pageshow", (event) => {
  if (event.persisted && started && window.Peer) {
    retries = 0;
    conn = null;
    createPeer();
  }
});

// Try straight away when she comes back to the tab; and tell the family when
// she's off in another app (and back again)
document.addEventListener("visibilitychange", () => {
  const visible = document.visibilityState === "visible";
  liveEvent(visible ? "back" : "away");
  if (visible && started && peer && !conn?.open) {
    retries = 0;
    scheduleRetry();
  }
});

// ---------- Mirroring ----------

async function onConnected() {
  setBadge(true);
  markWatcherSeen(true);
  const here = conn;
  startTicking();

  // Wait (briefly) for the watch page to say it can unzip, then for a quiet
  // moment on her phone: copying the whole page takes a moment
  if (capsFrom !== here) {
    canUnzip = false; // until this watch page says it can
    await new Promise((resolve) => {
      capsWaiter = resolve;
      setTimeout(resolve, 600);
    });
    capsWaiter = null;
  }
  await idle();
  if (conn !== here || !conn?.open) return;

  if (!recording) {
    window.rrwebRecord.record({
      emit: queueEvent,
      blockClass: "live-badge",           // don't mirror the "watching" badge itself
      recordCanvas: false,                // confetti is redrawn on the laptop instead
      inlineImages: false,
      // the laptop loads the same CSS files itself: exact, and much less to send
      // (copying the CSS rule by rule loses some, like "font" with a variable in it)
      inlineStylesheet: false,
      // finger positions every 40 ms, sent every 80 ms so the laptop can follow closely
      sampling: { mousemove: 40, mousemoveCallback: 80, scroll: 50, media: 800, input: "last" },
      slimDOMOptions: {
        script: true,
        comment: true,
        headFavicon: true,
        headWhitespace: true,
        headMetaDescKeywords: true,
        headMetaSocial: true,
        headMetaRobots: true,
        headMetaHttpEquiv: true,
        headMetaAuthorship: true,
        headMetaVerification: true,
      },
    });
    recording = true;
    sendHello();
  } else {
    takeSnapshot();
  }
  setBadge(true); // tells the page the family is watching now (the hug button)
  settleReady(true);
}

function idle() {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: 700 });
    else setTimeout(resolve, 60);
  });
}

function takeSnapshot() {
  try {
    window.rrwebRecord.record.takeFullSnapshot(true);
    sendHello();
  } catch {
    // ignore
  }
}

function sendHello() {
  const progress = loadProgress();
  insets = safeInsets();
  liveEvent("hello", {
    ...pageInfo,
    name: config.recipientName,
    unwrapped: Object.keys(progress.unwrapped),
    runaways: Object.keys(progress.runaways ?? {}).length,
    width: innerWidth,
    height: innerHeight,
    insets,
    away: document.visibilityState === "hidden",
    touch: matchMedia("(pointer: coarse)").matches,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
}

// Her phone's notch and home bar margins (CSS env(safe-area-inset-*)): the
// laptop has none, so it's told hers to lay the page out exactly the same
function safeInsets() {
  try {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;visibility:hidden;pointer-events:none;" +
      "padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    document.documentElement.append(probe);
    const style = getComputedStyle(probe);
    const result = {
      top: parseFloat(style.paddingTop) || 0,
      right: parseFloat(style.paddingRight) || 0,
      bottom: parseFloat(style.paddingBottom) || 0,
      left: parseFloat(style.paddingLeft) || 0,
    };
    probe.remove();
    return result;
  } catch {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
}

let insetTimer = null;
addEventListener("resize", () => {
  clearTimeout(insetTimer);
  insetTimer = setTimeout(() => {
    if (!recording) return;
    const next = safeInsets();
    if (JSON.stringify(next) !== JSON.stringify(insets)) {
      insets = next;
      liveEvent("insets", insets);
    }
  }, 300);
});

// A tick every second with her clock (and whether messages are still queued),
// so the watch page can line up the two clocks
function startTicking() {
  clearInterval(ticker);
  ticker = setInterval(() => {
    if (!conn?.open) return;
    try {
      const waiting = conn.dataChannel?.bufferedAmount ?? 0;
      conn.send(`T${Date.now()}:${waiting > 0 || sending ? 1 : 0}`);
    } catch {
      // closing
    }
  }, TICK_MS);
}

// ---------- Sending, in order ----------
//
// Messages are plain strings: "E{json}" for one event; chunks
// "C{id}:{index}:{count}:{part}" for big ones; or "Z..." chunks of the same
// event zipped (gzip, base64), about eight times smaller for a whole page.

function queueEvent(event) {
  if (!conn?.open) return;
  outbox.push(event);
  if (!sending) pump();
}

async function pump() {
  sending = true;
  while (outbox.length) {
    const event = outbox.shift();
    const channel = conn;
    if (!channel?.open) {
      outbox.length = 0;
      break;
    }
    // a whole page copy: turn it into text in its own moment, so copying the
    // page and packing it up don't block her phone in one long go
    if (event.type === 2) await idle();
    let text;
    try {
      text = JSON.stringify(event);
    } catch {
      continue;
    }
    try {
      if (text.length <= CHUNK_SIZE) {
        channel.send("E" + text);
      } else if (canUnzip && text.length > ZIP_OVER) {
        const zipped = await zip(text).catch(() => null);
        if (zipped && channel.open) sendChunks(channel, "Z", zipped);
        else if (channel.open) sendChunks(channel, "C", text);
      } else {
        sendChunks(channel, "C", text);
      }
    } catch {
      // connection closed while sending; the next connection starts fresh
    }
  }
  sending = false;
}

function sendChunks(channel, kind, text) {
  const id = (chunkCounter += 1);
  const parts = splitSafely(text, CHUNK_SIZE);
  parts.forEach((part, index) => channel.send(`${kind}${id}:${index}:${parts.length}:${part}`));
}

async function zip(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

// Split without cutting an emoji (a surrogate pair) in half
function splitSafely(text, size) {
  const parts = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    const code = text.charCodeAt(end - 1);
    if (end < text.length && code >= 0xd800 && code <= 0xdbff) end -= 1;
    parts.push(text.slice(start, end));
    start = end;
  }
  return parts;
}

// ---------- Badge on her screen while the family is watching ----------

function setBadge(on) {
  // let the page know (e.g. to show the "Send a hug" button)
  queueMicrotask(() => watchHandlers.forEach((fn) => fn(familyWatching())));
  if (on && !badge) {
    badge = document.createElement("div");
    badge.className = "live-badge";
    badge.setAttribute("role", "status");
    badge.innerHTML = `<span class="live-badge__dot" aria-hidden="true"></span>Live met de familie`;
    document.body.append(badge);
  }
  badge?.classList.toggle("is-on", on);
}

// ---------- Helpers ----------

function loadScript(file) {
  return new Promise((resolve, reject) => {
    const src = new URL(file, VENDOR).href;
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}
