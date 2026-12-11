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
//  If the watch page isn't open, this quietly retries in the background and
//  the games work exactly the same. If anything fails, she never sees an error.
//
//  Turn it off on a device with ?live=off in the URL (and back on with ?live=on),
//  for example on your own phone while you test.
// ==========================================================================

import { config } from "./config.js";
import { loadProgress } from "./progress.js";

const VENDOR = new URL("./vendor/", import.meta.url);
const OFF_KEY = "secret-santa-live-off";
const SEEN_KEY = "secret-santa-live-seen";
const RETRY_DELAYS = [1500, 3000, 6000, 10000];
const CHUNK_SIZE = 12000; // characters per message, well under every browser's limit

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
    if (message === "snapshot") takeSnapshot();
    else if (message[0] === "R") familyHandlers.forEach((fn) => fn("react", message.slice(1, 16)));
    else if (message[0] === "M") familyHandlers.forEach((fn) => fn("message", message.slice(1, 81)));
    else if (message === "U") familyHandlers.forEach((fn) => fn("unveil", ""));
  });
  next.on("close", () => {
    clearTimeout(giveUp);
    if (conn === next) {
      conn = null;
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

// Try straight away when she comes back to the tab
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && started && peer && !conn?.open) {
    retries = 0;
    scheduleRetry();
  }
});

// ---------- Mirroring ----------

function onConnected() {
  setBadge(true);
  markWatcherSeen(true);
  if (!recording) {
    window.rrwebRecord.record({
      emit: send,
      blockClass: "live-badge",           // don't mirror the "watching" badge itself
      recordCanvas: false,                // confetti is redrawn on the laptop instead
      sampling: { mousemove: 40, scroll: 50, input: "last" },
      inlineImages: false,
    });
    recording = true;
    sendHello();
  } else {
    takeSnapshot();
  }
  settleReady(true);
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
  liveEvent("hello", {
    ...pageInfo,
    name: config.recipientName,
    unwrapped: Object.keys(progress.unwrapped),
    runaways: Object.keys(progress.runaways ?? {}).length,
    width: innerWidth,
    height: innerHeight,
  });
}

// Messages are plain strings: "E{json}" for one event, or chunks
// "C{id}:{index}:{count}:{part}" for big ones like the first snapshot.
function send(event) {
  if (!conn?.open) return;
  const text = JSON.stringify(event);
  try {
    if (text.length <= CHUNK_SIZE) {
      conn.send("E" + text);
      return;
    }
    const id = (chunkCounter += 1);
    const parts = splitSafely(text, CHUNK_SIZE);
    parts.forEach((part, index) => conn.send(`C${id}:${index}:${parts.length}:${part}`));
  } catch {
    // connection closed while sending; the next connection starts fresh
  }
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
