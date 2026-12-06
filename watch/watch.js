// ==========================================================================
//  Watch page (laptop side). Waits for her pages to connect, then rebuilds
//  her screen live inside the phone frame using rrweb's replayer.
//
//  It claims the room name from js/config.js on PeerJS's free service, so
//  only one watch page can be open at a time.
// ==========================================================================

import { config } from "../js/config.js";
import { burstFrom } from "../js/confetti.js";

const BUFFER_MS = 300;          // small delay that smooths out network hiccups
const QUIET_AFTER_MS = 20000;   // between pages this long = she's probably gone
const WRAPS = {
  cranberry: ["var(--cranberry)", "var(--gold)"],
  frost: ["var(--frost)", "var(--snow)"],
  gold: ["var(--gold)", "var(--cranberry)"],
  plum: ["var(--plum)", "var(--gold)"],
  holly: ["var(--holly)", "var(--cranberry)"],
};

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const device = $("device");
const screen = $("screen");
const feed = $("feed");

const name = config.recipientName;
document.title = `Watching ${name}`;
$("watch-title").textContent = `Watching ${name}'s quest`;

let peer = null;
let current = null;        // the open connection from her current page
let sessions = [];         // replay layers, newest last
let shown = null;          // the layer on screen
let retries = 0;
let retryTimer = null;
let quietTimer = null;
const unwrapped = new Set();

// ==========================================================================
//  Status and messages
// ==========================================================================

const STATUS = {
  starting: "Starting up",
  waiting: "Waiting for her",
  live: "Live",
  offline: "No connection, retrying",
  taken: "Open somewhere else",
  off: "Live view is off",
};

function setStatus(state) {
  $("status").dataset.state = state;
  $("status-text").textContent = STATUS[state];

  const messages = {
    starting: ["Getting ready", "Connecting to the free relay service."],
    waiting: [`Waiting for ${name}`, "Her screen shows up here as soon as she opens the quest."],
    offline: ["Can't reach the relay service", "Check this laptop's internet connection. Retrying on its own."],
    taken: ["This room is open somewhere else", "Close the other watch tab or device, and this one takes over."],
    off: ["Live view is turned off", "Set live.enabled to true in js/config.js."],
  };

  const showMessage = state !== "live" && !shown;
  $("screen-message").hidden = !showMessage;
  if (messages[state]) {
    $("message-title").textContent = messages[state][0];
    $("message-text").textContent = messages[state][1];
  }
}

function setNow(label, title) {
  $("now-label").textContent = label;
  $("now-title").textContent = title;
}

// The story so far survives a reload of this page (kept for this tab only)
const FEED_KEY = "secret-santa-watch-feed";
let feedItems = [];
try {
  feedItems = JSON.parse(sessionStorage.getItem(FEED_KEY)) ?? [];
} catch {
  feedItems = [];
}

function addToFeed(text, { detail = "", big = false } = {}) {
  if (text === feedItems[0]?.text && !detail) return; // skip repeats from reconnects
  const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  feedItems.unshift({ time, text, detail, big });
  feedItems = feedItems.slice(0, 40);
  try {
    sessionStorage.setItem(FEED_KEY, JSON.stringify(feedItems));
  } catch {
    // fine, it just won't survive a reload
  }
  renderFeed(true);
}

function renderFeed(animateFirst = false) {
  if (!feedItems.length) return;
  feed.replaceChildren(
    ...feedItems.map((entry, index) => {
      const item = document.createElement("li");
      if (entry.big) item.classList.add("is-big");
      if (animateFirst && index === 0) item.classList.add("is-new");
      const time = document.createElement("time");
      time.textContent = entry.time;
      const body = document.createElement("span");
      body.textContent = entry.text;
      item.append(time, body);
      if (entry.detail) {
        const extra = document.createElement("span");
        extra.className = "feed__detail";
        extra.textContent = entry.detail;
        item.append(extra);
      }
      return item;
    }),
  );
}

function renderShelf() {
  const shelf = $("mini-shelf");
  shelf.replaceChildren(
    ...config.presents.map((present) => {
      const [wrap, ribbon] = WRAPS[present.color] ?? WRAPS.cranberry;
      const item = document.createElement("li");
      item.className = "present";
      item.dataset.state = unwrapped.has(present.id) ? "unwrapped" : "wrapped";
      item.title = present.title;
      item.innerHTML = `
        <span class="gift" style="--wrap:${wrap};--ribbon:${ribbon}" aria-hidden="true">
          <span class="gift__box"></span>
          <span class="gift__lid"><span class="gift__bow"></span><span class="gift__knot"></span></span>
        </span>`;
      return item;
    }),
  );
  const total = config.presents.length;
  const done = config.presents.filter((p) => unwrapped.has(p.id)).length;
  $("tally-text").textContent =
    done === total ? `All ${total} presents unwrapped!` : `${done} of ${total} presents unwrapped`;
}

// ==========================================================================
//  Things she does (custom events sent from her pages, in sync with the replay)
// ==========================================================================

function onHerEvent(tag, data = {}) {
  switch (tag) {
    case "hello":
      if (Array.isArray(data.unwrapped)) {
        unwrapped.clear();
        data.unwrapped.forEach((id) => unwrapped.add(id));
        renderShelf();
      }
      if (data.kind === "hub") {
        setNow("She's looking at", "her presents");
        addToFeed("Looking at her presents");
      } else {
        setNow("She's playing", data.page);
        addToFeed(`Playing ${data.page}`);
      }
      break;

    case "win":
      setNow("She won", data.title);
      addToFeed(`Won ${data.title}!`, { detail: data.message, big: true });
      burstFrom(device, 260);
      break;

    case "unwrap":
      unwrapped.add(data.id);
      renderShelf();
      setNow("She's unwrapping", data.title);
      addToFeed(`Unwrapped ${data.title}`, { big: true });
      setTimeout(() => burstFrom(device, 260), 500);
      break;

    case "reveal":
      setNow("She's reading", "the note");
      addToFeed(`Reading the note for ${data.title}`, { detail: data.heading });
      break;
  }
}

// ==========================================================================
//  Replaying her screen
// ==========================================================================

function newSession(conn) {
  const layer = document.createElement("div");
  layer.className = "screen__layer";
  screen.append(layer);

  const replayer = new window.rrwebReplay.Replayer([], {
    root: layer,
    liveMode: true,
    mouseTail: false,
    showWarning: false,
    showDebug: false,
    pauseAnimation: false,   // live mode would otherwise freeze CSS animations (like dialogs fading in)
    triggerFocus: false,     // don't let her page steal focus from this one
    insertStyleRules: [
      ".live-badge, .confetti-canvas { display: none !important; }",
      "html { scrollbar-width: none; }",
      "::-webkit-scrollbar { display: none; }",
    ],
  });

  const session = { conn, layer, replayer, started: false, drawn: false, width: 390, height: 844, chunks: new Map() };

  replayer.on("resize", ({ width, height }) => {
    session.width = width;
    session.height = height;
    fit();
  });
  replayer.on("fullsnapshot-rebuilded", () => show(session));
  replayer.on("custom-event", (event) => onHerEvent(event.data.tag, event.data.payload));

  // If her first screen hasn't arrived after a few seconds, ask for it again
  session.nudge = setTimeout(() => {
    if (!session.drawn && conn.open) conn.send("snapshot");
  }, 6000);

  sessions.push(session);
  return session;
}

function show(session) {
  session.drawn = true;
  clearTimeout(session.nudge);
  if (shown === session) return;

  // Retire older layers now that the new page has drawn
  for (const old of sessions) {
    if (old === session) continue;
    clearTimeout(old.nudge);
    try {
      old.replayer.destroy();
    } catch {
      // already gone
    }
    old.layer.remove();
  }
  sessions = [session];
  shown = session;
  session.layer.classList.add("is-shown");
  $("screen-message").hidden = true;
  fit();
}

function receive(session, message) {
  if (typeof message !== "string") return;
  let text = null;

  if (message[0] === "E") {
    text = message.slice(1);
  } else if (message[0] === "C") {
    // C{id}:{index}:{count}:{part}
    const a = message.indexOf(":");
    const b = message.indexOf(":", a + 1);
    const c = message.indexOf(":", b + 1);
    const id = message.slice(1, a);
    const index = Number(message.slice(a + 1, b));
    const count = Number(message.slice(b + 1, c));
    const parts = session.chunks.get(id) ?? new Array(count);
    parts[index] = message.slice(c + 1);
    session.chunks.set(id, parts);
    if (parts.filter((p) => p !== undefined).length < count) return;
    session.chunks.delete(id);
    text = parts.join("");
  }
  if (!text) return;

  let event;
  try {
    event = JSON.parse(text);
  } catch {
    return;
  }

  if (!session.started) {
    // Use her clock for timing, so a phone that's a few seconds off doesn't matter
    session.replayer.startLive(event.timestamp - BUFFER_MS);
    session.started = true;
  }
  session.replayer.addEvent(event);
}

// Scale her screen to fill the stage, whatever her phone's size or orientation
function fit() {
  const target = shown ?? sessions[sessions.length - 1];
  const width = target?.width ?? 390;
  const height = target?.height ?? 844;

  const box = stage.getBoundingClientRect();
  const bezel = 24;
  const room = 8;
  const scale = Math.min(
    (box.width - bezel - room) / width,
    (box.height - bezel - room) / height,
    2,
  );
  if (!(scale > 0)) return;

  screen.style.width = `${Math.floor(width * scale)}px`;
  screen.style.height = `${Math.floor(height * scale)}px`;
  device.classList.toggle("is-wide", width > height);

  for (const session of sessions) {
    const wrapper = session.layer.querySelector(".replayer-wrapper");
    if (!wrapper) continue;
    const s = Math.min((box.width - bezel - room) / session.width, (box.height - bezel - room) / session.height, 2);
    wrapper.style.transform = `scale(${s})`;
  }
}

new ResizeObserver(fit).observe(stage);

// ==========================================================================
//  Connection (PeerJS)
// ==========================================================================

function peerOptions() {
  const options = { debug: 1, ...(config.live.server ?? {}) };
  if (config.live.iceServers) options.config = { iceServers: config.live.iceServers };
  return options;
}

function createPeer() {
  setStatus(current ? "live" : "starting");
  const p = new window.Peer(config.live.room, peerOptions());
  peer = p;

  p.on("open", () => {
    if (p !== peer) return;
    retries = 0;
    if (!current) setStatus("waiting");
  });

  p.on("connection", (conn) => {
    if (p === peer) accept(conn);
  });

  // Losing the relay service doesn't drop an open connection; just get back on it
  p.on("disconnected", () => {
    if (p === peer && !p.destroyed) p.reconnect();
  });

  p.on("error", (error) => {
    if (p !== peer) return;
    if (error.type === "unavailable-id") {
      // Another watch page holds the room, or this page reloaded faster than
      // the service noticed the old one left. Try again shortly.
      if (!current) setStatus(retries > 1 ? "taken" : "starting");
      retry(3000);
    } else if (["network", "server-error", "socket-error", "socket-closed"].includes(error.type)) {
      if (!current) setStatus("offline");
      retry();
    } else if (error.type === "browser-incompatible") {
      setStatus("offline");
      $("message-title").textContent = "This browser can't watch";
      $("message-text").textContent = "Open this page in Chrome, Edge, Firefox or Safari.";
    }
  });
}

function retry(delay) {
  clearTimeout(retryTimer);
  const wait = delay ?? [2000, 4000, 8000, 15000][Math.min(retries, 3)];
  retries += 1;
  retryTimer = setTimeout(() => {
    const old = peer;
    peer = null;
    old?.destroy();
    createPeer();
  }, wait);
}

function accept(conn) {
  let session = null;

  conn.on("open", () => {
    // Newest page wins; an older connection still open is closed
    const previous = current;
    current = conn;
    if (previous && previous !== conn) previous.close();
    clearTimeout(quietTimer);
    device.classList.remove("is-between");
    session = newSession(conn);
    setStatus("live");
  });

  conn.on("data", (message) => {
    if (conn === current && session) receive(session, message);
  });

  conn.on("close", () => {
    if (conn !== current) return;
    current = null;
    // Usually she's just moving to another page; keep the last frame up
    device.classList.add("is-between");
    setNow("She's moving to", "the next page");
    quietTimer = setTimeout(() => {
      device.classList.remove("is-between");
      setStatus("waiting");
      setNow("Waiting for her", "to come back");
    }, QUIET_AFTER_MS);
  });

  conn.on("error", () => conn.close());
}

// ==========================================================================
//  Laptop niceties: full screen, keep the screen awake
// ==========================================================================

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

$("fullscreen").addEventListener("click", toggleFullscreen);
document.addEventListener("keydown", (event) => {
  if (event.key === "f" || event.key === "F") toggleFullscreen();
});
document.addEventListener("fullscreenchange", () => {
  $("fullscreen").textContent = document.fullscreenElement ? "Exit full screen" : "Full screen";
});

async function keepAwake() {
  try {
    await navigator.wakeLock?.request("screen");
  } catch {
    // not supported, or not allowed yet; a click will try again
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") keepAwake();
});
document.addEventListener("click", keepAwake, { once: true });

// ==========================================================================
//  Go
// ==========================================================================

renderShelf();
renderFeed();
keepAwake();

if (!config.live?.enabled || !config.live.room) {
  setStatus("off");
} else if (!window.Peer || !window.rrwebReplay) {
  setStatus("offline");
  $("message-title").textContent = "Couldn't load the live view";
  $("message-text").textContent = "Reload the page. If it keeps happening, check js/vendor/ was uploaded.";
} else {
  createPeer();
}
