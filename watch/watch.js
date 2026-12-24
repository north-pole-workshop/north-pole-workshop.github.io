// ==========================================================================
//  Watch page (laptop side). Waits for her pages to connect, then rebuilds
//  her screen live inside the phone frame using rrweb's replayer.
//
//  Her phone can reach it two ways (js/live-net.js): directly, on the room
//  name from js/config.js (or a spare, or this laptop's code) on PeerJS's
//  free service; or through the back-up route of public message servers.
//  The newest watch page wins: an older one steps aside when asked.
// ==========================================================================

import { VERSION } from "../js/version.js";
import { config } from "../js/config.js";
import { burst, burstInside } from "../js/confetti.js";
import { configureAudio, sfx, setSound, onSoundChange, soundSettings, engineSound } from "../js/audio.js";
import { createPlayout } from "./playout.js";
import { watchIds, codeId, peerOptions, createRelayHub, relayPossible, randomId } from "../js/live-net.js";
import { firstGiftAfter, pauseAfterFirstGift } from "../js/progress.js";

// The laptop plays the same sound effects she hears (off until someone switches it on)
configureAudio({ key: "secret-santa-watch-sound", defaults: { sound: false, music: false }, allowMusic: false });

const QUIET_AFTER_MS = 20000;   // between pages this long = she's probably gone
const SAY_AGAIN = 3000;         // a sign she hasn't heard yet is said again this often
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
$("code-text").textContent = `Laat ${name} deze code intikken op haar telefoon:`;
$("watch-here").addEventListener("click", () => location.reload()); // a fresh page takes over again
$("cheer-input").setAttribute("aria-label", `Berichtje voor ${name}`);
$("stage").setAttribute("aria-label", `Het scherm van ${name}`);

let current = null;        // the open connection from her current page
let sessions = [];         // replay layers, newest last
let shown = null;          // the layer on screen
let quietTimer = null;
let given = null;          // your last sign (she may unwrap, she may go on), until her page has heard it
let givenTimer = null;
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
  replaced: "Een ander scherm kijkt nu mee",
  off: "Meekijken staat uit",
};

function setStatus(state) {
  $("status").dataset.state = state;
  $("status-text").textContent = STATUS[state];
  document.body.dataset.state = state;

  const messages = {
    starting: ["Even geduld", "Verbinding maken."],
    waiting: [`Wachten op ${name}`, `Haar scherm verschijnt hier zodra ze de speurtocht opent. Ze kan pas beginnen als jullie meekijken.`],
    offline: ["Geen verbinding", "Controleer de internetverbinding van deze laptop. Hij probeert het vanzelf opnieuw."],
    replaced: ["Een ander scherm kijkt nu mee", "Dit tabblad is ergens anders opnieuw geopend. Wil je hier kijken? Druk op de knop."],
    off: ["Meekijken staat uit", "Zet live.enabled op true in js/config.js."],
  };

  const showMessage = state === "replaced" || (state !== "live" && !shown);
  $("screen-message").hidden = !showMessage;
  $("screen-message").classList.toggle("is-replaced", state === "replaced");
  if (state === "replaced") {
    // hide her old screen: this page doesn't follow her any more
    for (const layer of screen.querySelectorAll(".screen__layer")) layer.hidden = true;
  }
  $("watch-here").hidden = state !== "replaced";
  $("code-box").hidden = state === "off" || state === "replaced";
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

let bookChapter = ""; // the chapter of her book she's reading (one feed line per chapter)

function onHerEvent(tag, data = {}) {
  switch (tag) {
    case "hello":
      if (Array.isArray(data.unwrapped)) {
        unwrapped.clear();
        data.unwrapped.forEach((id) => unwrapped.add(id));
        if (typeof data.runaways === "number") runaways = data.runaways;
        renderShelf();
      }
      forgetOldSign(data);
      if (data.question === "waiting") showUnveil(data.guess);
      else if (data.question === "gift-wait") showGiftSign();
      else hideUnveil();
      if (data.question === "pause") showPause();
      else hidePause();
      headsUp(""); // (unless she's playing the game before her first present: just below)
      if (data.kind === "door") {
        setNow(`${name} staat`, "voor de voordeur");
        addToFeed(`${name} staat voor de voordeur`);
      } else if (data.kind === "flight") {
        setNow(`${name} zit`, "in het vliegtuig");
        addToFeed(`${name} zit in het vliegtuig naar ${config.flight?.to ?? "huis"}`);
      } else if (data.kind === "hub") {
        setNow(`${name} kijkt rond in`, data.page ?? "de woonkamer");
        addToFeed(`Ze kijkt rond in ${data.page ?? "de woonkamer"}`);
      } else if (data.kind === "book") {
        setNow(`${name} leest`, "haar kerstboek");
        addToFeed("Ze leest haar kerstboek");
      } else {
        setNow(`${name} speelt`, data.page);
        addToFeed(`Ze speelt „${data.page}”`);
        announceFirstGift(data);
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
      addToFeed(`Ze maakte ${cat} wakker`);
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
      addToFeed(`Ze ving een ontsnapt peperkoekmannetje (${data.count} van ${data.total}). Hij helpt nu het peperkoekdorp bouwen`);
      runaways = data.count;
      renderShelf();
      break;

    case "runaways-done":
      addToFeed("Alle ontsnapte peperkoekmannetjes zijn gevangen! Ze bouwen nu met z'n vijven", { big: true });
      break;

    case "village":
      addToFeed(`Het peperkoekdorp groeit: ${data.name ?? "een huisje"} is af (${data.built} van ${data.total})`);
      break;

    case "village-done":
      addToFeed("Het peperkoekdorp is af! De molen draait en alle lichtjes branden", { big: true });
      break;

    case "village-look":
      setNow(`${name} kijkt naar`, "het peperkoekdorp");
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

    case "family-photo":
      photoArrived();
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

    // ---------- her Christmas book (boek/) ----------

    case "notebook":
      addToFeed(`Ze probeerde te spieken in het schriftje van ${cat}`);
      break;

    case "book-given":
      setNow(`${cat} geeft ${name}`, "haar kerstboek");
      addToFeed(`${cat} heeft een boek gemaakt over de hele avond, voor ${name}!`, { big: true });
      break;

    case "book-open":
      setNow(`${name} opent`, "haar kerstboek");
      addToFeed(`${name} slaat haar kerstboek open`, { big: true });
      bookChapter = "";
      break;

    case "book-page":
      if (data.chapter && data.chapter !== bookChapter && data.page > 0 && data.page < data.of) {
        bookChapter = data.chapter;
        setNow(`${name} leest`, `„${data.chapter}”`);
        addToFeed(`Ze leest „${data.chapter}”`);
      }
      break;

    case "book-find":
      addToFeed(`Ze vond een verstopt peperkoekmannetje in haar boek (${data.n} van ${data.of})`);
      break;

    case "book-keep":
      if (data.step === "file") addToFeed("Ze heeft haar kerstboek bewaard", { big: true });
      else if (data.step === "print") addToFeed("Ze bewaart haar kerstboek als PDF");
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
      setNow(`${name} vindt een hint in`, data.title);
      addToFeed(`„${data.title}” gaat open: er zit een hint in voor haar verlanglijstje`, { big: true });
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

    // ---------- the jar game (Kerst in een pot) ----------

    case "pot-book":
      setNow(`${name} slaat open:`, "het kerstkookboek");
      addToFeed(`Ze slaat het kerstkookboek van ${cat} open`);
      break;

    case "pot-page":
      setNow(`${name} bladert naar`, data.title);
      break;

    case "pot-recipe":
      setNow(`${name} maakt`, data.title);
      addToFeed(`Ze kiest een recept: ${data.title}`, { big: true });
      break;

    case "pot-jar":
      if (data.ok) setNow(`${name} pakt de pot`, String(data.name).toLowerCase());
      else setNow(`${name} pakt... oeps,`, String(data.name).toLowerCase());
      break;

    case "pot-tare":
      setNow(`${name} drukt op`, "TARRA");
      break;

    case "pot-layer":
      setNow(`${name} weegt af:`, `${data.target} g ${String(data.name).toLowerCase()}`);
      break;

    case "pot-weighed": {
      const amount = `${Number(data.grams).toFixed(1).replace(".", ",")} g`;
      const stars = `${"★".repeat(data.stars)}${"☆".repeat(3 - data.stars)}`;
      if (data.exact) addToFeed(`Precies ${amount} ${String(data.name).toLowerCase()}! Op de gram`, { detail: stars, big: true });
      else addToFeed(`${data.name}: ${amount} (doel ${data.target} g)`, { detail: stars });
      break;
    }

    case "pot-pack":
      setNow(`${name} pakt`, "haar pot in");
      break;

    case "pot-done":
      setNow("Kerst in een pot:", data.title);
      addToFeed(`Ingepakt: ${data.title}, met een strik en een kaartje voor ${name}!`, { big: true });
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
      addToFeed(data.total > 1 ? `Pienter, ronde ${data.n} van ${data.total}` : "Pienter: één ronde");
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

    // ---------- her first real present, and the pause after it ----------

    case "gift1":
      headsUp("");
      showGiftSign();
      setNow(`${name} krijgt`, "haar eerste cadeau!");
      addToFeed(`Er is een écht cadeau voor ${name}! Het hoort bij „${data.title}”. Druk op de knop als jullie klaar zijn`, { big: true });
      sfx("bells");
      break;

    case "gift1-opening":
      signHeard();
      hideUnveil();
      setNow(`${name} mag`, "haar eerste cadeau uitpakken!");
      addToFeed(`${name} mag haar eerste cadeau uitpakken!`, { big: true });
      break;

    case "gift1-open":
      setNow("Haar eerste cadeau:", data.wish);
      addToFeed(`Haar eerste cadeau: ${data.wish}!`, { big: true, detail: `Daar ging „${data.title}” dus over` });
      burst(innerWidth / 2, innerHeight / 3, 220); // the family celebrates too
      break;

    case "pause":
      if (!data.resumed) signHeard(); // a new pause: a sign from before it doesn't count
      showPause();
      setNow("Pauze!", "Nu zijn jullie aan de beurt");
      if (!data.resumed) {
        addToFeed("Pauze! Nu pakken jullie je eigen cadeaus uit", { big: true, detail: `Klaar? Druk op „${name} mag weer verder”` });
        sfx("chime");
        // a good moment for a photo of you with your presents: the button lights up for a while
        $("snap-open").classList.add("is-glowing");
        setTimeout(() => $("snap-open").classList.remove("is-glowing"), 60000);
      }
      break;

    case "her-react":
      floatFromHer(data.e);
      sentToFeed(data.e);
      break;

    case "pause-over":
      signHeard();
      hidePause();
      setNow(`${name} speelt`, "weer verder!");
      addToFeed(data.by === "self" ? `${name} speelt weer verder` : `${name} mag weer verder!`, { big: true, detail: data.minutes ? `Na ${data.minutes} ${data.minutes === 1 ? "minuut" : "minuten"} pauze` : "" });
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
      signHeard();
      hideUnveil();
      setNow(`${name} mag`, "het grote cadeau uitpakken!");
      addToFeed(`${name} mag het grote cadeau uitpakken!`, { big: true });
      break;

    // she unwraps it by hand: the bow, the paper, the lid, then each real present
    case "unwrap-step": {
      const steps = {
        ribbon: ["De strik is eraf!", "de strik is eraf"],
        paper: ["Het papier is eraf!", "het papier is eraf"],
        lid: ["Het deksel is eraf... er zit iets in!", "wat zit erin?"],
      };
      const [line, now] = steps[data.step] ?? [];
      if (!line) break;
      setNow(`${name} pakt uit:`, now);
      addToFeed(line);
      break;
    }

    case "unwrap-gift":
      setNow(`${name} pakt uit:`, data.wish);
      addToFeed(`${data.wish}!`, {
        big: true,
        detail: [data.of > 1 ? `Cadeau ${data.n} van ${data.of}` : "", data.guessed ? "goed gegokt!" : ""].filter(Boolean).join(" · "),
      });
      burst(innerWidth / 2, innerHeight / 3, 160); // the family celebrates every one
      break;

    case "unveil":
      hideUnveil();
      setNow("Alles is", "uitgepakt!");
      addToFeed(data.real?.length ? `Alles uitgepakt: ${data.real.join(", ")}!` : "Het grote cadeau is open!", { detail: data.score, big: true });
      burst(innerWidth / 2, innerHeight / 3, 260); // the family celebrates too
      // a good moment for a photo of everyone: the button lights up for a while
      $("snap-open").classList.add("is-glowing");
      setTimeout(() => $("snap-open").classList.remove("is-glowing"), 60000);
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
  $("ready").hidden = true; // the check before the evening: not needed any more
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

// Her CSS files in the copy have loaded (or the wait is over). Checked from
// here every 50 ms: Safari doesn't run event listeners inside the copy's
// sandboxed frame, so a "load" listener there would only ever time out.
function stylesReady(doc, timeout = 2500) {
  if (!doc) return Promise.resolve();
  const links = [...doc.querySelectorAll('link[rel~="stylesheet"]')].filter((link) => !link.sheet);
  if (!links.length) return Promise.resolve();
  const until = Date.now() + timeout;
  return new Promise((resolve) => {
    const check = () => {
      if (Date.now() >= until || links.every((link) => link.sheet || !link.isConnected)) resolve();
      else setTimeout(check, 50);
    };
    check();
  });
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
//
// The glide runs on this page's own clock and animation frames, never the
// copy's: the copy's frame is sandboxed without scripts, and Safari then runs
// nothing timed for it (no animation frames, no event listeners). A glide
// timed there never moved, and the copy stayed put while she swiped.
function smoothScrolling(win) {
  const proto = win.Element?.prototype;
  if (!proto || proto.__glide) return;
  const native = proto.scrollTo;
  const glides = new WeakMap();   // element -> { frame, last }
  proto.__glide = true;
  // straight to a position (a browser without "instant": by setting it)
  const jump = (el, left, top) => {
    try {
      native.call(el, { left, top, behavior: "instant" });
    } catch {
      el.scrollLeft = left;
      el.scrollTop = top;
    }
  };
  proto.scrollTo = function (a, b) {
    const options = typeof a === "object" && a ? a : { left: a, top: b };
    const el = this;
    const left = options.left ?? el.scrollLeft;
    const top = options.top ?? el.scrollTop;
    const from = { left: el.scrollLeft, top: el.scrollTop };
    const state = glides.get(el) ?? { frame: 0, last: 0 };
    glides.set(el, state);
    if (state.frame) cancelAnimationFrame(state.frame);
    const start = performance.now();
    const gap = state.last ? start - state.last : 90;
    state.last = start;
    const far = Math.abs(left - from.left) > el.clientWidth * 1.5 || Math.abs(top - from.top) > el.clientHeight * 1.5;
    if (far) {
      state.frame = 0;
      jump(el, left, top);
      return;
    }
    const duration = Math.min(180, Math.max(40, gap));
    const step = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - start) / duration));
      jump(el, from.left + (left - from.left) * k, from.top + (top - from.top) * k);
      state.frame = k < 1 ? requestAnimationFrame(step) : 0;
    };
    state.frame = requestAnimationFrame(step);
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
//  Connection: two routes to her phone (js/live-net.js)
//
//  1. Direct (PeerJS): this page holds the room name from js/config.js on
//     PeerJS's free service. If the name is still held (another watch page,
//     or this one reloaded before the service noticed), it asks the other
//     page to step aside and meanwhile holds a spare name her phone also
//     tries. It also holds a name with its own 4-digit code.
//  2. The back-up route: encrypted messages through free public brokers.
//     Her phone uses it when the direct route doesn't come up.
//  Both run all the time; whichever reaches her first carries her screen,
//  and the direct route takes over as soon as it's up.
// ==========================================================================

const log = (...args) => {
  if (window.__LIVE_DEBUG) console.log("[watch]", ...args);
};
const WATCH_ID = randomId(8);          // this page, on the back-up route
const STARTED_AT = Date.now();         // newest watch page wins
const CODE = watchCode();              // the code she can type in if all else fails
const DEAD_AFTER = 8000;               // nothing from her this long: that link is gone
const claims = new Map();              // room name -> { peer, state, since, failedAt }
const relayConns = new Map();          // her pages on the back-up route
let hub = null;
const channels = [];
let replaced = false;                  // another watch page took over
let takeoverAt = 0;
let lastBeat = 0;

/** The 4-digit code of this laptop: the same every time it opens the watch page. */
function watchCode() {
  const KEY = "secret-santa-watch-code";
  try {
    let code = localStorage.getItem(KEY);
    if (!/^\d{4}$/.test(code ?? "")) {
      code = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
      localStorage.setItem(KEY, code);
    }
    return code;
  } catch {
    return String(1000 + Math.floor(Math.random() * 9000));
  }
}

// For tests: a look inside (only when a test page asks for it)
if (window.__LIVE_DEBUG) {
  window.__watchState = () => ({
    id: WATCH_ID,
    claims: Object.fromEntries([...claims].map(([id, e]) => [id, e.state])),
    current: current && { kind: current.kind, open: current.open, quiet: Date.now() - (current.lastHeard ?? 0) },
    relayConns: relayConns.size,
    replaced,
  });
}

// ---------- the direct route: holding room names ----------

async function claim(id) {
  const entry = { peer: null, state: "claiming", since: Date.now(), failedAt: 0 };
  claims.set(id, entry);
  log("claim", id);
  let p;
  try {
    p = new window.Peer(id, await peerOptions(1));
  } catch {
    entry.state = "failed";
    entry.failedAt = Date.now();
    return;
  }
  if (claims.get(id) !== entry || replaced) return p.destroy();
  entry.peer = p;
  p.on("open", () => {
    if (claims.get(id) !== entry) return;
    entry.state = "open";
    log("holding", id);
    lastBeat = 0; // tell her phone on the back-up route at once
    updateRoute();
  });
  p.on("connection", (conn) => {
    if (claims.get(id) === entry) incoming(conn, id);
  });
  // losing the introduction service doesn't drop an open connection; just get back on it.
  // (PeerJS also says "disconnected" while it's being destroyed, after a refusal: look a
  // moment later, and only for a name this page actually held.)
  p.on("disconnected", () => {
    setTimeout(() => {
      if (claims.get(id) !== entry || p.destroyed || entry.state !== "open") return;
      log("lost the introduction service, reconnecting", id);
      entry.state = "claiming";
      entry.since = Date.now();
      try {
        p.reconnect();
      } catch {
        // the watchdog starts over
      }
    }, 0);
  });
  p.on("error", (error) => {
    log("claim error", id, error.type, claims.get(id) === entry);
    if (claims.get(id) !== entry || error.type === "peer-unavailable") return;
    if (error.type === "browser-incompatible") {
      $("message-title").textContent = "Deze browser kan niet meekijken";
      $("message-text").textContent = "Open deze pagina in Chrome, Edge, Firefox of Safari.";
    }
    entry.state = error.type === "unavailable-id" ? "taken" : "failed";
    entry.failedAt = Date.now();
    // keep a peer that still carries her screen; drop the rest
    if (!(current?.claimId === id && current.open)) {
      try {
        p.destroy();
      } catch {
        // gone
      }
    }
    updateRoute();
  });
}

function release(id) {
  const entry = claims.get(id);
  claims.delete(id);
  try {
    entry?.peer?.destroy();
  } catch {
    // gone
  }
}

/** Ask the page that holds the main room (an older watch page) to step aside. */
async function askToStepAside(id) {
  takeoverAt = Date.now();
  log("asking the other page to step aside", id);
  let p;
  try {
    p = new window.Peer(undefined, await peerOptions(0));
  } catch {
    return;
  }
  const done = () => setTimeout(() => p.destroy(), 1500);
  p.on("open", () => {
    const c = p.connect(id, { reliable: true, serialization: "raw", metadata: { takeover: WATCH_ID, at: STARTED_AT } });
    c?.on("open", () => {
      try {
        c.send("takeover");
      } catch {
        // gone
      }
      done();
    });
  });
  p.on("error", () => done());
  setTimeout(() => p.destroy(), 12000);
}

function incoming(conn, claimId) {
  if (conn.metadata?.takeover) {
    // a newer watch page wants the room: let it have it
    log("takeover request", conn.metadata);
    conn.on("open", () => {
      log("takeover request open", conn.metadata.at >= STARTED_AT);
      if ((conn.metadata.at ?? 0) >= STARTED_AT) stepAside();
      else conn.close();
    });
    return;
  }
  conn.kind = "direct";
  conn.claimId = claimId;
  accept(conn);
}

/** Another screen took over: stop everything here (and say so). */
function stepAside() {
  if (replaced) return;
  log("stepping aside");
  replaced = true;
  for (const id of [...claims.keys()]) release(id);
  for (const c of [...relayConns.values()]) c.close();
  hub?.close();
  try {
    current?.close();
  } catch {
    // gone
  }
  // not "she's going to the next page": this page simply stops following her
  clearTimeout(quietTimer);
  device.classList.remove("is-between", "is-away", "is-stalled");
  curtain.hidden = true;
  setNow("Meekijken gaat verder", "op een ander scherm");
  signHeard();
  hideUnveil();
  hidePause();
  headsUp("");
  setStatus("replaced");
}

// ---------- the watchdog: keeps both routes up, and notices silent links ----------

function tick() {
  if (replaced || !config.live?.enabled) return;
  const now = Date.now();
  if (window.Peer) {
    const [main, ...spares] = watchIds("");
    const held = claims.get(main);
    // another (older) watch page holds it: ask it to step aside, at once and then every 20 s
    if (held?.state === "taken" && now - takeoverAt > 20000) askToStepAside(main);
    if (!held || (held.state === "failed" && now - held.failedAt > 3000) || (held.state === "taken" && now - held.failedAt > 5000)) claim(main);
    // while the main room isn't ours, a spare one (her phone tries those too)
    const spareOpen = spares.find((id) => ["open", "claiming"].includes(claims.get(id)?.state));
    if (claims.get(main)?.state !== "open" && !spareOpen) {
      const next = spares.find((id) => !claims.get(id) || now - claims.get(id).failedAt > 6000);
      if (next) claim(next);
    }
    // the main room is ours again: let the spares go (unless she's connected through one)
    if (claims.get(main)?.state === "open") {
      for (const id of spares) if (claims.has(id) && current?.claimId !== id) release(id);
    }
    const mine = codeId(CODE);
    const own = claims.get(mine);
    if (!own || (["failed", "taken"].includes(own.state) && now - own.failedAt > 5000)) claim(mine);
    // a name that never came through: start over
    for (const [id, entry] of claims) {
      if (entry.state === "claiming" && now - entry.since > 15000 && current?.claimId !== id) {
        entry.state = "failed";
        entry.failedAt = now;
        try {
          entry.peer?.destroy();
        } catch {
          // gone
        }
      }
    }
  }

  // nothing from her this long: that link is gone (her phone went to sleep, or lost signal)
  if (current?.open && now - (current.lastHeard ?? now) > DEAD_AFTER) current.close();
  for (const c of [...relayConns.values()]) if (c !== current && now - c.lastHeard > DEAD_AFTER) c.close();

  // every 2 seconds: "still here" to her phone, and on the back-up route
  if (now - lastBeat >= 2000) {
    lastBeat = now;
    if (current?.open) {
      try {
        current.send("P");
      } catch {
        // closing
      }
    }
    // (with the room names this page holds right now, so her phone knows where to knock)
    const ids = [...claims].filter(([, e]) => e.state === "open").map(([id]) => id);
    for (const channel of channels) channel.send("w", { k: "hb", w: WATCH_ID, t: STARTED_AT, ids });
  }
  updateRoute();
}

// ---------- the back-up route ----------

class RelayConn {
  constructor(channel, pageId, broker) {
    this.kind = "relay";
    this.channel = channel;
    this.pageId = pageId;
    this.broker = broker;
    this.open = false;
    this.seq = -1;
    this.metadata = {};
    this.handlers = new Map();
    this.lastHeard = Date.now();
    this.resyncAt = 0;
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(fn);
  }

  emit(type, ...args) {
    for (const fn of this.handlers.get(type) ?? []) fn(...args);
  }

  send(text) {
    if (!this.open) throw new Error("closed");
    this.channel.send("w", { k: "d", w: WATCH_ID, to: this.pageId, m: [text] }, this.broker);
  }

  receive(message, broker) {
    this.broker = broker; // answer on the broker she uses
    this.lastHeard = Date.now();
    // a message went missing on the way: ask for a fresh copy of her page
    if (this.seq >= 0 && message.s !== this.seq + 1 && Date.now() - this.resyncAt > 3000) {
      this.resyncAt = Date.now();
      try {
        this.send("snapshot");
      } catch {
        // closed
      }
    }
    this.seq = message.s;
    for (const text of message.m ?? []) this.emit("data", text);
  }

  close({ told = false } = {}) {
    if (!this.open) return;
    this.open = false;
    relayConns.delete(this.pageId);
    if (!told) this.channel.send("w", { k: "bye", w: WATCH_ID, to: this.pageId }, this.broker);
    this.emit("close");
  }
}

async function startRelay() {
  if (!relayPossible()) return;
  hub = createRelayHub({ onChange: updateRoute });
  for (const code of ["", CODE]) {
    const channel = await hub.channel({ code });
    channels.push(channel);
    channel.listen("p", (message, broker) => fromPhone(message, broker, channel));
  }
}

function fromPhone(message, broker, channel) {
  if (replaced || !message?.p) return;
  if (message.to && message.to !== WATCH_ID) return; // for another watch page
  let conn = relayConns.get(message.p);
  if (message.k === "bye") return conn?.close({ told: true });
  if (message.k !== "hi" && message.k !== "d") return;
  if (!conn) {
    conn = new RelayConn(channel, message.p, broker);
    relayConns.set(message.p, conn);
    accept(conn);
    conn.open = true;
    conn.emit("open");
    // her screen was already on its way (this page reloaded): ask for a fresh copy
    if (message.k === "d") {
      try {
        conn.send("snapshot");
      } catch {
        // closed
      }
    }
  }
  if (message.k === "d") conn.receive(message, broker);
  else conn.lastHeard = Date.now();
}

// ---------- what the family sees about the connection ----------

function updateRoute() {
  const route = $("status-route");
  const live = current?.open;
  route.hidden = !live;
  if (live) route.textContent = current.kind === "relay" ? "via reserveroute" : "direct";
  const direct = [...claims.entries()].some(([id, e]) => e.state === "open" && id !== codeId(CODE));
  const relays = hub ? `${hub.up()} van ${hub.clients.length}` : "uit";
  $("route-details").textContent = `Directe route: ${direct ? "klaar" : "zoekt"} · Reserveroute: ${relays} servers`;
}

function accept(conn) {
  let session = null;

  conn.on("open", () => {
    if (replaced) return conn.close();
    conn.lastHeard = Date.now();
    // Her phone reached two of this page's names at once: it keeps the one whose name sorts
    // first, and so does this page (otherwise each side could drop a different one)
    const twin = current?.open && current.kind === "direct" && conn.kind === "direct"
      && current.metadata?.page && current.metadata.page === conn.metadata?.page;
    if (twin && !(conn.claimId < current.claimId)) {
      log("same phone page on two names, keeping", current.claimId);
      return conn.close();
    }
    log("her page connected", conn.kind, conn.claimId ?? "");
    // Newest page wins; an older connection still open is closed
    const previous = current;
    current = conn;
    setCheerable(true);
    if (previous && previous !== conn) previous.close();
    clearTimeout(quietTimer);
    device.classList.remove("is-between");
    session = newSession(conn);
    setStatus("live");
    updateRoute();
    // big messages may come zipped if this browser can unzip them; and "ping": this
    // page says "still here" every 2 seconds, so her phone may treat silence as a lost link
    try {
      conn.send(typeof DecompressionStream === "function" ? "caps:gzip,ping" : "caps:ping");
    } catch {
      // closing already
    }
  });

  conn.on("data", (message) => {
    conn.lastHeard = Date.now();
    if (conn === current && session) receive(session, message);
  });

  conn.on("close", () => {
    if (conn !== current) return;
    log("her page's link closed", conn.kind, conn.claimId ?? "");
    current = null;
    setCheerable(false);
    if (!given) hideUnveil();
    updateRoute();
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

// The laptop is back on the internet (or woke up): reconnect the back-up route straight away
addEventListener("online", () => hub?.kick());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") hub?.kick();
});

// Say goodbye properly when the laptop closes this page, so her phone knows at once
addEventListener("pagehide", () => {
  try {
    current?.close();
  } catch {
    // already closed
  }
  for (const id of [...claims.keys()]) release(id);
  hub?.close();
});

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
    flyToPhone(button);
  }
}

/**
 * What you send flies from the button to her screen in an arc: a heart for
 * a heart, a little paper note for the words.
 */
function flyToPhone(button) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = button.getBoundingClientRect();
  const to = $("device").getBoundingClientRect();
  if (!to.width || !from.width) return;
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const fly = document.createElement("span");
  fly.className = "react-fly";
  fly.setAttribute("aria-hidden", "true");
  const inner = document.createElement("span");
  inner.textContent = button.dataset.react ?? "✉️";
  fly.append(inner);
  fly.style.left = `${x}px`;
  fly.style.top = `${y}px`;
  fly.style.setProperty("--dx", `${to.left + to.width / 2 - x}px`);
  fly.style.setProperty("--dy", `${to.top + to.height * 0.42 - y}px`);
  document.body.append(fly);
  sfx("fly");
  setTimeout(() => fly.remove(), 1400);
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

// ---------- A photo of the family, with the laptop's camera ----------
// It goes to her phone in pieces (so it fits through either route), pops up on
// her screen and stays in the photo frames in her living room. The camera is
// only on while this window is open, and the photo isn't kept anywhere else.

const snap = $("snap");
const snapVideo = $("snap-video");
const snapStill = $("snap-still");
const PHOTO_PIECE = 12000;  // characters per message, like her pages use
const PHOTO_BUDGET = 190000; // a data URL this long is still quick on a slow connection
let snapStream = null;
let snapShot = null;        // the photo, ready to send (a data URL)
let snapCounting = false;
let snapAckTimer = null;
let snapCloseTimer = null;

$("snap-title").textContent = `Een foto van jullie voor ${name}`;
$("snap-send").textContent = `Stuur naar ${name}`;
$("snap-caption").value = config.flight?.to ? `Liefs uit ${config.flight.to}` : "Liefs van de familie";

function snapNote(text) {
  $("snap-note").textContent = text;
  $("snap-note").hidden = !text;
}

/** camera: looking through the camera · still: a photo, ready to send · none: no camera (pick a file) */
function snapMode(mode) {
  snap.dataset.mode = mode;
  snapVideo.hidden = mode !== "camera";
  snapStill.hidden = mode !== "still";
  $("snap-shoot").hidden = mode !== "camera";
  $("snap-send").hidden = mode !== "still";
  $("snap-send").disabled = false;
  $("snap-again").hidden = mode !== "still";
}

async function startCamera() {
  stopCamera();
  snapNote("");
  if (!navigator.mediaDevices?.getUserMedia) {
    snapMode("none");
    snapNote("Deze browser kan de camera niet gebruiken. Kies anders een foto van deze computer.");
    return;
  }
  snapMode("none");
  snapNote("Camera aanzetten...");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    if (!snap.open) return stream.getTracks().forEach((track) => track.stop()); // closed in the meantime
    snapStream = stream;
    snapVideo.srcObject = stream;
    await snapVideo.play().catch(() => {});
    snapNote("");
    snapMode("camera");
  } catch {
    snapMode("none");
    snapNote("Geen camera gevonden, of geen toestemming. Kies anders een foto van deze computer.");
  }
}

function stopCamera() {
  snapStream?.getTracks().forEach((track) => track.stop());
  snapStream = null;
  snapVideo.srcObject = null;
}

/** Draw (part of) an image or video frame and make it small enough to send quickly. */
function encodePhoto(source, sx, sy, sw, sh) {
  const canvas = document.createElement("canvas");
  for (const [longest, quality] of [[1024, 0.82], [1024, 0.7], [800, 0.68], [640, 0.62], [480, 0.6]]) {
    const scale = Math.min(1, longest / Math.max(sw, sh));
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // transparent pictures get a white background
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= PHOTO_BUDGET) return url;
  }
  return null;
}

function setStill(url) {
  snapShot = url;
  snapStill.src = url;
  snapMode("still");
  snapNote("");
}

async function shoot() {
  if (snapCounting || !snapStream) return;
  snapCounting = true;
  $("snap-shoot").disabled = true;
  const count = $("snap-count");
  for (const n of [3, 2, 1]) {
    count.textContent = n;
    count.hidden = false;
    count.classList.remove("is-ticking");
    void count.offsetWidth;
    count.classList.add("is-ticking");
    sfx("tick");
    await new Promise((resolve) => setTimeout(resolve, 850));
    if (!snap.open) break;
  }
  count.hidden = true;
  snapCounting = false;
  $("snap-shoot").disabled = false;
  if (!snap.open || !snapStream) return;
  const w = snapVideo.videoWidth;
  const h = snapVideo.videoHeight;
  if (!w || !h) return snapNote("De camera geeft nog geen beeld. Probeer het nog eens.");
  // 4:3, from the middle (the shape of the frames in her room)
  const cropW = Math.min(w, (h * 4) / 3);
  const cropH = Math.min(h, (w * 3) / 4);
  const url = encodePhoto(snapVideo, (w - cropW) / 2, (h - cropH) / 2, cropW, cropH);
  $("snap-flash").classList.remove("is-flashing");
  void $("snap-flash").offsetWidth;
  $("snap-flash").classList.add("is-flashing");
  sfx("shutter");
  stopCamera(); // the camera light goes off straight away
  if (url) setStill(url);
  else startCamera();
}

async function pickFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = objectUrl;
    await img.decode();
    const url = encodePhoto(img, 0, 0, img.naturalWidth, img.naturalHeight);
    if (!url) throw new Error("too big");
    stopCamera();
    setStill(url);
  } catch {
    snapNote("Die foto kon niet worden geopend. Probeer een andere (een .jpg of .png).");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function sendPhoto() {
  if (!snapShot) return;
  if (!current?.open) {
    snapNote(`${name} is nu even niet verbonden. Probeer het zo nog eens.`);
    return;
  }
  const caption = $("snap-caption").value.replace(/[\u0000-\u001f|]/g, " ").trim().slice(0, 40);
  const id = randomId(8);
  const pieces = [];
  for (let at = 0; at < snapShot.length; at += PHOTO_PIECE) pieces.push(snapShot.slice(at, at + PHOTO_PIECE));
  try {
    current.send(`Fh|${id}|${pieces.length}|${caption}`);
    pieces.forEach((piece, index) => current.send(`Fd|${id}|${index}|${piece}`));
  } catch {
    snapNote(`${name} is nu even niet verbonden. Probeer het zo nog eens.`);
    return;
  }
  sfx("blip");
  addToFeed("Jullie stuurden een foto");
  $("snap-send").disabled = true;
  snapNote("Verstuurd! Kijk maar op haar scherm.");
  clearTimeout(snapAckTimer);
  snapAckTimer = setTimeout(() => addToFeed("De foto is niet aangekomen. Probeer het nog eens?"), 30000);
  clearTimeout(snapCloseTimer);
  snapCloseTimer = setTimeout(closeSnap, 1800);
}

/** Her phone says it's there (it shows it and keeps it). */
function photoArrived() {
  clearTimeout(snapAckTimer);
  setNow(`${name} kijkt naar`, "jullie foto!");
  addToFeed(`${name} kreeg jullie foto, hij hangt nu in haar fotolijstjes`, { big: true });
}

function openSnap() {
  if (!current?.open) return;
  $("snap-open").classList.remove("is-glowing");
  clearTimeout(snapCloseTimer);
  snapShot = null;
  snapStill.removeAttribute("src");
  $("snap-count").hidden = true;
  snap.showModal();
  startCamera();
}

function closeSnap() {
  clearTimeout(snapCloseTimer);
  stopCamera();
  if (snap.open) snap.close();
}

$("snap-open").addEventListener("click", openSnap);
$("snap-shoot").addEventListener("click", shoot);
$("snap-send").addEventListener("click", sendPhoto);
$("snap-again").addEventListener("click", startCamera);
$("snap-close").addEventListener("click", closeSnap);
$("snap-file").addEventListener("change", (event) => {
  pickFile(event.target.files?.[0]);
  event.target.value = "";
});
snap.addEventListener("close", stopCamera); // Escape, too
snap.addEventListener("click", (event) => {
  // a click next to the window (on the dimmed page) closes it
  const box = snap.getBoundingClientRect();
  const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
  if (event.target === snap && outside && event.detail > 0) closeSnap();
});

// ---------- The big moments: she unwraps a present when you're ready ----------

const unveil = $("unveil");
const unveilButton = $("unveil-btn");

function showUnveil(guess) {
  $("unveil-label").textContent = `${name} wacht op jullie teken!`;
  $("unveil-guess").textContent = guess?.length ? `Haar gok: ${guess.join(", ")}` : guess ? "Haar gok: geen idee!" : "";
  showUnwrapButton("big", "Druk wanneer jullie er klaar voor zijn. Dan pakt ze het grote cadeau zelf uit, met haar vinger, en jullie kijken mee.");
}

// her first real present, after two games
function showGiftSign() {
  $("unveil-label").textContent = `Een écht cadeau voor ${name}!`;
  $("unveil-guess").textContent = "";
  showUnwrapButton("gift", "Roep iedereen erbij en druk op de knop. Dan pakt ze haar eerste cadeau zelf uit, met haar vinger, en jullie kijken mee.");
}

let unwrapMoment = ""; // which present the button is for: "gift" (her first) or "big"
function showUnwrapButton(moment, hint) {
  unwrapMoment = moment;
  $("unveil-hint").textContent = hint;
  unveilButton.disabled = false;
  unveilButton.textContent = "Ze mag uitpakken!";
  unveil.hidden = false;
  if (given?.moment === moment) stillGiven(); // you already pressed it, and now she's back
}

function hideUnveil() {
  unveil.hidden = true;
}

unveilButton.addEventListener("click", () => {
  unveilButton.textContent = "Daar gaat ze...";
  giveSign({
    moment: unwrapMoment,
    text: "U",
    panel: unveil,
    button: unveilButton,
    hint: $("unveil-hint"),
    later: `Zodra ${name} haar telefoon weer voor zich heeft, mag ze uitpakken. Duurt het lang? Stuur haar even een appje.`,
  });
});

// The pause after her first present: your turn to unwrap, then she may go on
const pause = $("pause");
const pauseButton = $("pause-btn");
let pauseSince = 0;
let pauseTicker = null;
$("pause-btn").textContent = `${name} mag weer verder!`;

function showPause() {
  if (pause.hidden) {
    pauseSince = Date.now();
    pauseButton.disabled = false;
    pauseButton.textContent = `${name} mag weer verder!`;
    $("pause-hint").textContent = `Pak jullie eigen cadeaus uit. ${name} wacht zolang (en stuurt misschien een hartje). Klaar? Druk dan op de knop, dan speelt ze verder.`;
    const tick = () => {
      const minutes = Math.floor((Date.now() - pauseSince) / 60000);
      $("pause-time").textContent = minutes ? `${minutes} ${minutes === 1 ? "minuut" : "minuten"} pauze` : "";
    };
    tick();
    clearInterval(pauseTicker);
    pauseTicker = setInterval(tick, 15000);
    pause.hidden = false;
  }
  if (given?.moment === "pause") stillGiven(); // you already pressed it, and now she's back
}

function hidePause() {
  pause.hidden = true;
  clearInterval(pauseTicker);
}

pauseButton.addEventListener("click", () => {
  pauseButton.textContent = "Daar gaat ze weer...";
  giveSign({
    moment: "pause",
    text: "G",
    panel: pause,
    button: pauseButton,
    hint: $("pause-hint"),
    later: `Zodra ${name} haar telefoon weer voor zich heeft, speelt ze verder. Duurt het lang? Stuur haar even een appje.`,
  });
});

// ---------- Your sign, until she has heard it ----------
//
// Her phone may be locked, or she's answering a message in another app, just when you
// press. Then the sign never arrives. So it's kept here and said again, every few
// seconds and as soon as she's back, until her page has heard it.

function giveSign(sign) {
  given = sign;
  sign.button.disabled = true;
  if (current?.open) sendToHer(sign.text);
  else {
    sfx("blip");
    stillGiven();
  }
  clearInterval(givenTimer);
  givenTimer = setInterval(stillGiven, SAY_AGAIN);
}

/** She hasn't heard it yet: tell you so, and say it again if she's there. */
function stillGiven() {
  if (!given) return;
  given.button.disabled = true;
  given.button.textContent = "Doorgegeven!";
  given.hint.textContent = given.later;
  if (given.panel.hidden || !current?.open) return;
  try {
    current.send(given.text);
  } catch {
    // closing: again in a moment
  }
}

function signHeard() {
  given = null;
  clearInterval(givenTimer);
}

/** Her page connects: a sign for something she's past by now (or from another evening) is over. */
function forgetOldSign(data) {
  if (!given) return;
  const [stage, waiting] = {
    gift: ["gift-wait", data.firstGift === "due"],
    pause: ["pause", data.firstGift === "paused"],
    big: ["waiting", Array.isArray(data.unwrapped) && data.unwrapped.length >= config.presents.length],
  }[given.moment] ?? [];
  // (just after a reload her page doesn't say yet where in the evening she is: keep it then)
  if (!waiting || (data.question && data.question !== stage)) signHeard();
}

// "After this game: her first present" (so you can get your own presents ready)
let announcedFor = "";
function announceFirstGift(data) {
  const n = firstGiftAfter();
  if (!n || data.firstGift !== "coming" || !Array.isArray(data.unwrapped)) return;
  const present = config.presents.find((p) => p.title === data.page);
  if (!present || data.unwrapped.includes(present.id) || data.unwrapped.length !== n - 1) return;
  // (it goes with a game she plays: this one, or one she already played)
  if (!present.real && !data.unwrapped.some((id) => config.presents.find((p) => p.id === id)?.real)) return;
  const text = `Na dit spelletje krijgt ${name} haar eerste cadeau!`;
  const detail = pauseAfterFirstGift() ? "Daarna is het pauze: tijd om jullie eigen cadeaus uit te pakken. Leg ze maar vast klaar!" : "";
  // at the top of the panel for as long as she plays it, and once in the list
  headsUp(text, detail);
  if (announcedFor === present.id) return;
  announcedFor = present.id;
  addToFeed(text, { big: true, detail });
}

/** The gold card at the top of the panel ("" puts it away). */
function headsUp(text, detail = "") {
  const card = $("heads-up");
  if (!card) return; // (just after an update a browser can still have the old page with this new script)
  card.hidden = !text;
  if (!text) return;
  $("heads-up-title").textContent = text;
  $("heads-up-text").textContent = detail;
}

// ...and one line in the list for a flurry of them ("Mare stuurt ❤️😍😂")
let lastSent = 0;
function sentToFeed(emoji) {
  const top = feedItems[0];
  const prefix = `${name} stuurt `;
  if (top && top.text.startsWith(prefix) && Date.now() - lastSent < 30000) {
    const sent = [...top.text.slice(prefix.length)];
    if (sent.length < 24) top.text += emoji;
    try {
      sessionStorage.setItem(FEED_KEY, JSON.stringify(feedItems));
    } catch {
      // fine
    }
    renderFeed();
  } else {
    addToFeed(`${prefix}${emoji}`);
  }
  lastSent = Date.now();
}

// What she sends home during the pause: it floats up over this page
function floatFromHer(emoji) {
  const allowed = ["❤️", "😍", "😂", "👏", "🎉", "😮"];
  if (!allowed.includes(emoji)) return;
  const layer = document.createElement("div");
  layer.className = "hug-hearts";
  for (let i = 0; i < 9; i++) {
    const item = document.createElement("span");
    item.textContent = emoji;
    item.style.left = `${8 + Math.random() * 84}%`;
    item.style.setProperty("--s", `${34 + Math.random() * 30}px`);
    item.style.setProperty("--d", `${2.2 + Math.random() * 1.4}s`);
    item.style.setProperty("--delay", `${Math.random() * 0.6}s`);
    item.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
    layer.append(item);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 4000);
}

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
  soundToggle.textContent = sound ? "Zet geluid uit" : "Zet geluid aan";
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
//  "Klaar voor kerstavond?" A check of js/config.js while the page waits for
//  her: example texts still in place, photos that aren't there yet, files
//  that are named but missing. It says nothing about which presents are real,
//  and it's gone as soon as her screen shows.
// ==========================================================================

const SITE_ROOT = new URL("../", import.meta.url);
const ready = $("ready");

/** true / false, or null when it can't be checked (no internet). */
async function fileExists(path) {
  try {
    const response = await fetch(new URL(path, SITE_ROOT), { method: "HEAD", cache: "no-store" });
    return response.ok;
  } catch {
    return null;
  }
}

function listOf(names) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} en ${names.at(-1)}`;
}

async function readyCheck() {
  const items = []; // [level, text, the setting in js/config.js]: "ok", "todo" (please fix) or "tip"
  const games = config.presents.filter((present) => present.game);
  items.push(games.length
    ? ["ok", `${games.length === 1 ? "1 spelletje" : `${games.length} spelletjes`} klaar: ${listOf(games.map((p) => p.title))}`]
    : ["todo", "Nog geen spelletje klaar", "game"]);

  // her first present: when, and whether there are enough real presents for it (never which ones)
  const realCount = config.presents.filter((p) => p.game && p.real).length;
  if (firstGiftAfter()) {
    items.push(["ok", `Haar eerste cadeau komt na ${firstGiftAfter() === 1 ? "het eerste spelletje" : `${firstGiftAfter()} spelletjes`}${pauseAfterFirstGift() ? ", daarna pauze voor jullie eigen cadeaus" : ""}`]);
  } else if (Number(config.firstGift?.afterGames) > 0) {
    const after = config.firstGift.afterGames;
    items.push(realCount < 2
      ? ["todo", `Voor een eerste cadeau na ${after} spelletjes zijn er twee cadeaus met real: true nodig (nu ${realCount}). Tot dan krijgt ze alles aan het eind`, "real"]
      : ["todo", `Een eerste cadeau na ${after} spelletjes kan niet: er zijn er maar ${games.length}`, "firstGift.afterGames"]);
  }

  const unfilled = new Set(config.unfilled ?? []);
  items.push(unfilled.has("reveal.message")
    ? ["todo", "Het bericht bij de onthulling is nog de voorbeeldtekst (tot dan blijft het leeg)", "reveal.message"]
    : ["ok", "Het bericht bij de onthulling staat klaar"]);
  if (unfilled.has("secret.message")) items.push(["todo", "De geheime brief is nog de voorbeeldtekst (tot dan valt er geen envelop achter de lijst)", "secret.message"]);
  else if (config.secret?.message || config.secret?.video) items.push(["ok", "De geheime brief staat klaar"]);
  for (const present of config.presents) {
    if (unfilled.has(`hint:${present.id}`)) items.push(["todo", `De hint van ${present.title} is nog de voorbeeldtekst`, `hint (${present.id})`]);
  }

  // files that are named in js/config.js but aren't there
  const named = [
    ...config.presents.filter((p) => p.realPhoto).map((p) => [p.realPhoto, `realPhoto (${p.id})`]),
    [config.reveal?.photo, "reveal.photo"],
    [config.reveal?.video, "reveal.video"],
    [config.secret?.video, "secret.video"],
  ].filter(([file]) => file);
  const [roomPhotos, namedFiles] = await Promise.all([
    Promise.all(["wall", "mantel", "globe"].map(async (slot) => {
      const src = config.photos?.[slot]?.src ?? config.photos?.[slot];
      return [typeof src === "string" ? src : null, typeof src === "string" ? await fileExists(src) : false];
    })),
    Promise.all(named.map(async ([file, key]) => [file, key, await fileExists(file)])),
  ]);
  for (const [file, key, found] of namedFiles) {
    if (found === false) items.push(["todo", `${file} staat in js/config.js, maar dat bestand is er niet`, key]);
  }
  const missing = roomPhotos.filter(([src, found]) => src && found === false).map(([src]) => src);
  const there = roomPhotos.filter(([, found]) => found).length;
  if (missing.length) items.push(["tip", `Nog geen foto: ${listOf(missing)} (er hangt nu een geschilderd plaatje)`]);
  else if (there) items.push(["ok", `${there === 1 ? "1 foto" : `${there} foto's`} in de woonkamer`]);
  if (!soundSettings().sound) items.push(["tip", `Klik bovenaan op „Zet geluid aan” om haar geluidjes ook op deze laptop te horen`]);
  items.push(["tip", `Met „📸 Stuur een foto” krijgt ${name} een foto van jullie op haar scherm (de camera van deze laptop vraagt dan om toestemming)`]);
  items.push(["tip", `Aan het eind geeft ${cat} haar een boek over de hele avond, met jullie berichtjes en foto's erin.`, null, { href: "../boek/?demo", label: "Bekijk een voorbeeld" }]);
  items.push(["ok", `Versie van de site: ${VERSION}`]);
  return items;
}

async function showReadyCheck() {
  let items;
  try {
    items = await readyCheck();
  } catch {
    return;
  }
  if (shown) return; // she's already on: not now
  const todo = items.filter(([level]) => level === "todo").length;
  $("ready-mark").textContent = todo ? "!" : "✓";
  $("ready-title").textContent = todo
    ? `Klaar voor kerstavond? Nog ${todo === 1 ? "1 ding" : `${todo} dingen`} in js/config.js`
    : "Alles staat klaar voor kerstavond";
  $("ready-list").replaceChildren(...items.map(([level, text, key, link]) => {
    const item = document.createElement("li");
    item.dataset.level = level;
    item.append(text);
    if (key) {
      const code = document.createElement("code");
      code.textContent = key;
      item.append(" ", code);
    }
    if (link) {
      const a = document.createElement("a");
      a.href = link.href;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = link.label;
      item.append(" ", a);
    }
    return item;
  }));
  ready.classList.toggle("has-todo", todo > 0);
  ready.open = todo > 0;
  ready.hidden = false;
}

// ==========================================================================
//  Go
// ==========================================================================

renderShelf();
renderFeed();
setCheerable(false);
keepAwake();
if (!feedItems.length) showReadyCheck(); // (a page reloaded halfway through the evening doesn't need it)

if (!config.live?.enabled || !config.live.room) {
  setStatus("off");
} else if (!window.rrwebReplay || (!window.Peer && !relayPossible())) {
  setStatus("offline");
  $("message-title").textContent = "Meekijken kon niet laden";
  $("message-text").textContent = "Herlaad de pagina. Blijft het gebeuren? Kijk dan of de map js/vendor/ is geüpload.";
} else {
  setStatus("waiting");
  $("watch-code").textContent = CODE.split("").join(" ");
  startRelay();
  tick();
  setInterval(tick, 1000);
}
