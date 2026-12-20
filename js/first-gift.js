// ==========================================================================
//  Her first real present, after her first two games (config.firstGift),
//  and then a pause while everyone at home opens theirs.
//
//    1. gift-wait   A present drops into the room, in the paper of the game
//                   it goes with ("Het heeft iets met Kerstbakkerij te
//                   maken..."). It opens once the family gives the sign on
//                   the watch page; without a watch page she opens it herself.
//    2. unwrapping  By hand, like the big present at the end (js/unwrap.js):
//                   the bow, the paper, the lid.
//    3. gift-open   What it is: the wish, with its realPhoto and realMessage.
//    4. pause       Everyone in Rozenburg opens their presents. She waits and
//                   can send them hearts. The family presses "Mare mag weer
//                   verder" on the watch page (without one, she goes on
//                   herself).
//    5. pause-over  "Je mag weer verder!", and back to the room.
//
//  It all happens in the big question's dialog (js/question.js owns it), and
//  it's saved as it goes (js/progress.js), so a reload carries on where she
//  was.
// ==========================================================================

import { config } from "./config.js";
import {
  firstGift,
  pickFirstGift,
  markFirstGiftGo,
  markFirstGiftOpened,
  markPauseOver,
  pauseAfterFirstGift,
  isUnwrapped,
} from "./progress.js";
import { liveEvent, liveReady, setLivePage, onFamilyMessage, onWatchChange, familyWatching } from "./live.js";
import { sfx, buzz, duckMusic } from "./audio.js";
import { burst } from "./confetti.js";
import { floatEmoji } from "./cheers.js";
import { photoFor, loads } from "./photos.js";
import { WRAPS } from "./room.js";
import { giftNameOf } from "./wishes.js";
import { mistletoe } from "../boek/mistletoe.js";

const SELF_OPEN_AFTER = 90 * 1000;       // waiting this long for the family's sign, she may open it herself
const LOST_AFTER = 60 * 1000;            // the watch page gone this long in the pause: she may go on herself
const SELF_ON_AFTER = 30 * 60 * 1000;    // and after a pause this long, just in case, she may anyway
const WORDS = ["nul", "één", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien"];
// what she can send the family during the pause
export const PAUSE_REACTIONS = ["❤️", "😍", "😂", "👏", "🎉", "😮"];

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function setupFirstGift({ dialog, present, unwrap, setStage, tagText, onOpened = () => {}, onDone = () => {} }) {
  const svg = present.querySelector("svg");
  const openButton = $("gift-open");
  const goButton = $("pause-go");
  let stage = null;        // our part of the dialog (null: the big question has it)
  let gift = null;         // the present from js/config.js
  let selfOpenTimer = null;
  let lostTimer = null;
  let selfOnTimer = null;
  let pauseFrom = 0;
  let selfAllowed = false;     // she may go on herself (a long pause, just in case)
  let watchedThisPause = false; // the watch page was there during this pause
  let settling = false;        // just (re)opened: the watch page may still be connecting

  const to = (next) => {
    stage = next;
    setStage(next);
  };

  // ---------- 1. A present for her ----------

  /** Hand her the first present (or carry on with it after a reload). Returns whether it's her turn for it. */
  function start() {
    const now = firstGift();
    if (!now?.present || now.state === "coming" || now.state === "done") return false;
    pickFirstGift(now.present.id);
    gift = now.present;
    dialog.dataset.mode = "first";
    dialog.setAttribute("aria-labelledby", "gift-heading");
    paintPresent(svg, gift.color);
    if (!dialog.open) dialog.showModal();
    if (now.state === "paused") toPause({ resumed: true });
    else if (now.go) startUnwrapping();
    else toWait({ fresh: true });
    return true;
  }

  function toWait({ fresh = false } = {}) {
    tagText("?");
    to("gift-wait");
    dialog.classList.toggle("is-dropping", fresh && !reducedMotion);
    const played = config.presents.filter((p) => p.game && isUnwrapped(p.id)).length;
    $("gift-kicker").textContent = `${capitalise(WORDS[played] ?? String(played))} spelletjes gespeeld!`;
    $("gift-tease").textContent = `Het heeft iets met ${gift.title} te maken...`;
    present.setAttribute("aria-label", "Een cadeau voor jou");
    if (fresh) {
      sfx("whoosh");
      sfx("wonder", 0.5);
      buzz(20);
    }
    liveEvent("gift1", { id: gift.id, title: gift.title });
    updateWait();
  }

  function familyButton() {
    return config.reveal?.familyButton !== false;
  }

  function updateWait() {
    if (stage !== "gift-wait") return;
    const family = familyButton() && familyWatching();
    dialog.classList.toggle("is-family", family);
    $("gift-wait-text").textContent = family
      ? `${capitalise(config.fromName)} geeft zo het teken...`
      : "Tik op het cadeau om het open te maken!";
    clearTimeout(selfOpenTimer);
    openButton.hidden = family;
    openButton.textContent = "Maak het open";
    if (family) {
      selfOpenTimer = setTimeout(() => {
        openButton.hidden = false;
        openButton.textContent = "Zelf openmaken";
      }, SELF_OPEN_AFTER);
    }
  }

  openButton.addEventListener("click", () => open());
  present.addEventListener("click", () => {
    if (stage !== "gift-wait") return;
    if (dialog.classList.contains("is-family") && openButton.hidden) {
      // the family opens it: a little wiggle while she waits
      present.classList.remove("is-nudged");
      void present.offsetWidth;
      present.classList.add("is-nudged");
      sfx("tug");
      return;
    }
    open();
  });

  // ---------- 2. She unwraps it ----------

  function open() {
    if (stage !== "gift-wait") return;
    clearTimeout(selfOpenTimer);
    markFirstGiftGo(); // a reload carries on with the unwrapping
    liveEvent("gift1-opening", { title: gift.title });
    startUnwrapping();
  }

  function startUnwrapping() {
    stage = "unwrapping";
    clearTimeout(selfOpenTimer);
    dialog.classList.remove("is-dropping", "is-family");
    duckMusic(true); // so every rip of the paper is heard
    unwrap.start([], { onDone: opened }); // nothing inside: what it is shows once the lid is off
  }

  // ---------- 3. What it is ----------

  function opened() {
    markFirstGiftOpened();
    onOpened(gift); // (her wish list circles it: "Echt!")
    render();
    tagText("!");
    to("gift-open");
    present.setAttribute("aria-label", "Je eerste cadeau");
    sfx("fanfare");
    sfx("bells", 0.4);
    buzz([60, 40, 120]);
    const box = present.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 3, 200, dialog);
    setTimeout(() => duckMusic(false), 2500);
    liveEvent("gift1-open", { id: gift.id, title: gift.title, wish: giftNameOf(gift) });
    if (matchMedia("(pointer: fine)").matches) $("gift-done").focus({ preventScroll: true });
  }

  function render() {
    $("gift-name").textContent = `${capitalise(giftNameOf(gift))}!`; // what she really gets (js/config.js: giftName)
    $("gift-from").textContent = `Daar ging ${gift.title} dus over!`;
    const note = String(gift.realMessage ?? "").trim();
    $("gift-message").textContent = note;
    const img = $("gift-photo");
    img.hidden = true;
    const photo = gift.realPhoto ? photoFor({ src: gift.realPhoto }) : null;
    if (photo) {
      loads(photo.src).then((ok) => {
        if (!ok || stage !== "gift-open") return;
        img.src = photo.src;
        img.alt = giftNameOf(gift);
        img.hidden = false;
      });
    }
    $("gift-done").textContent = pauseAfterFirstGift() && firstGift()?.state !== "done" ? "Verder" : "Verder spelen";
  }

  $("gift-done").addEventListener("click", () => {
    if (stage !== "gift-open") return;
    if (firstGift()?.state === "paused") toPause();
    else finish();
  });

  // ---------- 4. The pause: everyone at home opens their presents ----------

  function toPause({ resumed = false } = {}) {
    const now = firstGift();
    pauseFrom = Date.parse(now?.opened ?? "") || Date.now();
    selfAllowed = Date.now() - pauseFrom > SELF_ON_AFTER;
    watchedThisPause = familyWatching();
    // after a reload the watch page takes a moment to connect again: no "go on" button before it's had the chance
    settling = !watchedThisPause;
    liveReady(8000).then(() => {
      settling = false;
      updatePause();
    });
    dialog.classList.remove("is-dropping", "is-family");
    $("pause-cat").innerHTML = mistletoe({ pose: "sign", sign: "Pauze!", mood: "happy", label: config.catName ?? "Mistletoe" });
    const home = config.flight?.to;
    $("pause-heading").textContent = home ? `Nu is ${home} aan de beurt!` : "Nu is de familie aan de beurt!";
    to("pause");
    liveEvent("pause", { resumed, minutes: Math.round((Date.now() - pauseFrom) / 60000) });
    if (!resumed) {
      sfx("chime");
      buzz(20);
    }
    clearTimeout(selfOnTimer);
    if (!selfAllowed) {
      selfOnTimer = setTimeout(() => {
        selfAllowed = true;
        updatePause();
      }, SELF_ON_AFTER - (Date.now() - pauseFrom));
    }
    updatePause();
  }

  function updatePause() {
    if (stage !== "pause") return;
    const family = familyWatching();
    clearTimeout(lostTimer);
    if (family) {
      $("pause-wait").textContent = `${capitalise(config.fromName)} zegt het als je weer verder mag.`;
      goButton.hidden = !selfAllowed;
      goButton.classList.toggle("btn--quiet", true);
      goButton.textContent = "Zelf verder spelen";
      return;
    }
    // no watch page: she goes on herself once they're done (after a little while, if it was there a moment ago)
    const show = () => {
      $("pause-wait").textContent = "Zijn ze klaar met uitpakken? Speel dan verder!";
      goButton.hidden = false;
      goButton.classList.toggle("btn--quiet", false);
      goButton.textContent = "Verder spelen";
    };
    if (watchedThisPause || settling) {
      $("pause-wait").textContent = `${capitalise(config.fromName)} zegt het als je weer verder mag.`;
      goButton.hidden = !selfAllowed;
      if (!settling) lostTimer = setTimeout(show, LOST_AFTER);
    } else {
      show();
    }
  }

  onWatchChange((watching) => {
    if (watching && stage === "pause") watchedThisPause = true;
    updateWait();
    updatePause();
  });

  goButton.addEventListener("click", () => {
    if (stage === "pause") endPause("self");
  });

  // her hearts for the family, while they unwrap (they float up on the laptop)
  for (const button of document.querySelectorAll("#pause-reacts [data-send]")) {
    button.addEventListener("click", () => {
      const emoji = button.dataset.send;
      floatEmoji(emoji, 3);
      sfx("blip");
      buzz(12);
      liveEvent("her-react", { e: emoji });
      button.classList.remove("is-sent");
      void button.offsetWidth;
      button.classList.add("is-sent");
    });
  }

  onFamilyMessage((kind) => {
    if (kind === "unveil" && stage === "gift-wait") open();
    else if (kind === "go-on") {
      if (stage === "pause") endPause("family");
      else if (stage === "gift-open" && firstGift()?.state === "paused") {
        // they pressed it before she got to the pause: no pause then
        markPauseOver();
        $("gift-done").textContent = "Verder spelen";
      }
    }
  });

  function endPause(by) {
    clearTimeout(lostTimer);
    clearTimeout(selfOnTimer);
    markPauseOver();
    liveEvent("pause-over", { by, minutes: Math.max(0, Math.round((Date.now() - pauseFrom) / 60000)) });
    if (by === "self") {
      finish();
      return;
    }
    // they may be busy looking at the family: a moment to see it's time
    $("pause-cat").innerHTML = mistletoe({ pose: "sign", sign: "Verder!", mood: "wow", label: config.catName ?? "Mistletoe" });
    const left = config.presents.filter((p) => p.game && !isUnwrapped(p.id)).length;
    $("pause-over-text").textContent = left === 1 ? "Nog één cadeau te gaan!" : `Nog ${left} cadeaus te gaan!`;
    to("pause-over");
    sfx("bells");
    buzz([30, 60, 30]);
    if (matchMedia("(pointer: fine)").matches) $("pause-over-go").focus({ preventScroll: true });
  }

  $("pause-over-go").addEventListener("click", () => {
    if (stage === "pause-over") finish();
  });

  // ---------- Back to the room ----------

  function finish() {
    stage = null;
    clearTimeout(selfOpenTimer);
    clearTimeout(lostTimer);
    clearTimeout(selfOnTimer);
    setLivePage({ question: null }); // (a watch page that connects now shows no button)
    delete dialog.dataset.mode;
    dialog.setAttribute("aria-labelledby", "question-heading");
    dialog.classList.remove("is-dropping", "is-family");
    if (dialog.open) dialog.close();
    onDone();
  }

  // Escape: on from the last screens, never in the middle of unwrapping
  dialog.addEventListener("cancel", () => {
    if (stage === "pause-over") finish();
  });

  return {
    start,
    isActive: () => stage !== null,
  };
}

/**
 * The big present's paper and ribbon in a present's colours from the room
 * (js/room.js WRAPS), or back to the big present's own red and gold (null).
 */
export function paintPresent(svg, color) {
  const [paper, ribbon] = (color && WRAPS[color]) || ["#b8283f", "#e2a73a"];
  const lid = color ? mix(paper, "#ffffff", 0.12) : "#c93a50";
  svg.querySelector("#paper-big rect")?.setAttribute("fill", paper);
  svg.querySelector("#paper-big-lid rect")?.setAttribute("fill", lid);
  for (const el of svg.querySelectorAll(".u-ribbon rect, .u-bow rect:not(.u-bow__grip)")) el.setAttribute("fill", ribbon);
  for (const el of svg.querySelectorAll(".u-bow ellipse")) el.setAttribute("stroke", ribbon);
}

function mix(a, b, k) {
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [parse(a), parse(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
