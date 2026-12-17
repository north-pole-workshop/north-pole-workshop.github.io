// ==========================================================================
//  Her photos. Every photo spot on the site is an <image data-photo="name">
//  (or <img data-photo="name">) with a painted placeholder underneath. The
//  names point at entries in config.photos, so dropping a file with the
//  right name into the photos/ folder is all it takes.
//
//  A photo that's missing simply leaves the placeholder showing. In dev mode
//  (?dev) each empty spot is labelled with the file it's waiting for.
// ==========================================================================

import { config } from "./config.js";
import { isDevMode } from "./progress.js";

const SITE_ROOT = new URL("../", import.meta.url);
const NS = "http://www.w3.org/2000/svg";

// Album order: the living room first, then any extra photos, then the games
const ROOM_SLOTS = ["wall", "mantel", "globe"];
const GAME_SLOTS = ["mix", "roll", "bake", "decorate", "fotoprinter", "kookboek"];
const PRINTS_KEY = "secret-santa-prints"; // what she printed in the photo printer game
const FAMILY_KEY = "secret-santa-family-photos"; // what the family sent from the watch page
const FAMILY_SEEN_KEY = "secret-santa-family-seen";

/** { slot, src, caption } for a named photo, or null if none is set. */
export function photoFor(slot) {
  const entry = typeof slot === "object" ? slot : config.photos?.[slot];
  if (!entry) return null;
  const item = typeof entry === "string" ? { src: entry } : entry;
  if (!item.src) return null;
  return {
    slot: typeof slot === "string" ? slot : null,
    src: new URL(item.src, SITE_ROOT).href,
    file: item.src,
    caption: item.caption ?? "",
  };
}

/** Fill every photo spot inside `root`. */
export function fillPhotos(root = document) {
  ensurePlaceholder();
  const dev = isDevMode();
  for (const el of root.querySelectorAll("[data-photo]")) {
    const photo = photoFor(el.dataset.photo);
    // dev mode: label the spot with the file it's waiting for (just the name, to fit small spots)
    const missing = () => dev && labelSpot(el, photo ? photo.file.split("/").pop() : `photos.${el.dataset.photo}`);
    if (!photo) {
      missing();
      continue;
    }
    // Only attach the photo once it has loaded, so a missing file leaves the
    // painted placeholder showing (not the browser's broken-image icon)
    loads(photo.src).then((ok) => {
      if (!ok) return missing();
      if (el instanceof SVGElement) el.setAttribute("href", photo.src);
      else el.src = photo.src;
    });
  }
}

const loadCache = new Map();

/** Resolves true if the image at `src` loads. */
export function loads(src) {
  if (!loadCache.has(src)) {
    loadCache.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }));
  }
  return loadCache.get(src);
}

/** The prints she made in the photo printer game (kept on her phone). */
export function savedPrints() {
  try {
    const list = JSON.parse(localStorage.getItem(PRINTS_KEY));
    if (!Array.isArray(list)) return [];
    return list
      .map((p) => photoFor({ src: p?.src, caption: p?.caption }))
      .filter(Boolean)
      .map((photo) => ({ ...photo, print: true }));
  } catch {
    return [];
  }
}

/** The photos the family sent from the watch page, newest first (kept on her phone). */
export function familyPhotos() {
  try {
    const list = JSON.parse(localStorage.getItem(FAMILY_KEY));
    if (!Array.isArray(list)) return [];
    return list
      .filter((p) => typeof p?.src === "string" && p.src.startsWith("data:image/"))
      .map((p) => ({ ...photoFor({ src: p.src, caption: p.caption ?? "" }), family: true, t: p.t ?? 0 }));
  } catch {
    return [];
  }
}

/** The newest family photo she has already seen in a frame (its time), so a new one can be shown first. */
export function familySeenUpTo() {
  try {
    return Number(localStorage.getItem(FAMILY_SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function markFamilySeen(t) {
  try {
    localStorage.setItem(FAMILY_SEEN_KEY, String(Math.max(t, familySeenUpTo())));
  } catch {
    // fine
  }
}

/** Keep a photo the family sent: the newest four (older ones make room if the phone runs short). */
export function keepFamilyPhoto({ src, caption = "" }) {
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem(FAMILY_KEY)) ?? [];
  } catch {
    list = [];
  }
  if (!Array.isArray(list)) list = [];
  list = [{ src, caption, t: Date.now() }, ...list].slice(0, 4);
  while (list.length) {
    try {
      localStorage.setItem(FAMILY_KEY, JSON.stringify(list));
      // (the frames in the living room show it next: js/slideshow.js)
      dispatchEvent(new CustomEvent("photos-changed", { detail: { family: list[0] } }));
      return true;
    } catch {
      list.pop(); // full: let the oldest go
    }
  }
  return false;
}

/** Every photo for the frames, in album order (the family's after the room's, her own prints
 *  last), before checking which ones load. */
export function albumCandidates() {
  const extras = (config.photos?.album ?? []).map((entry) => photoFor(entry));
  return [...ROOM_SLOTS.map((s) => photoFor(s)), ...familyPhotos(), ...extras, ...GAME_SLOTS.map((s) => photoFor(s)), ...savedPrints()].filter(Boolean);
}

/** The photos that actually load, in album order. */
export async function albumPhotos() {
  const list = albumCandidates();
  const checked = await Promise.all(list.map(async (photo) => ((await loads(photo.src)) ? photo : null)));
  return checked.filter(Boolean);
}

/** SVG for a pinned polaroid holding a photo spot (used in the games). */
export function polaroidMarkup(slot, { w = 100, h = 122 } = {}) {
  const pad = 7;
  const side = w - pad * 2;
  const photo = photoFor(slot);
  const caption = (photo?.caption ?? "").replace(/[<>&"]/g, "");
  const id = `clip-polaroid-${slot}`;
  return `
    <rect x="${-w / 2 + 3}" y="${-h / 2 + 5}" width="${w}" height="${h}" rx="3" fill="#000" opacity="0.28"/>
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3" fill="#fbf8f1"/>
    <clipPath id="${id}"><rect x="${-w / 2 + pad}" y="${-h / 2 + pad}" width="${side}" height="${side}"/></clipPath>
    <g clip-path="url(#${id})">
      <use href="#photo-placeholder" x="${-w / 2 + pad}" y="${-h / 2 + pad}" width="${side}" height="${side}"/>
      <image data-photo="${slot}" x="${-w / 2 + pad}" y="${-h / 2 + pad}" width="${side}" height="${side}" preserveAspectRatio="xMidYMid slice"/>
    </g>
    <text class="polaroid__caption" x="0" y="${h / 2 - 7}" text-anchor="middle">${caption}</text>
    <rect x="-20" y="${-h / 2 - 9}" width="40" height="16" rx="2" fill="#f3e6cf" opacity="0.85" transform="rotate(-5)"/>`;
}

// ---------- internals ----------

function labelSpot(el, text) {
  if (el.dataset.labelled) return;
  el.dataset.labelled = "1";
  if (!(el instanceof SVGElement)) return;
  const x = Number(el.getAttribute("x"));
  const y = Number(el.getAttribute("y"));
  const w = Number(el.getAttribute("width"));
  const h = Number(el.getAttribute("height"));
  const size = Math.max(6, Math.min(16, h / 6));
  const label = document.createElementNS(NS, "g");
  label.setAttribute("class", "photo-label");
  label.setAttribute("pointer-events", "none");
  label.innerHTML = `
    <rect x="${x}" y="${y + h - size * 1.9}" width="${w}" height="${size * 1.9}" fill="#000" opacity="0.6"/>
    <text x="${x + w / 2}" y="${y + h - size * 0.6}" text-anchor="middle" font-size="${size}" fill="#fff" font-family="system-ui, sans-serif">${text}</text>`;
  // (above the photos that come by in a living-room frame, so it stays readable)
  const slides = el.nextElementSibling?.classList.contains("r-slides") ? el.nextElementSibling : null;
  (slides ?? el).after(label);
}

// The painted winter scene shown until a photo is added (the living room has it built in)
function ensurePlaceholder() {
  if (document.getElementById("photo-placeholder")) return;
  const holder = document.createElementNS(NS, "svg");
  holder.setAttribute("width", "0");
  holder.setAttribute("height", "0");
  holder.setAttribute("aria-hidden", "true");
  holder.style.position = "absolute";
  holder.innerHTML = `<defs>
    <linearGradient id="ph-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c4160"/><stop offset="1" stop-color="#5b8db8"/></linearGradient>
    <symbol id="photo-placeholder" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="120" fill="url(#ph-sky)"/>
      <circle cx="122" cy="30" r="12" fill="#f4ecd0"/>
      <circle cx="30" cy="22" r="1.4" fill="#fff"/><circle cx="62" cy="14" r="1.1" fill="#fff"/><circle cx="92" cy="34" r="1.2" fill="#fff"/>
      <path d="M 0 88 Q 40 66 86 84 Q 126 98 160 78 V 120 H 0 Z" fill="#dfe8f0"/>
      <path d="M 0 102 Q 52 86 104 100 Q 136 108 160 98 V 120 H 0 Z" fill="#f4f8fb"/>
      <path d="M 52 50 L 66 78 L 38 78 Z M 52 60 L 70 90 L 34 90 Z" fill="#2a7a50"/>
      <rect x="49" y="90" width="6" height="7" fill="#5a3a24"/>
      <circle cx="52" cy="48" r="3" fill="#f2c14e"/>
    </symbol></defs>`;
  document.body.prepend(holder);
}
