// ==========================================================================
//  Live view, phone side: mirrors this page to the watch page on your laptop.
//
//  How it works:
//    - Two routes to the watch page, tried side by side (js/live-net.js):
//      direct (PeerJS: an encrypted connection straight to the laptop, its
//      free cloud service only introduces the two devices), and a back-up
//      route through free public message brokers (encrypted in the browser
//      first). Direct wins whenever it's up. A watchdog keeps both going: a
//      link that goes quiet is replaced, and nothing ever gives up.
//    - If the automatic route can't find the right laptop, she can type the
//      4-digit code from the watch page (see js/gate.js): both routes then
//      use a private channel for that laptop.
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
//  If the watch page isn't open, this quietly keeps looking in the background
//  (a new visit waits for the family first: js/gate.js). If anything fails,
//  she never sees an error, and a game in progress carries on regardless.
//
//  Turn it off on a device with ?live=off in the URL (and back on with ?live=on),
//  for example on your own phone while you test.
// ==========================================================================

import { config } from "./config.js";
import { loadProgress, firstGift } from "./progress.js";
import { onSfx } from "./audio.js";
import { onBurst } from "./confetti.js";
import { noteLiveEvent } from "./journal.js";
import { watchIds, peerOptions, createRelayHub, relayPossible, randomId } from "./live-net.js";

const VENDOR = new URL("./vendor/", import.meta.url);
const OFF_KEY = "secret-santa-live-off";
const SEEN_KEY = "secret-santa-live-seen";
const CODE_KEY = "secret-santa-live-code";
const CHUNK_SIZE = 12000; // characters per message, well under every browser's limit
const ZIP_OVER = 8000;    // zip messages bigger than this (if the watch page can unzip)
const TICK_MS = 1000;     // the clock tick the watch page lines up with
const DEAD_AFTER = 7000;  // nothing from the watch page this long: that link is gone
const ATTEMPT_MS = 9000;  // a direct attempt that hasn't opened by then is dropped
const RELAY_AFTER = 4000; // the family is on the back-up route and no direct link yet after this: use it
const DIRECT_FIRST = 3000; // a watch page just turned up: give the direct route this long first
const PAGE_ID = randomId(10); // this page, on the back-up route

let started = false;
let peer = null;          // our PeerJS peer (a random name for this page)
let peerBorn = 0;
let peerKick = 0;
let peerPending = false;
let peerFails = 0;        // the introduction service refused or couldn't be reached, this often in a row
let peerNextAt = 0;       // ...so the next try waits until then (1, 2, 4, 8, then every 15 seconds)
const attempts = new Map(); // watch room name -> { conn, born }
const retryAt = new Map();  // watch room name -> earliest next try
const failures = new Map(); // watch room name -> tries in a row
let conn = null;          // the link in use: a direct PeerJS connection, or a RelayLink
let lastFromWatch = 0;
let lookingSince = 0;
let hub = null;           // the back-up route
const channels = [];
let relayWatch = null;    // the watch page as last heard on the back-up route
let watchdog = null;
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
 * a cheer ("react" or "message"), "unveil" when they say she may unwrap a
 * present, "go-on" when the pause is over, or "photo" (then the second
 * argument is { src, caption }).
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

/** False on a device switched off with ?live=off (or when the live view is off in config). */
export function liveAllowedHere() {
  return liveAllowed;
}

/**
 * Start sending this page to the watch page.
 *   startLive({ page: "Memory", kind: "game" })
 * page is shown to the family; kind is "hub" or "game".
 */
export async function startLive({ page = document.title, kind = "game" } = {}) {
  pageInfo = { page, kind };
  if (started || !liveAllowed) return;
  started = true;
  keepScreenOn();

  // rrweb is a must; PeerJS only for the direct route (the back-up route works without it)
  await Promise.allSettled([loadScript("peerjs.min.js"), loadScript("rrweb-record.min.js")]);
  if (!window.rrwebRecord) {
    settleReady(false);
    return; // offline or blocked: the games still work
  }
  lookingSince = Date.now();
  startRelay();
  tick();
  watchdog = setInterval(tick, 1000);

  // No watch page within a few seconds: stop assuming there is one
  setTimeout(() => {
    if (!conn?.open) markWatcherSeen(false);
  }, 8000);
}

// Her phone's screen stays on while the quest is open (no locking while she waits
// for the family's sign, or listens to them on a call). The phone lets go by
// itself when she switches apps; coming back asks again.
let screenLock = null;
async function keepScreenOn() {
  if (!navigator.wakeLock || document.visibilityState !== "visible" || (screenLock && !screenLock.released)) return;
  try {
    screenLock = await navigator.wakeLock.request("screen");
  } catch {
    // not allowed right now (battery saver, say): the screen just behaves as usual
  }
}
document.addEventListener("visibilitychange", () => {
  if (started && document.visibilityState === "visible") keepScreenOn();
});
addEventListener("pointerdown", () => started && keepScreenOn(), { passive: true });

/** The code from the watch page, typed in on her phone (if the automatic route didn't find it). */
export function setLiveCode(code) {
  if (!/^\d{4}$/.test(code)) return;
  try {
    sessionStorage.setItem(CODE_KEY, code);
  } catch {
    // only for this page then
  }
  liveCode = code;
  if (hub) openChannel(code);
  retryAt.clear();
  failures.clear();
  lookingSince = Date.now() - RELAY_AFTER + 1500; // the back-up route may step in quickly now
  tick();
}

let liveCode = (() => {
  try {
    return sessionStorage.getItem(CODE_KEY) ?? "";
  } catch {
    return "";
  }
})();

/** Is either route reaching the outside world at all? (For "check your internet" on her screen.) */
export function liveReachable() {
  return Boolean(peer?.open) || (hub?.up() ?? 0) > 0;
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
  noteLiveEvent(tag, payload); // her book (js/journal.js) hears about it too, watched or not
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
//
// A watchdog runs every second: it keeps a PeerJS peer on the introduction
// service, keeps trying every room name the watch page may hold (the main
// one, two spares, and the code's), and switches to the back-up route when
// the family is there but the direct route won't come up. A link the watch
// page hasn't said anything on for 7 seconds is treated as gone.

const log = (...args) => {
  if (window.__LIVE_DEBUG) console.log("[live]", ...args);
};

// For tests: a look inside (only when a test page asks for it)
if (window.__LIVE_DEBUG) {
  window.__liveState = () => ({
    conn: conn && { kind: conn.kind, open: conn.open, pings: Boolean(conn.pings), to: conn.peer ?? conn.watchId },
    quiet: Date.now() - lastFromWatch,
    peer: peer ? { open: peer.open, disconnected: peer.disconnected, destroyed: peer.destroyed } : null,
    attempts: [...attempts.keys()],
    relayWatch: relayWatch && { id: relayWatch.id, age: Date.now() - relayWatch.heard, code: relayWatch.channel.code },
    relaysUp: hub?.up() ?? 0,
    relaySent: conn?.kind === "relay" ? conn.seq : null,
  });
}

const FATAL = ["network", "server-error", "socket-error", "socket-closed", "unavailable-id", "invalid-id", "ssl-unavailable", "invalid-key"];

function tick() {
  if (!started) return;
  const now = Date.now();

  // a link that has gone quiet is gone (the laptop slept, the network dropped).
  // (Only once the watch page has shown it says "still here" every 2 seconds.)
  if (conn && (conn.pings || conn.kind === "relay") && now - lastFromWatch > DEAD_AFTER) {
    log("quiet for", now - lastFromWatch, "ms");
    dropLink(conn);
  }

  // the direct route: our peer on the introduction service
  if (window.Peer && !peerPending) {
    if (!peer || peer.destroyed) {
      if (now >= peerNextAt) newPeer();
    } else if (!peer.open && now - peerBorn > 12000) newPeer(); // stuck: start over
    else if (peer.disconnected && now - peerKick > 4000) {
      peerKick = now;
      try {
        peer.reconnect();
      } catch {
        newPeer();
      }
    }
  }
  // ...and an attempt at every room name the watch page may hold
  for (const [id, attempt] of attempts) if (now - attempt.born > ATTEMPT_MS) failAttempt(id); // never opened
  if (peer?.open && conn?.kind !== "direct") {
    // (plus the names the watch page says it holds, on the back-up route)
    const told = relayWatch && now - relayWatch.heard < 6000 ? relayWatch.ids : [];
    for (const id of new Set([...watchIds(liveCode), ...told])) {
      if (!attempts.has(id) && now >= (retryAt.get(id) ?? 0)) startAttempt(id);
    }
  }

  // the back-up route: the family is there, but no direct link (yet)
  if (!conn && relayWatch && now - relayWatch.heard < 6000 && now - lookingSince > RELAY_AFTER
    && (!peer?.open || now - relayWatch.first > DIRECT_FIRST)) {
    useLink(new RelayLink(relayWatch));
  }
}

async function newPeer() {
  peerPending = true;
  const old = peer;
  peer = null; // so the old one's goodbye events are ignored
  for (const attempt of attempts.values()) closeQuietly(attempt.conn);
  attempts.clear();
  try {
    old?.destroy();
  } catch {
    // gone
  }
  let p = null;
  try {
    p = new window.Peer(undefined, await peerOptions(0)); // a random name for this page
  } catch {
    // tried again on the next tick
  }
  peerPending = false;
  if (!p) return;
  peer = p;
  peerBorn = Date.now();
  p.on("open", () => {
    if (p !== peer) return;
    peerFails = 0;
    tick();
  });
  p.on("error", (error) => {
    if (p !== peer) return;
    if (error.type === "peer-unavailable") {
      // "Could not connect to peer <name>": the watch page isn't on that name (right now)
      const id = /peer\s+(\S+?)\.?$/i.exec(error.message ?? "")?.[1];
      if (id && attempts.has(id)) failAttempt(id);
      return;
    }
    if (FATAL.includes(error.type)) {
      peerBorn = 0; // a new one is built, after a pause that grows while it keeps failing
      peerFails += 1;
      peerNextAt = Date.now() + Math.min(15000, 1000 * 2 ** Math.min(peerFails - 1, 4));
      try {
        p.destroy();
      } catch {
        // gone
      }
    }
  });
}

function startAttempt(id) {
  let c;
  try {
    c = peer.connect(id, { reliable: true, serialization: "raw", metadata: { page: PAGE_ID } });
  } catch {
    c = null;
  }
  if (!c) {
    retryAt.set(id, Date.now() + 2000);
    return;
  }
  const attempt = { conn: c, born: Date.now() };
  attempts.set(id, attempt);
  c.kind = "direct";
  c.on("open", () => {
    if (attempts.get(id) === attempt) attempts.delete(id);
    failures.delete(id);
    // two names of the same watch page answered at once: both sides keep the one whose
    // name sorts first (so they never each drop a different one)
    if (conn?.kind === "direct" && conn.open && conn !== c && !(id < conn.peer)) return closeQuietly(c);
    useLink(c);
  });
  c.on("data", (message) => {
    if (conn === c) fromWatch(message);
  });
  const gone = () => {
    if (attempts.get(id) === attempt) failAttempt(id, false);
    if (conn === c) linkGone(c);
  };
  c.on("close", gone);
  c.on("error", gone);
}

/** That room name didn't answer: try it again a little later (1, 2, 4, 8, then every 10 seconds). */
function failAttempt(id, close = true) {
  const attempt = attempts.get(id);
  attempts.delete(id);
  if (close && attempt) closeQuietly(attempt.conn);
  const count = (failures.get(id) ?? 0) + 1;
  failures.set(id, count);
  retryAt.set(id, Date.now() + Math.min(10000, 1000 * 2 ** Math.min(count - 1, 4)));
}

function closeQuietly(link) {
  if (!link) return;
  try {
    if (link.kind === "relay") link.close();
    else {
      link.removeAllListeners?.();
      link.close();
    }
  } catch {
    // already closed
  }
}

/** Start using a link: a direct one always wins over the back-up route. */
function useLink(link) {
  log("using", link.kind, link.peer ?? link.watchId);
  const old = conn;
  conn = link;
  lastFromWatch = Date.now();
  retryAt.clear();
  failures.clear();
  if (old && old !== link) closeQuietly(old);
  if (link.kind === "direct") {
    // other names still on their way: those that sort after this one aren't needed. One that
    // sorts first may still open, and the watch page would keep that one: let it finish.
    for (const [id, attempt] of attempts) {
      if (attempt.conn === link || id < link.peer) continue;
      closeQuietly(attempt.conn);
      attempts.delete(id);
    }
  }
  onConnected();
}

/** The link closed (or went quiet): look again straight away. */
function linkGone(link) {
  if (conn !== link) return;
  log("link gone", link.kind, link.peer ?? link.watchId);
  conn = null;
  outbox.length = 0;
  clearInterval(ticker);
  setBadge(false);
  lookingSince = Date.now();
  retryAt.clear();
  failures.clear();
  setTimeout(tick, 0);
}

function dropLink(link) {
  closeQuietly(link);
  linkGone(link);
}

/** Something from the watch page (on either route). */
function fromWatch(message) {
  lastFromWatch = Date.now();
  if (typeof message !== "string") return;
  if (message.startsWith("caps:")) {
    canUnzip = message.includes("gzip") && typeof CompressionStream === "function";
    if (message.includes("ping") && conn) conn.pings = true;
    capsFrom = conn;
    capsWaiter?.();
  } else if (message === "snapshot") takeSnapshot();
  else if (message[0] === "F") photoPart(message);
  else if (message[0] === "R") familyHandlers.forEach((fn) => fn("react", message.slice(1, 16)));
  else if (message[0] === "M") familyHandlers.forEach((fn) => fn("message", message.slice(1, 81)));
  else if (message === "U") familyHandlers.forEach((fn) => fn("unveil", ""));
  else if (message === "G") familyHandlers.forEach((fn) => fn("go-on", "")); // the pause is over
  else if (message === "P" && conn) conn.pings = true; // the watch page saying it's still there
}

// A photo from the family (the watch page's camera) comes in pieces, so it fits
// through every route: "Fh|id|pieces|caption", then "Fd|id|n|part" for each piece.
const photosComing = new Map(); // id -> { parts, caption, got, t }
const PHOTO_MAX = 700000; // characters: far more than a photo from the watch page needs

function photoPart(message) {
  const [kind, id, n, ...rest] = message.split("|");
  const now = Date.now();
  for (const [key, photo] of photosComing) if (now - photo.t > 60000) photosComing.delete(key); // never finished
  if (!/^[\w-]{1,24}$/.test(id ?? "")) return;
  if (kind === "Fh") {
    const pieces = Number(n);
    if (!Number.isInteger(pieces) || pieces < 1 || pieces > 80) return;
    photosComing.set(id, { parts: new Array(pieces), caption: rest.join("|").slice(0, 40), got: 0, t: now });
  } else if (kind === "Fd") {
    const photo = photosComing.get(id);
    const at = Number(n);
    if (!photo || !Number.isInteger(at) || at < 0 || at >= photo.parts.length || photo.parts[at] !== undefined) return;
    photo.parts[at] = rest.join("|");
    photo.got += 1;
    if (photo.got < photo.parts.length) return;
    photosComing.delete(id);
    const src = photo.parts.join("");
    if (src.length > PHOTO_MAX || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src)) return;
    familyHandlers.forEach((fn) => fn("photo", { src, caption: photo.caption }));
  }
}

// ---------- The back-up route ----------

class RelayLink {
  constructor({ id, broker, channel }) {
    this.kind = "relay";
    this.open = true;
    this.watchId = id;
    this.broker = broker;
    this.channel = channel;
    this.queue = [];
    this.seq = 0;
    this.timer = null;
    channel.send("p", { k: "hi", p: PAGE_ID, to: id }, broker);
  }

  /** Messages go out in small batches (every 40 ms), in order. */
  send(text) {
    if (!this.open) throw new Error("closed");
    this.queue.push(text);
    if (!this.timer) this.timer = setTimeout(() => this.flush(), 40);
  }

  flush() {
    this.timer = null;
    if (!this.open || !this.queue.length) return;
    const batch = [];
    let size = 0;
    while (this.queue.length && (!batch.length || size + this.queue[0].length < 24000)) {
      const text = this.queue.shift();
      batch.push(text);
      size += text.length;
    }
    this.channel.send("p", { k: "d", p: PAGE_ID, to: this.watchId, s: this.seq++, m: batch }, this.broker);
    if (this.queue.length) this.timer = setTimeout(() => this.flush(), 10);
  }

  get bufferedAmount() {
    return this.queue.length + this.channel.buffered(this.broker);
  }

  close() {
    if (!this.open) return;
    this.flush();
    this.open = false;
    clearTimeout(this.timer);
    this.channel.send("p", { k: "bye", p: PAGE_ID, to: this.watchId }, this.broker);
  }
}

async function startRelay() {
  if (!relayPossible()) return;
  hub = createRelayHub();
  await openChannel("");
  if (liveCode) await openChannel(liveCode);
}

async function openChannel(code) {
  if (!hub || channels.some((ch) => ch.code === code)) return;
  const channel = await hub.channel({ code });
  channels.push(channel);
  channel.listen("w", (message, broker) => fromRelay(message, broker, channel));
}

function fromRelay(message, broker, channel) {
  const now = Date.now();
  if (message?.k === "hb") {
    // the watch page is there. With several, the newest one (or the one with her code) wins.
    const better = !relayWatch || now - relayWatch.heard > 6000
      || (channel.code && !relayWatch.channel.code)
      || (message.t > relayWatch.t && Boolean(channel.code) === Boolean(relayWatch.channel.code));
    if (better) {
      // a watch page we hadn't heard before: try the direct route to it straight away
      // (and give that a moment before settling for the back-up route)
      const fresh = relayWatch?.id !== message.w;
      relayWatch = { id: message.w, t: message.t, broker, heard: now, channel, first: fresh ? now : relayWatch.first, ids: fresh ? [] : relayWatch.ids };
      if (fresh && conn?.kind !== "direct") {
        retryAt.clear();
        failures.clear();
      }
    } else if (relayWatch.id === message.w && relayWatch.broker === broker) relayWatch.heard = now;
    else if (relayWatch.id === message.w && !hub.isUp(relayWatch.broker)) Object.assign(relayWatch, { broker, heard: now });
    if (relayWatch.id === message.w && Array.isArray(message.ids)) {
      // the room names it holds: one it didn't hold before, knock there straight away
      const ids = message.ids.filter((id) => typeof id === "string" && /^[\w-]{1,64}$/.test(id)).slice(0, 6);
      for (const id of ids) if (!relayWatch.ids.includes(id) && !attempts.has(id)) retryAt.delete(id);
      relayWatch.ids = ids;
    }
    if (conn?.kind === "relay" && conn.watchId === message.w) {
      if (conn.broker === broker) lastFromWatch = now;
      else if (!hub.isUp(conn.broker)) {
        // the broker it was using went away: carry on through this one, with a fresh copy of the page
        conn.broker = broker;
        lastFromWatch = now;
        takeSnapshot();
      }
    }
    return;
  }
  if (message?.to !== PAGE_ID || conn?.kind !== "relay" || conn.watchId !== message.w) return;
  if (message.k === "d") {
    for (const text of message.m ?? []) fromWatch(text);
  } else if (message.k === "bye") {
    conn.open = false;
    linkGone(conn);
  }
}

// Say goodbye properly when she leaves the page, so the watch page knows at once
addEventListener("pagehide", () => {
  if (conn?.open) markWatcherSeen(true);
  closeQuietly(conn);
  clearInterval(watchdog);
  try {
    peer?.destroy();
  } catch {
    // gone
  }
  const closing = hub; // (after the goodbye has gone out; and not a new one, should the page come back)
  setTimeout(() => closing?.close(), 0);
});

// Coming back with the browser's back button can restore this page from memory;
// look for the watch page again in that case
addEventListener("pageshow", (event) => {
  if (event.persisted && started) {
    conn = null;
    lookingSince = Date.now();
    retryAt.clear();
    failures.clear();
    peerFails = 0;
    peerNextAt = 0;
    clearInterval(watchdog);
    watchdog = setInterval(tick, 1000);
    // the back-up route was closed when she left: open it again
    hub = null;
    channels.length = 0;
    relayWatch = null;
    startRelay();
    if (window.Peer) newPeer();
  }
});

// Try straight away when she comes back to the tab; and tell the family when
// she's off in another app (and back again)
document.addEventListener("visibilitychange", () => {
  const visible = document.visibilityState === "visible";
  liveEvent(visible ? "back" : "away");
  if (visible && started) lookAgainNow();
});

// Her phone is back on the internet (out of the lift, Wi-Fi back): look again straight away
addEventListener("online", () => {
  if (started) lookAgainNow();
});

function lookAgainNow() {
  retryAt.clear();
  failures.clear();
  peerNextAt = 0;
  hub?.kick();
  tick();
}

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
    firstGift: firstGift()?.state ?? null, // her first present: "coming", "due", "paused" or "done" (not which one)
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
      const waiting = conn.kind === "relay" ? conn.bufferedAmount : conn.dataChannel?.bufferedAmount ?? 0;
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
    badge.innerHTML = `<span class="live-badge__dot" aria-hidden="true"></span><span>Live<span class="live-badge__who"> met de familie</span></span>`;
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
