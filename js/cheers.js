// ==========================================================================
//  Cheers from the family. When they tap a reaction or send a message on the
//  watch page, it pops up on her screen. Buttons marked data-hug ("Send the
//  family a hug") appear while the family is watching and send a hug back.
//
//  Imported by the living room and by every game (through game-kit.js).
// ==========================================================================

import { onFamilyMessage, onWatchChange, liveEvent } from "./live.js";
import { sfx, buzz } from "./audio.js";

// Only these come through, whatever is sent
const REACTIONS = ["❤️", "👏", "😂", "🎉", "😮", "🎄", "⭐"];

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

onFamilyMessage((kind, text) => {
  if (kind === "react") {
    floatEmoji(text);
    sfx("blip");
  } else if (kind === "message") {
    showMessage(text);
    sfx("blip");
    buzz(20);
  }
});

// "Send the family a hug" buttons
export function wireHugButtons(root = document) {
  const buttons = [...root.querySelectorAll("[data-hug]")];
  if (!buttons.length) return;
  for (const button of buttons) {
    const label = button.textContent;
    button.addEventListener("click", () => {
      liveEvent("hug", {});
      floatEmoji("❤️", 6);
      sfx("hug");
      button.textContent = "Knuffel verstuurd!";
      button.disabled = true;
      setTimeout(() => {
        button.textContent = label;
        button.disabled = false;
      }, 3000);
    });
  }
  onWatchChange((watching) => buttons.forEach((button) => (button.hidden = !watching)));
}
