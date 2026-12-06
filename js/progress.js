// ==========================================================================
//  Saves which presents are unwrapped, in the browser's localStorage.
//  Progress stays on her phone between visits; nothing is sent anywhere.
// ==========================================================================

import { config } from "./config.js";

const STORAGE_KEY = "secret-santa-progress-v1";
const DEV_KEY = "secret-santa-dev";

function emptyProgress() {
  return { unwrapped: {} };
}

export function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.unwrapped === "object") return saved;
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
    saveProgress(progress);
  }
}

export function resetProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing to clear
  }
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
