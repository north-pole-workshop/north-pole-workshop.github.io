// ==========================================================================
//  Cheers from the family. When they tap a reaction or send a message on the
//  watch page, it pops up on her screen. Buttons marked data-hug ("Send the
//  family a hug") appear while the family is watching and send a hug back.
//
//  Imported by the living room and by every game (through game-kit.js).
// ==========================================================================

import { onFamilyMessage, onWatchChange, liveEvent } from "./live.js";
import { sfx, buzz } from "./audio.js";
import { keepFamilyPhoto } from "./photos.js";
import { remember, count } from "./journal.js";

// Only these come through, whatever is sent
const REACTIONS = ["❤️", "👏", "😂", "🎉", "😮", "🎄", "⭐", "😍"];

let layer = null;

function ensureLayer() {
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "cheers";
    layer.setAttribute("aria-live", "polite");
  }
  // During the big question at the end (a full-screen dialog), cheers go inside it, so she still sees them
  const host = document.querySelector("dialog.question[open]") ?? document.body;
  if (layer.parentNode !== host) host.append(layer);
  return layer;
}

export function floatEmoji(emoji, count = 4) {
  if (!REACTIONS.includes(emoji)) return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = ensureLayer();
  for (let i = 0; i < (reducedMotion ? 1 : count); i++) {
    const el = document.createElement("span");
    el.className = "cheer-emoji";
    el.textContent = emoji;
    el.setAttribute("aria-hidden", "true");
    el.style.left = `${62 + Math.random() * 30}%`;
    el.style.setProperty("--delay", `${i * 0.18}s`);
    el.style.setProperty("--d", `${2.2 + Math.random() * 0.8}s`);
    el.style.setProperty("--drift", `${(Math.random() - 0.5) * 120}px`);
    root.append(el);
    setTimeout(() => el.remove(), 3600);
  }
}

let messageTimer = null;

function showMessage(text) {
  const clean = String(text).trim().slice(0, 80);
  if (!clean) return;
  const root = ensureLayer();
  root.querySelector(".cheer-message")?.remove();
  const box = document.createElement("div");
  box.className = "cheer-message";
  box.setAttribute("role", "status");
  const from = document.createElement("small");
  from.textContent = "De familie zegt";
  const words = document.createElement("p");
  words.textContent = clean;
  box.append(from, words);
  root.append(box);
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    box.classList.add("is-leaving");
    setTimeout(() => box.remove(), 450);
  }, 4800);
}

// A photo from the family (taken with the laptop's camera on the watch page):
// it drops in like a polaroid for a few seconds, never in her way (taps go
// straight through), and it's kept for the photo frames in the living room.
let photoTimer = null;

function showPhoto({ src, caption }) {
  const root = ensureLayer();
  root.querySelector(".cheer-photo")?.remove();
  const card = document.createElement("figure");
  card.className = "cheer-photo";
  card.setAttribute("role", "status");
  const kicker = document.createElement("small");
  kicker.textContent = "De familie stuurt een foto!";
  const img = document.createElement("img");
  img.alt = "Een foto van de familie";
  img.src = src;
  const words = document.createElement("figcaption");
  words.textContent = caption;
  const kept = keepFamilyPhoto({ src, caption });
  const where = document.createElement("span");
  where.className = "cheer-photo__kept";
  where.textContent = kept ? "Hij hangt nu ook in je fotolijstjes" : "";
  card.append(kicker, img, words, where);
  root.append(card);
  sfx("shutter");
  setTimeout(() => sfx("chime"), 300);
  buzz([20, 60, 20]);
  liveEvent("family-photo", { kept });
  clearTimeout(photoTimer);
  photoTimer = setTimeout(() => {
    card.classList.add("is-leaving");
    setTimeout(() => card.remove(), 600);
  }, document.body.classList.contains("game-page") ? 6000 : 8000); // a bit shorter in the middle of a game
}

onFamilyMessage((kind, text) => {
  if (kind === "react") {
    floatEmoji(text);
    sfx("blip");
    if (REACTIONS.includes(text)) count(`react:${text}`); // for her book: how many hearts...
  } else if (kind === "message") {
    showMessage(text);
    sfx("blip");
    buzz(20);
    const clean = String(text).trim().slice(0, 80);
    if (clean) remember("cheer", { text: clean }); // ...and every word the family sent
  } else if (kind === "photo") {
    showPhoto(text);
  }
});

// The moment the family started watching (once), for her book
onWatchChange((watching) => {
  if (watching) remember("watching", {}, { once: "watching" });
});

// "Send the family a hug" buttons. data-hug="icon": an icon button (in the top bar),
// which says thanks in a little tip under it instead of changing its text.
export function wireHugButtons(root = document) {
  const buttons = [...root.querySelectorAll("[data-hug]")];
  if (!buttons.length) return;
  for (const button of buttons) {
    const label = button.textContent;
    const icon = button.dataset.hug === "icon";
    button.addEventListener("click", () => {
      liveEvent("hug", {});
      floatEmoji("❤️", 6);
      sfx("hug");
      buzz(20);
      button.disabled = true;
      if (icon) {
        button.classList.add("is-sent");
        tipUnder(button, "Knuffel verstuurd!");
      } else {
        button.textContent = "Knuffel verstuurd!";
      }
      setTimeout(() => {
        if (!icon) button.textContent = label;
        button.classList.remove("is-sent");
        button.disabled = false;
      }, 3000);
    });
  }
  onWatchChange((watching) => buttons.forEach((button) => (button.hidden = !watching)));
}

/** A small note under a button for a few seconds. */
export function tipUnder(anchor, text, ms = 2600) {
  const box = anchor.getBoundingClientRect();
  const centre = box.left + box.width / 2;
  const x = Math.min(Math.max(centre, 110), innerWidth - 110);
  const tip = document.createElement("p");
  tip.className = "hud-tip";
  tip.setAttribute("role", "status");
  tip.textContent = text;
  tip.style.left = `${x}px`;
  tip.style.top = `${box.bottom + 12}px`;
  tip.style.setProperty("--arrow", `${centre - x}px`);
  document.body.append(tip);
  setTimeout(() => tip.classList.add("is-leaving"), ms);
  setTimeout(() => tip.remove(), ms + 500);
}
