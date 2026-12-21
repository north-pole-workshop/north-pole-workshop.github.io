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

/** Her Christmas book (boek/): when Mistletoe gave it to her, or null if not yet. */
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

// ---------- Her first real present (config.firstGift) ----------
//
// After her first two games (config.firstGift.afterGames) she unwraps one of
// the real presents: always one that goes with a game she has played. Saved as
// progress.firstGift = { id, at, go, opened, pauseOver }: which one and when it
// was picked, the family's sign, when she unwrapped it, when the pause ended.

/** After how many games her first real present comes; 0 when there's none (they all wait for the end). */
export function firstGiftAfter() {
  const n = Math.floor(Number(config.firstGift?.afterGames) || 0);
  const games = config.presents.filter((p) => p.game);
  const real = games.filter((p) => p.real);
  // the big present at the end needs at least one real present left in it
  return n >= 1 && n < games.length && real.length >= 2 ? n : 0;
}

/** Whether a pause follows her first present (everyone at home opens theirs). */
export function pauseAfterFirstGift() {
  return config.firstGift?.pause !== false;
}

/** The games she has won, in the order she first won them. */
function playedInOrder(progress) {
  return config.presents
    .filter((p) => p.game && progress.unwrapped[p.id])
    .sort((a, b) => String(progress.unwrapped[a.id]).localeCompare(String(progress.unwrapped[b.id])));
}

/**
 * Her first real present, or null when there isn't one (see firstGiftAfter):
 *   { state, present, go, opened, pauseOver }
 * state:
 *   "coming"  not yet (present: null)
 *   "due"     time for it: the room hands it to her (go: the family gave the sign)
 *   "paused"  she has unwrapped it; the pause for everyone else's presents is on
 *   "done"    unwrapped, and the pause is over: she plays on
 */
export function firstGift() {
  const n = firstGiftAfter();
  if (!n) return null;
  const progress = loadProgress();
  const saved = progress.firstGift;
  const picked = saved?.id ? findPresent(saved.id) : null;
  if (picked) {
    const state = !saved.opened ? "due" : saved.pauseOver || !pauseAfterFirstGift() ? "done" : "paused";
    return { state, present: picked, go: Boolean(saved.go), opened: saved.opened ?? null, pauseOver: saved.pauseOver ?? null, at: saved.at ?? null };
  }
  // (the big present already opened without one, e.g. with an older js/config.js: no early present any more)
  if (revealedYear()) return null;
  const played = playedInOrder(progress);
  if (played.length < n) return { state: "coming", present: null };
  // the newest real one among her first games (the room steers her so there is one);
  // if there isn't one after all (sequential mode), the first real one she plays after that
  const present = played.slice(0, n).filter((p) => p.real).at(-1) ?? played.slice(n).find((p) => p.real) ?? null;
  return present ? { state: "due", present, go: false, opened: null, pauseOver: null, at: null } : { state: "coming", present: null };
}

/** Keep which present is her first, so it stays the same (after a reload, too). */
export function pickFirstGift(id) {
  const progress = loadProgress();
  if (progress.firstGift?.id) return;
  progress.firstGift = { id, at: new Date().toISOString() };
  saveProgress(progress);
}

function updateFirstGift(changes) {
  const progress = loadProgress();
  if (!progress.firstGift?.id) return;
  progress.firstGift = { ...progress.firstGift, ...changes };
  saveProgress(progress);
}

/** The family gave the sign (or she may open it herself): a reload carries on with the unwrapping. */
export const markFirstGiftGo = () => updateFirstGift({ go: true });
/** She has unwrapped it (and seen what it is). */
export const markFirstGiftOpened = () => updateFirstGift({ opened: loadProgress().firstGift?.opened ?? new Date().toISOString() });
/** The pause is over: on with the games. */
export const markPauseOver = () => updateFirstGift({ pauseOver: loadProgress().firstGift?.pauseOver ?? new Date().toISOString() });

/** Whether she already knows this present is real (her first present, or everything after the reveal). */
export function knownReal(id) {
  const present = findPresent(id);
  if (!present?.real) return false;
  if (revealedYear()) return true;
  const gift = firstGift();
  return Boolean(gift?.opened && gift.present?.id === id);
}

/**
 * The presents in the room before the break (config.firstGift.before): as many
 * as her games before her first present, one of them real (that one becomes her
 * first present). Null when there's no early present: then every present is in
 * the room from the start.
 */
export function beforeBreak() {
  const n = firstGiftAfter();
  if (!n) return null;
  const games = config.presents.filter((p) => p.game);
  const wanted = Array.isArray(config.firstGift?.before) ? config.firstGift.before : [];
  const chosen = wanted.map((id) => games.find((p) => p.id === id)).filter((p, i, all) => p && all.indexOf(p) === i);
  if (chosen.length === n && chosen.some((p) => p.real)) return chosen.map((p) => p.id);
  // otherwise: the first real one, and the first ones that aren't (more real ones if needed)
  const real = games.filter((p) => p.real);
  const others = [...games.filter((p) => !p.real), ...real.slice(1)];
  return [real[0], ...others.slice(0, n - 1)].map((p) => p.id);
}

/**
 * A present that isn't in the room yet: before the break is over, every present
 * but the ones for before it (one she has already found or played stays, e.g.
 * from an evening started with another js/config.js).
 */
function awayTillAfterBreak(id, progress) {
  if (config.sequential) return false;
  const before = beforeBreak();
  if (!before || before.includes(id) || progress.unwrapped[id] || progress.found[id]) return false;
  const gift = firstGift();
  return Boolean(gift && gift.state !== "done");
}

/**
 * Presents that wait until after her first present (shown as "Nog niet"): while
 * it's being handed over and during the pause, every game she hasn't played.
 * (Before the break that never happens: only the presents for before it are in
 * the room, see beforeBreak. Only one she found from an older evening can wait.)
 */
function heldBack(id, progress) {
  if (config.sequential || !firstGiftAfter()) return false;
  const gift = firstGift();
  if (!gift || gift.state === "done") return false;
  if (gift.state !== "coming") return true;
  const before = beforeBreak();
  // (one from outside the presents for before the break, while a present for before it is still to play)
  return !before.includes(id) && before.some((b) => !progress.unwrapped[b]);
}

/** Dev mode: two games played (the second one real), and her first present about to come. */
export function devToFirstGift() {
  const n = firstGiftAfter();
  if (!n) return;
  // the presents for before the break (beforeBreak), the real one last
  const played = beforeBreak().map(findPresent).sort((a, b) => Number(a.real) - Number(b.real));
  const progress = loadProgress();
  const start = Date.now() - 60000;
  progress.unwrapped = {};
  progress.found = {};
  played.forEach((p, i) => {
    progress.unwrapped[p.id] = new Date(start + i * 1000).toISOString();
    progress.found[p.id] = progress.unwrapped[p.id];
  });
  progress.introSeen = true;
  for (const key of ["firstGift", "guess", "unwrapGo", "revealed", "finale", "secretSeen", "letterRead", "bookGiven", "bookOpened"]) delete progress[key];
  saveProgress(progress);
}

/** Dev mode: her first present unwrapped and the pause over (straight on to the end). */
export function devPastFirstGift() {
  const gift = firstGift();
  if (!gift || gift.state === "done") return;
  const id = gift.present?.id ?? config.presents.find((p) => p.game && p.real)?.id;
  if (!id) return;
  const progress = loadProgress();
  const now = new Date().toISOString();
  progress.firstGift = { id, at: now, go: true, opened: now, pauseOver: now, ...(progress.firstGift?.id === id ? progress.firstGift : {}) };
  progress.firstGift.opened ??= now;
  progress.firstGift.pauseOver ??= now;
  saveProgress(progress);
}

/** Dev mode: forget the ending (guess, reveal, celebration, secret, book), keep the games (and her first present). */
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
  "secret-santa-prints-in-frames",
  "secret-santa-village",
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
 *   "away"       not in the room yet: it turns up once the break is over (see beforeBreak)
 *   "later"      waits until after her first real present (see heldBack)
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
  const progress = loadProgress();
  if (awayTillAfterBreak(id, progress)) return "away";
  if (heldBack(id, progress)) return "later";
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
