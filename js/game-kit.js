// ==========================================================================
//  Everything a game needs to plug into the quest.
//
//    import { setupGame } from "../../js/game-kit.js";
//    const game = setupGame("memory");   // id from js/config.js
//    ...
//    game.win();                         // when she wins
//
//  setupGame also:
//    - sends her back to the hub if this game is still locked
//    - points any link with a data-back attribute at the hub
//    - adds a "Win now" button in dev mode (?dev in the URL)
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
import "./cheers.js"; // the family's cheers pop up on game pages too

// photos already known to load (checked when the game starts, so the win screen can show them at once)
const loadsNow = new Set();

export function setupGame(id) {
  const present = findPresent(id);
  const ownPhoto = photoFor(id);
  if (ownPhoto) loads(ownPhoto.src).then((ok) => ok && loadsNow.add(ownPhoto.src));
  const dev = isDevMode();

  if (!present) {
    console.warn(`[game-kit] No present with id "${id}" in js/config.js, so a win won't show on the hub.`);
  } else if (presentState(id) === "locked" && !dev) {
    location.replace(HUB_URL);
  }

  for (const link of document.querySelectorAll("[data-back]")) {
    link.href = HUB_URL.href;
  }

  // the sound button sits next to Back
  const back = document.querySelector(".game-bar [data-back]");
  if (back) {
    const left = document.createElement("div");
    left.className = "game-bar__left";
    back.replaceWith(left);
    left.append(back, soundButton());
  }

  startLive({ page: present?.title ?? document.title, kind: "game" });

  let won = false;

  // photo: the name of a photo in config.photos to show on the win screen
  // (by default the one named like this game, if there is one)
  function win({ heading = "You did it!", message = "Your present is ready to unwrap.", photo = id } = {}) {
    if (won) return;
    won = true;
    const replay = isUnwrapped(id);
    markUnwrapped(id);
    liveEvent("win", { id, title: present?.title ?? document.title, heading, message });
    showWinDialog({ id, heading, message, replay, photo });
    burst();
    sfx("fanfare");
    buzz([40, 60, 40]);
  }

  if (dev) {
    addDevBar([{ label: "Win now", onClick: () => win({ message: "Skipped with dev mode." }) }]);
  }

  return { id, present, win, isDev: dev };
}

function showWinDialog({ id, heading, message, replay, photo }) {
  const hubLink = new URL(HUB_URL);
  if (!replay) hubLink.searchParams.set("unwrapped", id);

  const dialog = document.createElement("dialog");
  dialog.className = "win";
  dialog.setAttribute("aria-labelledby", "win-heading");
  dialog.innerHTML = `
    <h2 id="win-heading"></h2>
    <p></p>
    <a class="btn" href="${hubLink.href}">${replay ? "Back to presents" : "Unwrap your present"}</a>
  `;
  dialog.querySelector("h2").textContent = heading;
  dialog.querySelector("p").textContent = message;

  const picture = photo ? photoFor(photo) : null;
  if (picture && loadsNow.has(picture.src)) {
    const figure = document.createElement("figure");
    figure.className = "win__photo";
    const img = document.createElement("img");
    img.alt = picture.caption || "A photo";
    img.onerror = () => figure.remove();
    img.src = picture.src;
    figure.append(img);
    if (picture.caption) {
      const caption = document.createElement("figcaption");
      caption.textContent = picture.caption;
      figure.append(caption);
    }
    dialog.prepend(figure);
  }

  // Keep the dialog up if Escape is pressed; the button is the way forward
  dialog.addEventListener("cancel", (event) => event.preventDefault());

  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector("a").focus();
}

/** Small floating toolbar shown only in dev mode. */
export function addDevBar(buttons) {
  const bar = document.createElement("div");
  bar.className = "dev-bar";
  for (const { label, onClick } of buttons) {
    const button = document.createElement("button");
    button.className = "btn";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    bar.append(button);
  }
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
