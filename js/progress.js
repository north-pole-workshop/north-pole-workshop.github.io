// ==========================================================================
//  Saves which presents are unwrapped, in the browser's localStorage.
//  Progress stays on her phone between visits; nothing is sent anywhere.
// ==========================================================================

import { config } from "./config.js";
import { forgetEnding, resetJournal } from "./journal.js";

const STORAGE_KEY = "secret-santa-progress-v1";
const DEV_KEY = "secret-santa-dev";

function emptyProgress() {
  return { unwrapped: {}, found: {}, runaways: {}, stars: {}, introSeen: false };
}

export function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.unwrapped === "object") return { ...emptyProgress(), ...saved };
  } catch {
    // Storage blocked or corrupt: start fresh
  }
  return emptyProgress();
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage blocked (rare). The hub still shows the unwrap via the URL.
  }
}

export function isUnwrapped(id) {
  return Boolean(loadProgress().unwrapped[id]);
}

export function markUnwrapped(id) {
  const progress = loadProgress();
  if (!progress.unwrapped[id]) {
    progress.unwrapped[id] = new Date().toISOString();
    progress.found[id] ??= progress.unwrapped[id];
    saveProgress(progress);
  }
}

/** Found = she has pulled the present out of its hiding spot in the room. */
export function isFound(id) {
  return Boolean(loadProgress().found[id]);
}

export function markFound(id) {
  const progress = loadProgress();
  if (!progress.found[id]) {
    progress.found[id] = new Date().toISOString();
    saveProgress(progress);
  }
}

/** Whether she has already seen the "your presents are hidden" note. */
export function introSeen() {
  return loadProgress().introSeen === true;
}

export function markIntroSeen() {
  const progress = loadProgress();
  progress.introSeen = true;
  saveProgress(progress);
}

/** Whether she has found the secret behind the picture frame. */
export function secretSeen() {
  return loadProgress().secretSeen === true;
}

export function markSecretSeen() {
  const progress = loadProgress();
  progress.secretSeen = true;
  saveProgress(progress);
}

/** Runaway gingerbread cookies she has caught in the living room. */
export function markRunaway(id) {
  const progress = loadProgress();
  progress.runaways = { ...progress.runaways, [id]: true };
  saveProgress(progress);
}

/** Best star rating (1 to 3) for a game, or 0 if not played yet. */
export function starsOf(id) {
  return loadProgress().stars?.[id] ?? 0;
}

export function saveStars(id, stars) {
  const progress = loadProgress();
  if (stars > (progress.stars?.[id] ?? 0)) {
    progress.stars = { ...progress.stars, [id]: stars };
    saveProgress(progress);
  }
}

/** The big reveal at the end: the year it happened, or null if it hasn't yet. */
export function revealedYear() {
  return loadProgress().revealed ?? null;
}

export function markRevealed() {
  const progress = loadProgress();
  progress.revealed ??= new Date().getFullYear();
  saveProgress(progress);
}

/** The family gave the sign: she may unwrap the big present (kept, so a reload carries on). */
export function unwrapAllowed() {
  return Boolean(loadProgress().unwrapGo);
}

export function markUnwrapAllowed() {
  const progress = loadProgress();
  progress.unwrapGo = true;
  saveProgress(progress);
}

/** Her guess before the reveal: the ids of the presents she thinks are real (null: no guess yet). */
export function savedGuess() {
  const guess = loadProgress().guess;
  return Array.isArray(guess) ? guess : null;
}

export function saveGuess(ids) {
  const progress = loadProgress();
  progress.guess = [...ids];
  saveProgress(progress);
}

/** The celebration after the reveal: the year it happened (shown on the certificate), or null. */
export function finaleYear() {
  return loadProgress().finale ?? null;
}

export function markFinale() {
  const progress = loadProgress();
  progress.finale ??= new Date().getFullYear();
  saveProgress(progress);
}

/** Whether she has opened the secret letter (her book comes after it). */
export function letterRead() {
  return Boolean(loadProgress().letterRead);
}

export function markLetterRead() {
  const progress = loadProgress();
  progress.letterRead ??= new Date().toISOString();
  saveProgress(progress);
}

/** Her Christmas book (boek/): when Kaneel gave it to her, or null if not yet. */
export function bookGiven() {
  return loadProgress().bookGiven ?? null;
}

export function markBookGiven() {
  const progress = loadProgress();
  progress.bookGiven ??= new Date().toISOString();
  saveProgress(progress);
}

/** Whether she has opened her book (the room stops pointing at it then). */
export function bookOpened() {
  return Boolean(loadProgress().bookOpened);
}

export function markBookOpened() {
  const progress = loadProgress();
  progress.bookOpened ??= new Date().toISOString();
  saveProgress(progress);
}

/** Dev mode: forget the ending (guess, reveal, celebration, secret, book), keep the games. */
export function resetEnding() {
  const progress = loadProgress();
  for (const key of ["guess", "unwrapGo", "revealed", "finale", "secretSeen", "letterRead", "bookGiven", "bookOpened"]) delete progress[key];
  saveProgress(progress);
  forgetEnding();
}

// What else she leaves on this device: games halfway, her cookies' shapes, her
// prints, the family's photos, "she has flown before", the journal of her
// evening and her place in the book. ?reset clears it all.
const PLAY_KEYS = [
  "secret-santa-journal",
  "secret-santa-book",
  "secret-santa-book-found",
  "secret-santa-bakken",
  "secret-santa-cookies",
  "secret-santa-dobbelen",
  "secret-santa-foto",
  "secret-santa-potten",
  "secret-santa-prints",
  "secret-santa-family-photos",
  "secret-santa-family-seen",
  "secret-santa-flown",
];

export function resetProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    for (const key of PLAY_KEYS) localStorage.removeItem(key);
  } catch {
    // nothing to clear
  }
  resetJournal();
}

export function findPresent(id) {
  return config.presents.find((p) => p.id === id);
}

/**
 * One of:
 *   "unwrapped"  already won
 *   "ready"      can be played now
 *   "locked"     an earlier present must be unwrapped first (sequential mode)
 *   "wrapping"   no game yet (game: null in config)
 */
export function presentState(id) {
  const index = config.presents.findIndex((p) => p.id === id);
  const present = config.presents[index];
  if (!present) return "wrapping";
  if (isUnwrapped(id)) return "unwrapped";
  if (!present.game) return "wrapping";
  if (config.sequential) {
    const earlierOpen = config.presents.slice(0, index).some((p) => !isUnwrapped(p.id));
    if (earlierOpen) return "locked";
  }
  return "ready";
}

/** The first earlier present that still needs unwrapping (for "Unlocks after …" text). */
export function blockingPresent(id) {
  const index = config.presents.findIndex((p) => p.id === id);
  return config.presents.slice(0, index).find((p) => !isUnwrapped(p.id));
}

// ---------- Dev mode: add ?dev to any URL, ?dev=off to leave ----------

export function isDevMode() {
  const params = new URLSearchParams(location.search);
  try {
    if (params.has("dev")) {
      if (params.get("dev") === "off") sessionStorage.removeItem(DEV_KEY);
      else sessionStorage.setItem(DEV_KEY, "1");
    }
    return sessionStorage.getItem(DEV_KEY) === "1";
  } catch {
    return params.has("dev") && params.get("dev") !== "off";
  }
}

/** URL of the hub page, worked out from where this file lives. */
export const HUB_URL = new URL("../", import.meta.url);
