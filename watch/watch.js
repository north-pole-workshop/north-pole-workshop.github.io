// ==========================================================================
//  Watch page (laptop side). Waits for her pages to connect, then rebuilds
//  her screen live inside the phone frame using rrweb's replayer.
//
//  It claims the room name from js/config.js on PeerJS's free service, so
//  only one watch page can be open at a time.
// ==========================================================================

import { config } from "../js/config.js";
import { burst, burstInside } from "../js/confetti.js";
import { configureAudio, sfx, setSound, onSoundChange, soundSettings, engineSound } from "../js/audio.js";
import { createPlayout } from "./playout.js";

// The laptop plays the same sound effects she hears (off until someone switches it on)
configureAudio({ key: "secret-santa-watch-sound", defaults: { sound: false, music: false }, allowMusic: false });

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
const cat = config.catName ?? "de kat";
document.title = `Meekijken met ${name}`;
$("watch-title").textContent = `We kijken mee met ${name}`;

// What time it is where she is (config.flight.timeZone), under the title
if (config.flight?.timeZone) {
  try {
    const clock = new Intl.DateTimeFormat("nl-NL", { timeZone: config.flight.timeZone, hour: "2-digit", minute: "2-digit" });
    const local = $("watch-local");
    const tick = () => {
      local.textContent = `Bij ${name} op ${config.flight.from} is het nu ${clock.format(new Date())}`;
    };
    tick();
    local.hidden = false;
    setInterval(tick, 15000);
  } catch {
    // an unknown time zone: leave it out
  }
}
$("cheer-title").textContent = `Moedig ${name} aan`;
$("screen-away-text").textContent = `${name} kijkt even ergens anders`;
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
      } else if (data.kind === "flight") {
        setNow(`${name} zit`, "in het vliegtuig");
        addToFeed(`${name} zit in het vliegtuig naar ${config.flight?.to ?? "huis"}`);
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
      break;

    case "look":
      setNow(`${name} kijkt rond in`, "de woonkamer");
      break;

    case "leave":
      if (data.to) setNow(`${name} gaat naar`, data.to);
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
      break;

    case "letter":
      setNow(`${name} leest`, "het geheime bericht");
      addToFeed("Ze leest het geheime bericht");
      break;

    case "cat":
      addToFeed(`Ze maakte ${config.catName ?? "de kat"} wakker`);
      break;

    case "flight": {
      const from = config.flight?.from ?? "het vliegveld";
      const to = config.flight?.to ?? "huis";
      if (data.step === "gate") {
        setNow(`${name} staat op`, `het vliegveld van ${from}`);
        addToFeed(`${name} staat op het vliegveld van ${from}`);
      } else if (data.step === "board") {
        setNow(`${name} stapt in:`, `de Kerstvlucht naar ${to}`);
        addToFeed(`${name} stapt in! De Kerstvlucht naar ${to} vertrekt`, { big: true });
      } else if (data.step === "takeoff") {
        setNow(`${name} vliegt`, `naar ${to}`);
        addToFeed(`Opgestegen! Dag ${from}`);
      } else if (data.step === "landed") {
        setNow(`${name} is geland in`, to);
        addToFeed(`Geland in ${to}!`, { big: true });
      }
      break;
    }

    case "door":
      if (data.step === "outside") {
        setNow(`${name} staat`, "voor de voordeur");
        addToFeed(`${name} staat voor de voordeur`);
      } else if (data.step === "knock") {
        setNow(`${name} klopt`, "op de deur");
        addToFeed("Klop, klop!");
      } else if (data.step === "inside") {
        setNow(`${name} is`, "binnen!");
        addToFeed(`${name} is binnen!`, { big: true });
      }
      break;

    case "runaway":
      setNow(`${name} ving`, "een ontsnapt koekje");
      addToFeed(`Ze ving een ontsnapt peperkoekmannetje (${data.count} van ${data.total})`);
      runaways = data.count;
      renderShelf();
      break;

    case "runaways-done":
      addToFeed("Alle ontsnapte peperkoekmannetjes zijn gevangen!", { big: true });
      break;

    case "lamp":
      addToFeed(data.on ? "Ze deed de lamp weer aan" : "Ze deed de lamp uit voor gezellig avondlicht");
      break;

    case "sleigh":
      addToFeed("Ze zag de slee van de Kerstman!");
      break;

    case "hug":
      setNow(`${name} stuurt jullie`, "een dikke knuffel!");
      addToFeed(`${name} stuurde de familie een knuffel`, { big: true });
      hugHearts();
      break;

    case "finale":
      setNow("Feest!", "Het sneeuwt binnen");
      addToFeed("Feest! Het sneeuwt binnen in de woonkamer", { big: true });
      burst(innerWidth / 2, innerHeight / 3, 220); // the family celebrates too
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
      break;
    }

    case "unwrap":
      unwrapped.add(data.id);
      renderShelf();
      setNow(`${name} pakt uit`, data.title);
      addToFeed(`Cadeau „${data.title}” open: er zit een hint in!`, { big: true });
      break;

    case "hint":
      setNow(`${name} leest de hint bij`, data.title);
      addToFeed(`Ze leest de hint bij „${data.title}”`, { detail: data.wish ? `Van haar lijstje: ${data.wish}?` : data.heading });
      break;

    case "list":
      setNow(`${name} leest`, "haar verlanglijstje aan de muur");
      addToFeed("Ze leest haar verlanglijstje aan de muur");
      break;

    case "step": {
      const word = data.word ?? "stap"; // the dice game has "potjes"
      setNow(`${name} is bij ${word} ${data.n} van ${data.total}:`, data.name);
      if (data.n > 1) addToFeed(`${word[0].toUpperCase()}${word.slice(1)} ${data.n} van ${data.total}: ${data.name}`);
      break;
    }

    case "step-done": {
      const word = data.word ?? "stap";
      addToFeed(`${word[0].toUpperCase()}${word.slice(1)} ${data.n} klaar: ${"★".repeat(data.stars)}${"☆".repeat(3 - data.stars)}`, { detail: data.name });
      break;
    }

    // ---------- the photo printer game ----------

    case "pair-label":
      setNow(`${name} draait`, "de printer om");
      break;

    case "pair-code":
      setNow(`${name} tikt`, "de kleurcode na");
      break;

    case "paired":
      setNow(`${name} heeft haar printer`, "gekoppeld");
      addToFeed("Printer gekoppeld via bluetooth!", { detail: data.name });
      break;

    case "photo-task":
      setNow(`${name} fotografeert:`, data.title);
      addToFeed(`Foto-opdracht ${data.n} van ${data.total}: ${data.title}`);
      break;

    case "photo":
      addToFeed(`Klik! ${data.title}`, { detail: data.stars ? `${"★".repeat(data.stars)}${"☆".repeat(3 - data.stars)}` : "Mis, nog een keer!" });
      break;

    case "print":
      setNow(`${name} print`, data.caption);
      addToFeed(`Geprint: ${data.caption}`);
      break;

    case "selfie":
      if (data.state === "camera") {
        setNow(`${name} maakt`, "een kerst-selfie");
        addToFeed("Ze maakt een kerst-selfie!");
      } else {
        addToFeed("Geen selfie vandaag: de printer print iets anders");
      }
      break;

    case "photo-sleigh":
      // The sleigh crosses the village every so often: the family hears her bells; the feed stays calm.
      break;

    case "photo-wall":
      setNow(`${name} bewondert`, "haar fotomuur");
      addToFeed(`Haar fotomuur hangt vol: ${data.count} foto's!`, { big: true });
      break;

    // ---------- the dice game ----------

    case "dice-box":
      setNow(`${name} opent`, "de deluxe-doos");
      addToFeed("Ze opent de deluxe-doos: twee dobbelspellen!");
      break;

    case "dice-throw":
      setNow(data.by === "cat" ? `${cat} gooit:` : `${name} gooit:`, data.text);
      break;

    case "dice-hold":
      if (data.text) setNow(`${name} kiest`, data.text);
      break;

    case "dice-cat":
      setNow(`${cat} neemt`, `${data.text}. ${name} kiest uit de rest`);
      break;

    case "dice-move":
      setNow(data.text === "passen" ? `${name} past` : `${name} zet:`, data.text === "passen" ? "deze keer niks" : data.text);
      break;

    case "dice-column":
      addToFeed(`Kolom ${data.col} vol! +${data.points}`);
      break;

    case "dice-mission":
      addToFeed(`Missie ${data.n} van ${data.total} gehaald: ${data.text}`, { big: data.n === data.total });
      break;

    case "dice-wipe":
      if (data.step === "start") setNow(`${name} veegt`, "het bord schoon");
      else if (data.step === "done") addToFeed("Bord schoongeveegd, geen scoreblok nodig");
      else if (data.step === "flipped") addToFeed("Bord omgedraaid: nu Pienter!");
      break;

    case "dice-round":
      addToFeed(`Pienter, ronde ${data.n} van ${data.total}`);
      break;

    case "dice-reroll":
      setNow(`${name} gebruikt`, "een herkansing");
      break;

    case "dice-chain":
      addToFeed(`Kettingreactie! ${data.n} bonussen achter elkaar`, { big: data.n >= 3 });
      break;

    case "dice-score":
      addToFeed(`${data.name}: ${data.total} punten`, { big: true, detail: data.throws ? `in ${data.throws} worpen` : "" });
      break;

    // ---------- the big question at the end ----------

    case "question":
      setNow("Alle spelletjes gespeeld!", "Wat krijgt ze écht?");
      addToFeed("Alle spelletjes gespeeld! Tijd voor de grote vraag...", { big: true });
      break;

    case "guess": {
      const guess = data.wishes?.length ? data.wishes.join(", ") : "geen idee!";
      setNow(`${name} gokt`, guess);
      addToFeed(`${name} gokt: ${guess}`, { big: true });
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
      break;

    case "unveil":
      hideUnveil();
      setNow("Het grote cadeau", "is open!");
      addToFeed(data.real?.length ? `Het grote cadeau is open: ${data.real.join(", ")}!` : "Het grote cadeau is open!", { detail: data.score, big: true });
      burst(innerWidth / 2, innerHeight / 3, 260); // the family celebrates too
      break;

    case "unveil-again":
      addToFeed("Ze bekijkt de onthulling nog eens");
      break;
  }
}

// ==========================================================================
//  Replaying her screen
//
//  Each page she opens gets its own rrweb replayer (a "session"). Messages
//  are decoded in order (big ones arrive zipped), and every event is played
//  at her pace a fraction of a second late (watch/playout.js), so the screen
//  moves as smoothly as it did in her hands. On top of the copy of her page
//  the watch page adds what a page copy can't show: her sounds, confetti,
//  the wrapping paper between pages, and a note when she's away.
// ==========================================================================

const playout = createPlayout();
// for checking the connection from the browser's console: watchStats
const stats = { messages: { E: 0, C: 0, Z: 0, T: 0 }, bytes: 0, margin: () => Math.round(playout.margin()), sessions: () => sessions };
window.watchStats = stats;
const curtain = $("screen-curtain");
let pendingWrap = null;    // the paper she left a page in, until the next page shows
let lastNow = null;        // what the "now" panel said before she went away
let engine = null;         // the plane's engines during the flight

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
    // rrweb's "virtual DOM" is for jumping around in recordings; live, a late change
    // would switch it on and her screen would stop updating. Always the real page.
    useVirtualDom: false,
    insertStyleRules: [
      ".live-badge, .confetti-canvas { display: none !important; }",
      // her selfie camera never leaves her phone: show a note where it would be
      ".viewfinder__video:not([hidden]) + .viewfinder__private { display: flex !important; }",
      "html { scrollbar-width: none; }",
      "::-webkit-scrollbar { display: none; }",
    ],
  });

  const session = {
    conn, layer, replayer,
    started: false, drawn: false,
    width: 390, height: 844, insets: null,
    chunks: new Map(), chain: Promise.resolve(),
    lastHeard: Date.now(),
  };

  replayer.on("resize", ({ width, height }) => {
    session.width = width;
    session.height = height;
    fit();
  });
  replayer.on("fullsnapshot-rebuilded", async () => {
    prepareFrame(session);
    // her CSS files load into the copy now; show it once they're in, so it never flashes unstyled
    const scrolls = session.initialScroll;
    await stylesReady(replayer.iframe?.contentDocument);
    // where things were scrolled to (the living room!) only sticks once the CSS is in
    const mirror = replayer.getMirror();
    for (const [id, left, top] of scrolls ?? []) {
      const node = mirror.getNode(id);
      if (!node) continue;
      if (left) node.scrollLeft = left;
      if (top) node.scrollTop = top;
    }
    show(session);
  });
  replayer.on("custom-event", (event) => {
    try {
      onSessionEvent(session, event.data.tag, event.data.payload ?? {});
    } catch {
      // a hiccup in the feed must never stop her screen
    }
  });

  // If her first screen hasn't arrived after a few seconds, ask for it again
  session.nudge = setTimeout(() => {
    if (!session.drawn && conn.open) conn.send("snapshot");
  }, 7000);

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
  openCurtain(session);
}

// Things only the watch page deals with; the rest goes to the feed
function onSessionEvent(session, tag, data) {
  switch (tag) {
    case "hello":
      session.reducedMotion = Boolean(data.reducedMotion);
      if (data.insets) setInsets(session, data.insets);
      setAway(Boolean(data.away));
      // a phone: her finger shows as a ring when she touches, never as a mouse arrow
      device.classList.toggle("is-touch", data.touch !== false);
      break;
    case "insets":
      setInsets(session, data);
      return;
    case "sfx":
      stats.sounds = (stats.sounds ?? 0) + 1;
      if (typeof data.n === "string") sfx(data.n, ...(Array.isArray(data.a) ? data.a : []));
      return;
    case "engine":
      if (!engine && data.level > 0) engine = engineSound();
      engine?.set(data.level ?? 0, data.seconds ?? 1);
      if (data.stop) {
        engine?.stop(data.seconds ?? 1);
        engine = null;
      }
      return;
    case "confetti":
      stats.confetti = (stats.confetti ?? 0) + 1;
      if (session === shown && data.width) burstInside(screen, data);
      return;
    case "touch-up":
      // her finger left the screen (after a swipe): no ring left behind
      session.layer.querySelector(".replayer-mouse")?.classList.remove("touch-active");
      return;
    case "away":
      setAway(true);
      return;
    case "back":
      setAway(false);
      return;
    case "leave":
      pendingWrap = { wrap: data.wrap, ribbon: data.ribbon, at: Date.now() };
      break;
  }
  onHerEvent(tag, data);
}

// ---------- Decoding her messages, in order ----------

function receive(session, message) {
  if (typeof message !== "string" || !message) return;
  const arrival = Date.now();
  session.lastHeard = arrival;
  stats.messages[message[0]] = (stats.messages[message[0]] ?? 0) + 1;
  stats.bytes += message.length;

  // her clock tick: lines up the clocks (unless messages were queued on her side)
  if (message[0] === "T") {
    const [time, busy] = message.slice(1).split(":");
    if (busy !== "1") playout.sample(Number(time), arrival);
    return;
  }

  // zipped messages are unpacked in the background; everything waits its turn
  session.chain = session.chain
    .then(() => decode(session, message))
    .then((decoded) => {
      if (!decoded) return;
      if (decoded.small) playout.sample(decoded.event.timestamp, arrival);
      play(session, decoded.event);
    })
    .catch(() => {});
}

async function decode(session, message) {
  const kind = message[0];
  if (kind === "E") return { event: JSON.parse(message.slice(1)), small: true };
  if (kind !== "C" && kind !== "Z") return null;

  // C{id}:{index}:{count}:{part} (Z: the same, zipped)
  const a = message.indexOf(":");
  const b = message.indexOf(":", a + 1);
  const c = message.indexOf(":", b + 1);
  const id = message.slice(0, a);
  const index = Number(message.slice(a + 1, b));
  const count = Number(message.slice(b + 1, c));
  const parts = session.chunks.get(id) ?? new Array(count);
  parts[index] = message.slice(c + 1);
  session.chunks.set(id, parts);
  for (let i = 0; i < count; i++) if (parts[i] === undefined) return null;
  session.chunks.delete(id);
  const text = kind === "Z" ? await unzip(parts.join("")) : parts.join("");
  return { event: JSON.parse(text), small: false };
}

async function unzip(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function play(session, event) {
  if (!session.started) {
    // the replayer's clock runs on this laptop's time; play times come from the playout
    session.baseline = Date.now();
    session.clock = performance.now();
    session.replayer.startLive(session.baseline);
    session.started = true;
    guardTimer(session);
  }
  if (event.type === 2) {
    session.initialScroll = scrollsIn(event.data?.node);
    session.bodyId = bodyIn(event.data?.node);
  }
  // A touch on something that was gone by the time she lifted her finger (like
  // the swipe hint) comes without a target, and rrweb would skip it, leaving
  // her finger ring on screen. Point it at the page itself instead.
  if (event.type === 3 && event.data?.source === 2 && event.data.id === -1 && session.bodyId) event.data.id = session.bodyId;
  // Never earlier than "now" on the replayer's clock: rrweb treats a late event as
  // a jump in time (applied in one go, finger rings left hanging), so a late one
  // simply plays on the next frame instead
  const now = session.baseline + (performance.now() - session.clock);
  event.timestamp = Math.max(playout.playAt(event.timestamp), now + 2, session.lastPlay ?? 0);
  session.lastPlay = event.timestamp; // and always in her order
  session.replayer.addEvent(event);
}

// A whole page copy: the id of its <body>
function bodyIn(root) {
  const stack = root ? [root] : [];
  while (stack.length) {
    const node = stack.pop();
    if (node.tagName === "body") return node.id;
    if (node.childNodes) stack.push(...node.childNodes);
  }
  return null;
}

// A whole page copy: where each scrolled element was scrolled to
function scrollsIn(root) {
  const found = [];
  const stack = root ? [root] : [];
  while (stack.length) {
    const node = stack.pop();
    const a = node.attributes;
    if (a && (a.rr_scrollLeft || a.rr_scrollTop)) found.push([node.id, Number(a.rr_scrollLeft) || 0, Number(a.rr_scrollTop) || 0]);
    if (node.childNodes) stack.push(...node.childNodes);
  }
  return found;
}

// If one change can't be applied, rrweb's clock would stop and her screen
// freeze. Catch it, keep playing, and ask her phone for a fresh copy.
function guardTimer(session) {
  const timer = session.replayer.timer;
  if (!timer || timer.__guarded) return;
  timer.__guarded = true;
  const safe = (action) => ({
    ...action,
    doAction: () => {
      try {
        action.doAction();
      } catch (error) {
        console.warn("replay action failed", error);
        resync(session);
      }
    },
  });
  const addAction = timer.addAction?.bind(timer);
  const addActions = timer.addActions?.bind(timer);
  if (addAction) timer.addAction = (action) => addAction(safe(action));
  if (addActions) timer.addActions = (actions) => addActions(actions.map(safe));
}

function resync(session) {
  const now = Date.now();
  if (now - (session.lastResync ?? 0) < 10000 || !session.conn.open) return;
  session.lastResync = now;
  try {
    session.conn.send("snapshot");
  } catch {
    // closing
  }
}

// ---------- Making the copy look exactly like her phone ----------

function stylesReady(doc, timeout = 2500) {
  if (!doc) return Promise.resolve();
  const links = [...doc.querySelectorAll('link[rel~="stylesheet"]')].filter((link) => !link.sheet);
  const loaded = links.map((link) => new Promise((resolve) => {
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener("error", resolve, { once: true });
  }));
  return Promise.race([Promise.all(loaded), new Promise((resolve) => setTimeout(resolve, timeout))]);
}

function prepareFrame(session) {
  const frame = session.replayer.iframe;
  const win = frame?.contentWindow;
  const doc = frame?.contentDocument;
  if (!win || !doc) return;
  if (session.insets) setInsets(session, session.insets);
  smoothScrolling(win);
}

// Her notch and home-bar margins: her CSS uses var(--safe-top, env(...)), and
// the laptop has no notch, so it gets hers
function setInsets(session, insets) {
  session.insets = insets;
  const doc = session.replayer.iframe?.contentDocument;
  if (!doc?.head) return;
  let style = doc.getElementById("watch-insets");
  if (!style) {
    style = doc.createElement("style");
    style.id = "watch-insets";
    doc.head.append(style);
  }
  const px = (v) => `${Math.max(0, Number(v) || 0)}px`;
  style.textContent = `:root { --safe-top: ${px(insets.top)}; --safe-right: ${px(insets.right)}; --safe-bottom: ${px(insets.bottom)}; --safe-left: ${px(insets.left)}; }` +
    // her phone asks for less motion: the laptop can't answer her CSS's media query for her, so copy its rule
    (session.reducedMotion ? " *, *::before, *::after { animation-duration: 1ms !important; animation-iteration-count: 1 !important; transition-duration: 1ms !important; }" : "");
}

// Her scroll positions come in about 20 times a second; glide from one to the
// next (like an online game shows other players) instead of jumping. Each
// glide takes as long as the wait for that position, so the motion is even.
function smoothScrolling(win) {
  const proto = win.Element?.prototype;
  if (!proto || proto.__glide) return;
  const native = proto.scrollTo;
  const glides = new WeakMap();   // element -> { frame, last }
  proto.__glide = true;
  proto.scrollTo = function (a, b) {
    const options = typeof a === "object" && a ? a : { left: a, top: b };
    const el = this;
    const left = options.left ?? el.scrollLeft;
    const top = options.top ?? el.scrollTop;
    const from = { left: el.scrollLeft, top: el.scrollTop };
    const state = glides.get(el) ?? { frame: 0, last: 0 };
    glides.set(el, state);
    if (state.frame) win.cancelAnimationFrame(state.frame);
    const start = win.performance.now();
    const gap = state.last ? start - state.last : 90;
    state.last = start;
    const far = Math.abs(left - from.left) > el.clientWidth * 1.5 || Math.abs(top - from.top) > el.clientHeight * 1.5;
    if (far) {
      state.frame = 0;
      native.call(el, { left, top, behavior: "instant" });
      return;
    }
    const duration = Math.min(180, Math.max(40, gap));
    const step = (now) => {
      // (a frame's timestamp can be a little before `start`: never step backwards)
      const k = Math.min(1, Math.max(0, (now - start) / duration));
      native.call(el, { left: from.left + (left - from.left) * k, top: from.top + (top - from.top) * k, behavior: "instant" });
      state.frame = k < 1 ? win.requestAnimationFrame(step) : 0;
    };
    state.frame = win.requestAnimationFrame(step);
  };
}

// ---------- The wrapping paper between her pages ----------

// Her page covered itself in a present's paper and went to the next page:
// keep the same paper over her screen until that page arrives
function closeCurtain(wrap) {
  curtain.style.setProperty("--wrap", wrap.wrap);
  curtain.style.setProperty("--ribbon", wrap.ribbon);
  curtain.classList.remove("is-open");
  curtain.hidden = false;
}

function openCurtain(session) {
  if (curtain.hidden) return;
  // her own page may still be tearing its paper open: then hers shows
  const doc = session.replayer.iframe?.contentDocument;
  const tearingHerself = doc?.querySelector(".wrap-reveal") || doc?.documentElement.classList.contains("is-arriving");
  if (tearingHerself) {
    curtain.hidden = true;
    return;
  }
  void curtain.offsetWidth;
  curtain.classList.add("is-open");
  setTimeout(() => {
    curtain.hidden = true;
    curtain.classList.remove("is-open");
  }, 1150);
}

// ---------- Away, and connection hiccups ----------

function setAway(away) {
  if (device.classList.contains("is-away") === away) return;
  device.classList.toggle("is-away", away);
  if (away) {
    lastNow = [$("now-label").textContent, $("now-title").textContent];
    setNow(`${name} is even`, "in een andere app");
  } else if (lastNow) {
    setNow(...lastNow);
    lastNow = null;
  }
}

// Nothing from her page for a while, though it's still connected: say so
setInterval(() => {
  const stalled = Boolean(current?.open && shown && Date.now() - shown.lastHeard > 2600) && !device.classList.contains("is-away");
  device.classList.toggle("is-stalled", stalled);
}, 500);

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
  screen.style.setProperty("--k", String(scale)); // her CSS pixels, on this screen
  device.classList.toggle("is-wide", width > height);

  for (const session of sessions) {
    const wrapper = session.layer.querySelector(".replayer-wrapper");
    if (!wrapper) continue;
    const s = Math.min((box.width - bezel - room) / session.width, (box.height - bezel - room) / session.height, 2);
    // a new page takes its size at once; later changes (turning the phone) glide
    if (!wrapper.dataset.fitted) {
      wrapper.style.transition = "none";
      wrapper.style.transform = `scale(${s})`;
      void wrapper.offsetWidth;
      wrapper.style.transition = "";
      wrapper.dataset.fitted = "1";
    } else {
      wrapper.style.transform = `scale(${s})`;
    }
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
    // big messages may come zipped if this browser can unzip them
    try {
      conn.send(typeof DecompressionStream === "function" ? "caps:gzip" : "caps:");
    } catch {
      // closing already
    }
  });

  conn.on("data", (message) => {
    if (conn === current && session) receive(session, message);
  });

  conn.on("close", () => {
    if (conn !== current) return;
    current = null;
    setCheerable(false);
    hideUnveil();
    if (engine) {
      engine.stop(0.6);
      engine = null;
    }
    // Off in another app, and her phone put the page to sleep: keep saying so.
    // Otherwise she's usually just moving to another page. If she left in a
    // present's paper, the paper stays over her screen until the next page
    // tears it open (as on her phone); otherwise the last frame stays, dimmed.
    const away = device.classList.contains("is-away");
    const wrapped = !away && pendingWrap && Date.now() - pendingWrap.at < 8000;
    if (wrapped) closeCurtain(pendingWrap);
    else if (!away) device.classList.add("is-between");
    pendingWrap = null;
    if (!wrapped && !away) setNow(`${name} gaat naar`, "de volgende pagina");
    quietTimer = setTimeout(() => {
      device.classList.remove("is-between");
      curtain.hidden = true;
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
