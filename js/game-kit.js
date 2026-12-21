// ==========================================================================
//  Everything a game needs to plug into the quest.
//
//    import { setupGame } from "../../js/game-kit.js";
//    const game = setupGame("memory");   // id from js/config.js
//    ...
//    game.win();                         // when she wins
//    game.win({ heading, stars: 2, message })  // with a star rating
//    game.win({ ..., keepsake: { ... } })  // and something for her book (boek/)
//
//  game.full is false the first time she plays a game: the games with a lot
//  in them (Klik & Print, Dobbelavond, the cooling rack in Kerstbakkerij)
//  then play a shorter version. Once she has won it, "Nog een keer spelen"
//  gives her the full version. ?full or ?short in the address picks one.
//
//  setupGame also:
//    - sends her back to the hub if this game isn't playable yet
//    - points any link with a data-back attribute at the hub (wrapped in
//      the present's paper on the way, see js/transition.js)
//    - adds a "Nu winnen" button in dev mode (?dev in the URL)
//    - starts the live view, so the family can watch on the laptop
// ==========================================================================

import {
  markUnwrapped,
  isUnwrapped,
  presentState,
  findPresent,
  isDevMode,
  HUB_URL,
} from "./progress.js";
import { burst } from "./confetti.js";
import { photoFor, loads } from "./photos.js";
import { startLive, liveEvent } from "./live.js";
import { sfx, buzz, soundButton } from "./audio.js";
import { leaveTo, arrived } from "./transition.js";
import { gateNeeded, showGate } from "./gate.js";
import "./cheers.js"; // the family's cheers pop up on game pages too
import { keep } from "./journal.js";

// photos already known to load (checked when the game starts, so the win screen can show them at once)
const loadsNow = new Set();

/**
 * id: the present's id in js/config.js.
 * options.photo: the photo (a name in config.photos) shown when she wins; by default the one named like the game.
 */
export function setupGame(id, { photo: winPhoto = id } = {}) {
  const present = findPresent(id);
  const params = new URLSearchParams(location.search);
  const full = params.has("full") ? true : params.has("short") ? false : isUnwrapped(id);
  const ownPhoto = photoFor(winPhoto);
  if (ownPhoto) loads(ownPhoto.src).then((ok) => ok && loadsNow.add(ownPhoto.src));
  const dev = isDevMode();

  if (!present) {
    console.warn(`[game-kit] No present with id "${id}" in js/config.js, so a win won't show on the hub.`);
  } else if (["locked", "later", "away"].includes(presentState(id)) && !dev) {
    location.replace(HUB_URL); // not its turn yet (an earlier present first, her first real present, or not in the room before the break)
  }

  // "Terug": back to the living room, wrapped in this present's paper
  for (const link of document.querySelectorAll("[data-back]")) {
    link.href = HUB_URL.href;
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      leaveTo(HUB_URL.href, { color: present?.color, from: link, to: "de woonkamer" });
    });
  }

  // the sound button sits next to Back
  const back = document.querySelector(".game-bar [data-back]");
  if (back) {
    const left = document.createElement("div");
    left.className = "game-bar__left";
    back.replaceWith(left);
    left.append(back, soundButton());
  }

  addRoomLife();

  startLive({ page: present?.title ?? document.title, kind: "game" });
  // opened straight from a link, before the family was watching: wait for them (js/gate.js)
  if (gateNeeded()) showGate();

  let won = false;

  // stars: 1 to 3 (optional); photo: the name of a photo in config.photos to
  // show when she wins (by default the one named like this game, if there is one);
  // keepsake: what she made, for her Christmas book at the end (js/journal.js, boek/)
  function win({ kicker, heading = "Het is je gelukt!", message = "Er komt iets nieuws op je verlanglijstje!", stars = 0, photo = winPhoto, keepsake = null } = {}) {
    if (won) return;
    won = true;
    const replay = isUnwrapped(id);
    markUnwrapped(id);
    keep(id, keepsake);
    liveEvent("win", { id, title: present?.title ?? document.title, heading, message, stars });
    showWin({ id, kicker, heading, stars, message, replay, photo });
    burst();
    sfx("fanfare", stars); // with stars on the tag, they do the twinkling (audio.js)
    buzz([40, 60, 40]);
  }

  if (dev) {
    addDevBar([{ label: "Nu winnen", onClick: () => win({ message: "Overgeslagen met de dev-modus." }) }]);
  }

  // `arrived`: once the wrapping paper is torn open (on her tap: js/transition.js).
  // Start the game then, so it has sound and she sees it begin.
  return { id, present, win, isDev: dev, full, arrived };
}

function showWin({ id, kicker, heading, stars, message, replay, photo }) {
  const hubLink = new URL(HUB_URL);
  if (!replay) hubLink.searchParams.set("unwrapped", id);
  const present = findPresent(id);
  showRibbon({
    kicker: kicker ?? "Gelukt!",
    heading,
    stars,
    message,
    photo,
    // (not "unwrap your present": a game only puts the idea of it on her wish list;
    // the real unwrapping comes at the very end)
    action: { label: replay ? "Terug naar de woonkamer" : "Zet het op je lijstje", href: hubLink.href },
    auto: readTime(`${heading} ${message}`) + (photo && photoFor(photo) ? 1500 : 0),
  }).then(({ from }) => leaveTo(hubLink.href, { color: present?.color, from, to: "de woonkamer" }));
}

/**
 * A little life in the room around the game (css/style.css, "The room
 * around each game"): specks of dust drifting up through the lamplight,
 * a few spare bits each room can use for its own motion (snow past the
 * kitchen window, the candle on the dice table), and a hop of the step tag
 * whenever it changes. All of it is CSS once it's on the page, so none of
 * it costs anything to the family's live view.
 */
function addRoomLife() {
  const motes = document.createElement("div");
  motes.className = "room-motes";
  motes.setAttribute("aria-hidden", "true");
  const fx = document.createElement("div");
  fx.className = "room-fx";
  fx.setAttribute("aria-hidden", "true");
  fx.innerHTML = "<span></span><span></span><span></span><span></span>";
  document.body.append(motes, fx);

  // two classes taking turns, so the hop also plays again on the family's laptop
  const stat = document.querySelector(".game-bar .game-stat");
  if (!stat) return;
  let turn = false;
  let last = stat.textContent.trim();
  new MutationObserver(() => {
    const now = stat.textContent.trim();
    const first = !last; // filled in as the game starts: it arrives with the bar instead
    if (!now || now === last) return;
    last = now;
    if (first) return;
    sfx("step");
    turn = !turn;
    stat.classList.toggle("is-bump-a", turn);
    stat.classList.toggle("is-bump-b", !turn);
  }).observe(stat, { childList: true, characterData: true, subtree: true });
}

/** Time to read a few words, give or take. */
function readTime(text) {
  return Math.min(9000, Math.max(5000, 2600 + text.length * 40));
}

/**
 * The banner after a win (or a finished step): a gift tag on a ribbon across
 * the screen. There's nothing to close: the button fills up and it carries on
 * by itself, or straight away with a tap. Tapping the tag itself stops the
 * countdown, for a longer look (the button still goes on).
 *
 *   await showRibbon({ kicker, heading, stars, message, photo, dots, action: { label, href }, auto })
 *
 * Resolves with { from } (the button) when she goes on. With action.href the
 * caller does the going (so it can wrap the page up first).
 */
export function showRibbon({ kicker = "", heading = "", stars = 0, message = "", photo = null, dots = null, action, auto = 5000 }) {
  sfx("ribbon", stars);
  return new Promise((resolve) => {
    const layer = document.createElement("div");
    layer.className = "ribbon";
    layer.innerHTML = `
      <div class="ribbon__band" aria-hidden="true"></div>
      <section class="ribbon__card" role="status" aria-live="polite">
        <p class="ribbon__kicker"></p>
        <h2 class="ribbon__heading"></h2>
        ${stars ? `<p class="ribbon__stars" aria-label="${stars} van de 3 sterren">${[1, 2, 3]
          .map((n) => `<span class="${n <= stars ? "is-on" : ""}" style="animation-delay: ${450 + n * 170}ms">${n <= stars ? "★" : "☆"}</span>`).join("")}</p>` : ""}
        <p class="ribbon__message"></p>
        ${dots ? `<ol class="ribbon__dots" aria-hidden="true">${Array.from({ length: dots.total }, (_, i) => `<li class="${i < dots.done ? "is-done" : ""}"></li>`).join("")}</ol>` : ""}
        <${action.href ? "a" : "button type=\"button\""} class="btn ribbon__go"><span class="ribbon__fill" aria-hidden="true"></span><span class="ribbon__label"></span></${action.href ? "a" : "button"}>
      </section>`;
    const card = layer.querySelector(".ribbon__card");
    layer.querySelector(".ribbon__kicker").textContent = kicker;
    layer.querySelector(".ribbon__kicker").hidden = !kicker;
    layer.querySelector(".ribbon__heading").textContent = heading;
    layer.querySelector(".ribbon__message").textContent = message;
    layer.querySelector(".ribbon__message").hidden = !message;
    const go = layer.querySelector(".ribbon__go");
    go.querySelector(".ribbon__label").textContent = action.label;
    if (action.href) go.href = action.href;
    layer.style.setProperty("--auto", `${auto}ms`);

    // her photo, pinned to the tag like a polaroid (once it's known to load)
    const picture = photo ? photoFor(photo) : null;
    const addPhoto = () => {
      const figure = document.createElement("figure");
      figure.className = "ribbon__photo";
      const img = document.createElement("img");
      img.alt = picture.caption || "Een foto";
      img.onerror = () => figure.remove();
      img.src = picture.src;
      figure.append(img);
      if (picture.caption) {
        const caption = document.createElement("figcaption");
        caption.textContent = picture.caption;
        figure.append(caption);
      }
      card.prepend(figure);
      card.classList.add("has-photo");
    };
    if (picture && loadsNow.has(picture.src)) addPhoto();
    else if (picture) loads(picture.src).then((ok) => ok && layer.isConnected && addPhoto());

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      layer.classList.add("is-leaving");
      sfx("whoosh");
      if (!action.href) setTimeout(() => layer.remove(), 450);
      resolve({ from: go });
    };
    let timer = setTimeout(finish, auto + 700);

    go.addEventListener("click", (event) => {
      event.preventDefault(); // the caller goes there, wrapped in paper
      finish();
    });
    // a tap on the tag: stay a while
    card.addEventListener("click", (event) => {
      if (event.target.closest(".ribbon__go") || done) return;
      clearTimeout(timer);
      layer.classList.add("is-paused");
    });
    document.body.append(layer);
    // keyboard and mouse: ready to press Enter (on a phone a focus ring would only distract)
    if (matchMedia("(pointer: fine)").matches) go.focus({ preventScroll: true });
  });
}

/** Small floating toolbar shown only in dev mode (folded behind a "Dev" button on phones). */
export function addDevBar(buttons) {
  const bar = document.createElement("div");
  bar.className = "dev-bar";
  const tools = document.createElement("div");
  tools.className = "dev-bar__tools";
  for (const { label, onClick } of buttons) {
    const button = document.createElement("button");
    button.className = "btn";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    tools.append(button);
  }
  const toggle = document.createElement("button");
  toggle.className = "dev-bar__toggle";
  toggle.type = "button";
  toggle.textContent = "Dev";
  toggle.setAttribute("aria-expanded", "false");
  toggle.addEventListener("click", () => {
    const open = bar.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  bar.append(tools, toggle);
  document.body.append(bar);
}

/** Fisher–Yates shuffle, handy for most games. Returns a new array. */
export function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
