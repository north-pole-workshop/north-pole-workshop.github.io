// ==========================================================================
//  The big question: every game is played, but what does she really get?
//
//    1. intro     "Alle spelletjes gespeeld!" A big present with a question
//                 mark drops into the room.
//    2. guess     She ticks the things from her wish list she thinks she
//                 really gets (or "Ik heb geen idee!").
//    3. waiting   The present waits for your sign: the big button on the
//                 family's watch page. Without a watch page she opens it
//                 herself (and after a while she can anyway, just in case).
//    4. unwrapping  She unwraps it by hand (js/unwrap.js): the bow, the
//                 paper, the lid, and then each real present inside, one
//                 by one (stages ribbon, paper, lid, gifts).
//    5. revealed  All of it together: config.reveal, the presents marked
//                 real: true, and how her guess did.
//  Closing the reveal starts the celebration (snow, banner, certificate).
//  It's all saved, so a reload carries on where she was.
//
//  Her first real present (after two games, js/first-gift.js) uses this
//  same dialog and the same unwrapping, earlier in the evening; it isn't
//  part of the guess, and the big present holds the real presents after it.
// ==========================================================================

import { config } from "./config.js";
import { isUnwrapped, revealedYear, markRevealed, savedGuess, saveGuess, unwrapAllowed, markUnwrapAllowed, firstGift } from "./progress.js";
import { liveEvent, setLivePage, onFamilyMessage, onWatchChange, familyWatching } from "./live.js";
import { sfx, buzz, duckMusic } from "./audio.js";
import { burst } from "./confetti.js";
import { photoFor, loads } from "./photos.js";
import { setupUnwrap } from "./unwrap.js";
import { setupFirstGift, paintPresent } from "./first-gift.js";

const $ = (id) => document.getElementById(id);
const SELF_OPEN_AFTER = 90 * 1000; // waiting this long for the family's sign, she may open it herself

export function setupQuestion({ onDone = () => {}, onFirstGiftOpened = () => {}, onFirstGiftDone = () => {} } = {}) {
  const dialog = $("question");
  const present = $("question-present");
  const openButton = $("question-open");
  const guessButton = $("question-guess");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let stage = null;
  let selfOpenTimer = null;
  let celebrated = false;

  const allPlayed = () => config.presents.every((p) => isUnwrapped(p.id));
  // her first present (if she has unwrapped it already) is out of the guessing and out of the big present
  const firstOne = () => {
    const gift = firstGift();
    return gift?.opened ? gift.present : null;
  };
  const withWish = () => config.presents.filter((p) => p.wish && p.id !== firstOne()?.id);
  const realOnes = () => config.presents.filter((p) => p.real && p.id !== firstOne()?.id);
  const wishOf = (id) => config.presents.find((p) => p.id === id)?.wish ?? id;
  const familyButton = () => config.reveal?.familyButton !== false;

  function setStage(next) {
    stage = next;
    dialog.dataset.stage = next;
    setLivePage({ question: next, guess: (savedGuess() ?? []).map(wishOf) });
  }

  // unwrapping it, by hand
  const unwrap = setupUnwrap({
    dialog,
    present,
    setStage,
    isGuessed: (id) => (savedGuess() ?? []).includes(id),
    onDone: revealAll,
  });

  // her first present, earlier in the evening (js/first-gift.js)
  const first = setupFirstGift({ dialog, present, unwrap, setStage, tagText, onOpened: (gift) => onFirstGiftOpened(gift), onDone: () => onFirstGiftDone() });

  // ---------- 1. Start (or carry on after a reload) ----------

  function start() {
    if (!allPlayed() || revealedYear()) return;
    dialog.dataset.mode = "final";
    paintPresent(present.querySelector("svg"), null); // red and gold again (her first present had its own paper)
    // with her first present already open, the question is what else she gets
    const known = firstOne();
    $("question-heading").textContent = known ? "Wat krijg je nog meer?" : "Maar wat krijg je nou écht?";
    $("guess-sub").textContent = known
      ? "Tik aan wat je denkt dat je nog meer krijgt. Meer mag ook."
      : "Tik aan wat je denkt dat je écht krijgt. Meer mag ook.";
    if (!dialog.open) dialog.showModal();
    if (savedGuess()) {
      // the family already gave the sign (she reloaded halfway): unwrap it from the start
      if (unwrapAllowed()) startUnwrapping();
      else toWaiting();
      return;
    }
    setStage("intro");
    tagText("?");
    dialog.classList.toggle("is-dropping", !reducedMotion);
    sfx("whoosh");
    sfx("wonder", 0.5);
    buzz(20);
    liveEvent("question", {});
    if (matchMedia("(pointer: fine)").matches) $("question-go").focus();
  }

  $("question-go").addEventListener("click", toGuess);

  // ---------- 2. Her guess ----------

  function toGuess() {
    const options = withWish();
    if (!options.length) {
      saveGuess([]);
      toWaiting();
      return;
    }
    const list = $("guess-list");
    list.replaceChildren(...options.map((p) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "guess-option";
      button.dataset.id = p.id;
      button.setAttribute("aria-pressed", "false");
      const box = document.createElement("span");
      box.className = "guess-option__box";
      box.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "guess-option__wish";
      label.textContent = p.wish;
      button.append(box, label);
      button.addEventListener("click", () => {
        const on = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(on));
        sfx(on ? "pop" : "click");
        updateGuessButton();
      });
      item.append(button);
      return item;
    }));
    updateGuessButton();
    setStage("guess");
    sfx("paper");
  }

  const picked = () => [...$("guess-list").querySelectorAll(".guess-option[aria-pressed='true']")].map((b) => b.dataset.id);

  function updateGuessButton() {
    guessButton.textContent = picked().length ? "Dit is mijn gok!" : "Ik heb geen idee!";
  }

  guessButton.addEventListener("click", () => {
    const ids = picked();
    saveGuess(ids);
    liveEvent("guess", { ids, wishes: ids.map(wishOf) });
    sfx("blip");
    toWaiting();
  });

  // ---------- 3. Waiting for the family's sign ----------

  function toWaiting() {
    tagText("?");
    setStage("waiting");
    const guess = savedGuess() ?? [];
    $("question-your-guess").textContent = guess.length ? `Jouw gok: ${guess.map(wishOf).join(", ")}` : "Jouw gok: geen idee!";
    liveEvent("waiting", { guess: guess.map(wishOf) });
    updateWaiting();
  }

  function updateWaiting() {
    if (stage !== "waiting") return;
    const family = familyButton() && familyWatching();
    dialog.classList.toggle("is-family", family);
    $("question-wait-text").textContent = family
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

  onWatchChange(() => updateWaiting());
  onFamilyMessage((kind) => {
    if (kind === "unveil" && stage === "waiting") unveil();
  });
  openButton.addEventListener("click", () => unveil());

  present.addEventListener("click", () => {
    if (stage !== "waiting") return;
    if (dialog.classList.contains("is-family") && openButton.hidden) {
      // the family opens it: a little wiggle while she waits
      present.classList.remove("is-nudged");
      void present.offsetWidth;
      present.classList.add("is-nudged");
      sfx("tug");
      return;
    }
    unveil();
  });

  // ---------- 4. She unwraps it (js/unwrap.js), 5. then it's all there together ----------

  function unveil() {
    if (stage !== "waiting") return;
    clearTimeout(selfOpenTimer);
    markUnwrapAllowed(); // a reload carries on with the unwrapping
    liveEvent("opening", {});
    startUnwrapping();
  }

  function startUnwrapping() {
    clearTimeout(selfOpenTimer);
    dialog.classList.remove("is-dropping", "is-family");
    duckMusic(true); // so every rip of the paper is heard
    unwrap.start(realOnes());
  }

  function revealAll() {
    markRevealed();
    render();
    tagText("!");
    setStage("revealed");
    present.setAttribute("aria-label", "Het grote cadeau");
    sfx("fanfare");
    sfx("bells", 0.4);
    buzz([60, 40, 120]);
    const box = present.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 3, 220, dialog);
    setTimeout(() => duckMusic(false), 2500);
    const guess = savedGuess() ?? [];
    liveEvent("unveil", { real: realOnes().map((p) => p.wish || p.title), first: firstOne() ? firstOne().wish || firstOne().title : null, guess: guess.map(wishOf), score: scoreText(guess) });
    if (matchMedia("(pointer: fine)").matches) $("unveil-close").focus({ preventScroll: true });
  }

  /** Fill in the reveal: the heading, the real presents, her score, your message, photo and video. */
  function render() {
    const reveal = config.reveal ?? {};
    const real = realOnes();
    const guess = savedGuess() ?? [];
    $("unveil-heading").textContent = reveal.heading || (real.length ? "Dit krijg je écht!" : "Het grote cadeau!");

    // everything she really gets: what was in the big present, and her first present from earlier
    const known = firstOne();
    const list = $("unveil-real");
    list.hidden = !real.length && !known;
    list.replaceChildren(...[...real, ...(known ? [known] : [])].map((p, i) => {
      const item = document.createElement("li");
      item.style.animationDelay = `${300 + i * 250}ms`;
      item.textContent = p.wish || p.title;
      const badge = document.createElement("span");
      if (p === known) {
        item.classList.add("is-earlier");
        badge.className = "real-list__guessed real-list__earlier";
        badge.textContent = "je eerste cadeau";
        item.append(badge);
      } else if (guess.includes(p.id)) {
        badge.className = "real-list__guessed";
        badge.textContent = "goed gegokt!";
        item.append(badge);
      }
      return item;
    }));

    $("unveil-score").textContent = scoreText(guess);
    const nothingElse = !real.length && !reveal.photo && !reveal.video;
    $("unveil-message").textContent = reveal.message || (nothingElse ? `${capitalise(config.fromName)} vertelt het je nu!` : "");

    const img = $("unveil-photo");
    const photo = reveal.photo ? photoFor({ src: reveal.photo }) : null;
    img.hidden = true;
    if (photo) {
      loads(photo.src).then((ok) => {
        if (!ok) return;
        img.src = photo.src;
        img.hidden = false;
      });
    }

    const video = $("unveil-video");
    const clip = reveal.video ? photoFor({ src: reveal.video }) : null;
    video.hidden = !clip;
    if (clip && video.getAttribute("src") !== clip.src) video.src = clip.src;
  }

  function scoreText(guess) {
    const real = new Set(realOnes().map((p) => p.id));
    if (!real.size) return "";
    const right = guess.filter((id) => real.has(id)).length;
    if (!guess.length) return "Je had geen idee... en nu weet je het!";
    if (right === 0) return "Niet geraden... verrassing!";
    if (right === real.size) {
      if (guess.length === right) return "Helemaal goed gegokt!";
      return real.size === 1 ? "Goed gegokt, het zat erbij!" : "Goed gegokt, ze zaten er allemaal bij!";
    }
    return `Je had er ${right} van de ${real.size} goed!`;
  }

  // ---------- Closing: on to the celebration ----------

  function close() {
    $("unveil-video").pause();
    if (dialog.open) dialog.close();
    if (!celebrated) {
      celebrated = true;
      onDone();
    }
  }

  $("unveil-close").addEventListener("click", close);

  // Escape only closes it once the present is open
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (stage === "revealed") close();
  });

  return {
    start,
    /** The reveal again, from her wish list. */
    showAgain() {
      if (!revealedYear()) return;
      celebrated = true; // the celebration already happened (or is about to)
      dialog.dataset.mode = "final";
      paintPresent(present.querySelector("svg"), null);
      render();
      tagText("!");
      unwrap.showOpened();
      setStage("revealed");
      dialog.classList.remove("is-dropping");
      if (!dialog.open) dialog.showModal();
      sfx("chime");
      liveEvent("unveil-again", {});
    },
    /** Let closing the reveal start the celebration (after a reload mid-reveal). */
    isOpen: () => dialog.open,
    /** Her first real present, after two games (or carry on with it). Returns whether it's her turn for it. */
    startFirstGift: () => first.start(),
  };
}

function tagText(text) {
  const q = document.querySelector("#question .mystery__q");
  if (q) q.textContent = text;
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
