// ==========================================================================
//  Watch page (laptop side). Waits for her pages to connect, then rebuilds
//  her screen live inside the phone frame using rrweb's replayer.
//
//  It claims the room name from js/config.js on PeerJS's free service, so
//  only one watch page can be open at a time.
// ==========================================================================

import { config } from "../js/config.js";
import { burstFrom, burst } from "../js/confetti.js";
import { configureAudio, sfx, setSound, onSoundChange, soundSettings } from "../js/audio.js";

// The laptop plays sound effects for her big moments (off until someone switches it on)
configureAudio({ key: "secret-santa-watch-sound", defaults: { sound: false, music: false }, allowMusic: false });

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
document.title = `Meekijken met ${name}`;
$("watch-title").textContent = `We kijken mee met ${name}`;
$("cheer-title").textContent = `Moedig ${name} aan`;
$("cheer-input").placeholder = `Typ een berichtje voor ${name}`;
$("cheer-input").setAttribute("aria-label", `Berichtje voor ${name}`);
$("stage").setAttribute("aria-label", `Het scherm van ${name}`);

let peer = null;
let current = null;        // the open connection from her current page
let sessions = [];         // replay layers, newest last
let shown = null;          // the layer on screen
let retries = 0;
let retryTimer = null;
let quietTimer = null;
const unwrapped = new Set();
let runaways = 0;

// ==========================================================================
//  Status and messages
// ==========================================================================

const STATUS = {
  starting: "Opstarten",
  waiting: `Wachten op ${name}`,
  live: "Live",
  offline: "Geen verbinding, opnieuw proberen",
  taken: "Ergens anders geopend",
  off: "Meekijken staat uit",
};

function setStatus(state) {
  $("status").dataset.state = state;
  $("status-text").textContent = STATUS[state];

  const messages = {
    starting: ["Even geduld", "Verbinding maken met de gratis verbindingsdienst."],
    waiting: [`Wachten op ${name}`, "Haar scherm verschijnt hier zodra ze de speurtocht opent."],
    offline: ["Geen verbinding", "Controleer de internetverbinding van deze laptop. Hij probeert het vanzelf opnieuw."],
    taken: ["Deze kamer is al ergens anders open", "Sluit het andere meekijk-tabblad of apparaat, dan neemt deze het over."],
    off: ["Meekijken staat uit", "Zet live.enabled op true in js/config.js."],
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
  const time = new Date().toLocaleTimeString("nl-NL", { hour: "numeric", minute: "2-digit" });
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
    (done === total ? `Alle ${total} spelletjes gespeeld!` : `${done} van ${total} spelletjes gespeeld`) +
    (runaways ? `, ${runaways} ${runaways === 1 ? "ontsnapt koekje" : "ontsnapte koekjes"} gevangen` : "");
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
        if (typeof data.runaways === "number") runaways = data.runaways;
        renderShelf();
      }
      if (data.question === "waiting") showUnveil(data.guess);
      else hideUnveil();
      if (data.kind === "door") {
        setNow(`${name} staat`, "voor de voordeur");
        addToFeed(`${name} staat voor de voordeur`);
      } else if (data.kind === "hub") {
        setNow(`${name} kijkt rond in`, data.page ?? "de woonkamer");
        addToFeed(`Ze kijkt rond in ${data.page ?? "de woonkamer"}`);
      } else {
        setNow(`${name} speelt`, data.page);
        addToFeed(`Ze speelt „${data.page}”`);
      }
      break;

    case "found":
      setNow(`${name} vond het cadeau`, data.title);
      addToFeed(`Cadeau „${data.title}” gevonden ${data.spot}!`, { big: true });
      burstFrom(device, 90);
      sfx("pop");
      break;

    case "album":
      setNow(`${name} bekijkt`, "de foto's aan de muur");
      addToFeed("Ze bekijkt de foto's in de fotolijst");
      break;

    case "globe":
      setNow(`${name} schudt`, "de sneeuwbol");
      addToFeed("Ze schudt de sneeuwbol");
      break;

    case "secret":
      setNow(`${name} vond`, "het geheim!");
      addToFeed("Ze vond een geheime envelop achter de fotolijst!", { big: true });
      burstFrom(device, 160);
      sfx("sparkle");
      break;

    case "letter":
      setNow(`${name} leest`, "het geheime bericht");
      addToFeed("Ze leest het geheime bericht");
      break;

    case "cat":
      addToFeed(`Ze maakte ${config.catName ?? "de kat"} wakker`);
      sfx("mrrp");
      break;

    case "door":
      if (data.step === "outside") {
        setNow(`${name} staat`, "voor de voordeur");
        addToFeed(`${name} staat voor de voordeur`);
      } else if (data.step === "knock") {
        setNow(`${name} klopt`, "op de deur");
        addToFeed("Klop, klop!");
        sfx("knock");
      } else if (data.step === "inside") {
        setNow(`${name} is`, "binnen!");
        addToFeed(`${name} is binnen!`, { big: true });
        sfx("bells");
      }
      break;

    case "runaway":
      setNow(`${name} ving`, "een ontsnapt koekje");
      addToFeed(`Ze ving een ontsnapt peperkoekmannetje (${data.count} van ${data.total})`);
      runaways = data.count;
      renderShelf();
      sfx("squeak");
      break;

    case "runaways-done":
      addToFeed("Alle ontsnapte peperkoekmannetjes zijn gevangen!", { big: true });
      burstFrom(device, 160);
      sfx("fanfare");
      break;

    case "lamp":
      addToFeed(data.on ? "Ze deed de lamp weer aan" : "Ze deed de lamp uit voor gezellig avondlicht");
      break;

    case "sleigh":
      addToFeed("Ze zag de slee van de Kerstman!");
      sfx("bells");
      break;

    case "hug":
      setNow(`${name} stuurt jullie`, "een dikke knuffel!");
      addToFeed(`${name} stuurde de familie een knuffel`, { big: true });
      hugHearts();
      sfx("hug");
      break;

    case "finale":
      setNow("Feest!", "Het sneeuwt binnen");
      addToFeed("Feest! Het sneeuwt binnen in de woonkamer", { big: true });
      burst(innerWidth / 2, innerHeight / 3, 220);
      sfx("fanfare");
      break;

    case "certificate":
      setNow(`${name} bewondert`, "haar diploma");
      addToFeed("Ze bekijkt haar diploma Kerstkampioen");
      break;

    case "certificate-saved":
      addToFeed("Ze heeft haar diploma opgeslagen");
      break;

    case "win": {
      const stars = data.stars ? `${"★".repeat(data.stars)}${"☆".repeat(3 - data.stars)}  ` : "";
      setNow(`${name} heeft gewonnen`, data.title);
      addToFeed(`${name} heeft „${data.title}” gewonnen!`, { detail: `${stars}${data.message ?? ""}`.trim(), big: true });
      burstFrom(device, 260);
      sfx("fanfare");
      break;
    }

    case "unwrap":
      unwrapped.add(data.id);
      renderShelf();
      setNow(`${name} pakt uit`, data.title);
      addToFeed(`Cadeau „${data.title}” open: er zit een hint in!`, { big: true });
      sfx("rip");
      setTimeout(() => {
        burstFrom(device, 260);
        sfx("chime");
      }, 500);
      break;

    case "hint":
      setNow(`${name} leest de hint bij`, data.title);
      addToFeed(`Ze leest de hint bij „${data.title}”`, { detail: data.wish ? `Van haar lijstje: ${data.wish}?` : data.heading });
      break;

    case "list":
      setNow(`${name} leest`, "haar verlanglijstje aan de muur");
      addToFeed("Ze leest haar verlanglijstje aan de muur");
      break;

    case "step":
      setNow(`${name} is bij stap ${data.n} van ${data.total}:`, data.name);
      if (data.n > 1) addToFeed(`Stap ${data.n} van ${data.total}: ${data.name}`);
      break;

    case "step-done":
      addToFeed(`Stap ${data.n} klaar: ${"★".repeat(data.stars)}${"☆".repeat(3 - data.stars)}`, { detail: data.name });
      sfx("chime");
      break;

    // ---------- the big question at the end ----------

    case "question":
      setNow("Alle spelletjes gespeeld!", "Wat krijgt ze écht?");
      addToFeed("Alle spelletjes gespeeld! Tijd voor de grote vraag...", { big: true });
      sfx("chime");
      break;

    case "guess": {
      const guess = data.wishes?.length ? data.wishes.join(", ") : "geen idee!";
      setNow(`${name} gokt`, guess);
      addToFeed(`${name} gokt: ${guess}`, { big: true });
      sfx("blip");
      break;
    }

    case "waiting":
      showUnveil(data.guess);
      setNow(`${name} wacht op`, "jullie teken!");
      addToFeed("Ze is klaar voor de onthulling. Druk op de grote knop!", { big: true });
      sfx("bells");
      break;

    case "opening":
      hideUnveil();
      setNow("Tromgeroffel...", "het cadeau gaat open!");
      sfx("drumroll");
      break;

    case "unveil":
      hideUnveil();
      setNow("Het grote cadeau", "is open!");
      addToFeed(data.real?.length ? `Het grote cadeau is open: ${data.real.join(", ")}!` : "Het grote cadeau is open!", { detail: data.score, big: true });
      burst(innerWidth / 2, innerHeight / 3, 260);
      sfx("fanfare");
      break;

    case "unveil-again":
      addToFeed("Ze bekijkt de onthulling nog eens");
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
      $("message-title").textContent = "Deze browser kan niet meekijken";
      $("message-text").textContent = "Open deze pagina in Chrome, Edge, Firefox of Safari.";
    }
  });
}

// Say goodbye properly when the laptop closes this page, so her phone knows at once
// (she can then open the big present herself instead of waiting for the button)
addEventListener("pagehide", () => {
  clearTimeout(retryTimer);
  try {
    current?.close();
  } catch {
    // already closed
  }
  peer?.destroy();
});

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
    setCheerable(true);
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
    setCheerable(false);
    hideUnveil();
    // Usually she's just moving to another page; keep the last frame up
    device.classList.add("is-between");
    setNow(`${name} gaat naar`, "de volgende pagina");
    quietTimer = setTimeout(() => {
      device.classList.remove("is-between");
      setStatus("waiting");
      setNow(`Wachten tot ${name}`, "terugkomt");
    }, QUIET_AFTER_MS);
  });

  conn.on("error", () => conn.close());
}

// ==========================================================================
//  Cheer her on: reactions and messages that pop up on her screen
// ==========================================================================

const cheer = $("cheer");

function setCheerable(on) {
  cheer.classList.toggle("is-off", !on);
  $("cheer-hint").textContent = on
    ? "Aanmoedigingen verschijnen op haar scherm terwijl ze speelt."
    : `Aanmoedigen werkt zodra ${name} op de site is.`;
}

function sendToHer(text, button) {
  if (!current?.open) return;
  try {
    current.send(text);
  } catch {
    return;
  }
  sfx("blip");
  if (button) {
    button.classList.remove("cheer__sent");
    void button.offsetWidth;
    button.classList.add("cheer__sent");
  }
}

for (const button of cheer.querySelectorAll("[data-react]")) {
  button.addEventListener("click", () => sendToHer(`R${button.dataset.react}`, button));
}
for (const button of cheer.querySelectorAll("[data-say]")) {
  button.addEventListener("click", () => {
    sendToHer(`M${button.dataset.say}`, button);
    addToFeed(`Jullie zeiden: „${button.dataset.say}”`);
  });
}
$("cheer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("cheer-input");
  const text = input.value.trim().slice(0, 60);
  if (!text) return;
  sendToHer(`M${text}`);
  addToFeed(`Jullie zeiden: „${text}”`);
  input.value = "";
});

// ---------- The big moment: you open the big present when you're ready ----------

const unveil = $("unveil");
const unveilButton = $("unveil-btn");

function showUnveil(guess) {
  $("unveil-label").textContent = `${name} wacht op jullie teken!`;
  $("unveil-guess").textContent = guess?.length ? `Haar gok: ${guess.join(", ")}` : guess ? "Haar gok: geen idee!" : "";
  unveilButton.disabled = false;
  unveilButton.textContent = "Maak het grote cadeau open";
  unveil.hidden = false;
}

function hideUnveil() {
  unveil.hidden = true;
}

unveilButton.addEventListener("click", () => {
  if (!current?.open) return;
  sendToHer("U");
  unveilButton.disabled = true;
  unveilButton.textContent = "Daar gaat ie...";
});

function hugHearts() {
  const layer = document.createElement("div");
  layer.className = "hug-hearts";
  for (let i = 0; i < 26; i++) {
    const heart = document.createElement("span");
    heart.textContent = "❤️";
    heart.style.left = `${Math.random() * 100}%`;
    heart.style.setProperty("--s", `${30 + Math.random() * 40}px`);
    heart.style.setProperty("--d", `${2.4 + Math.random() * 1.6}s`);
    heart.style.setProperty("--delay", `${Math.random() * 0.8}s`);
    heart.style.setProperty("--drift", `${(Math.random() - 0.5) * 200}px`);
    layer.append(heart);
  }
  const note = document.createElement("p");
  note.className = "hug-note";
  note.textContent = `Een knuffel van ${name}!`;
  document.body.append(layer, note);
  setTimeout(() => {
    layer.remove();
    note.remove();
  }, 4500);
}

// ==========================================================================
//  Laptop niceties: sound, full screen, keep the screen awake
// ==========================================================================

const soundToggle = $("watch-sound");
soundToggle.addEventListener("click", () => {
  const on = !soundSettings().sound;
  setSound(on);
  if (on) sfx("chime");
});
onSoundChange(({ sound }) => {
  soundToggle.textContent = sound ? "Geluid aan" : "Geluid uit";
  soundToggle.setAttribute("aria-pressed", String(sound));
});

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

$("fullscreen").addEventListener("click", toggleFullscreen);
document.addEventListener("keydown", (event) => {
  if (event.target.closest?.("input, textarea")) return;
  if (event.key === "f" || event.key === "F") toggleFullscreen();
});
document.addEventListener("fullscreenchange", () => {
  $("fullscreen").textContent = document.fullscreenElement ? "Volledig scherm sluiten" : "Volledig scherm";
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
setCheerable(false);
keepAwake();

if (!config.live?.enabled || !config.live.room) {
  setStatus("off");
} else if (!window.Peer || !window.rrwebReplay) {
  setStatus("offline");
  $("message-title").textContent = "Meekijken kon niet laden";
  $("message-text").textContent = "Herlaad de pagina. Blijft het gebeuren? Kijk dan of de map js/vendor/ is geüpload.";
} else {
  createPeer();
}
