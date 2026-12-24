// ==========================================================================
//  Warming up the games. Once she has found a present, its game's files are
//  fetched quietly in the background while she looks around the room, one
//  at a time, so tapping the present opens the game straight away, even on
//  a slow connection on Bonaire. It only fills the browser's normal cache;
//  nothing else is stored, and a failed fetch is simply skipped.
// ==========================================================================

const SITE_ROOT = new URL("../", import.meta.url);
const MAX_FILES = 60;  // per game, more than any game here has
const queue = [];
const fetched = new Set(); // every file warmed up this visit
let busy = false;

/** Warm up a game: its page, stylesheets and every module it imports. */
export function warmUp(gameFolder, { delay = 0 } = {}) {
  if (!gameFolder) return;
  const url = new URL(gameFolder, SITE_ROOT).href;
  if (fetched.has(url) || queue.includes(url)) return;
  setTimeout(() => {
    queue.push(url);
    run();
  }, delay);
}

async function run() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const page = queue.shift();
    try {
      await warmGame(page);
    } catch {
      // offline for a moment: the game just loads as usual later
    }
  }
  busy = false;
}

async function get(url) {
  fetched.add(url);
  const response = await fetch(url, { priority: "low" });
  return response.ok ? response.text() : "";
}

async function warmGame(pageUrl) {
  const html = await get(pageUrl);
  const doc = new DOMParser().parseFromString(html, "text/html");
  const files = [
    ...[...doc.querySelectorAll("link[rel~='stylesheet'][href], link[rel='modulepreload'][href]")].map((el) => el.getAttribute("href")),
    ...[...doc.querySelectorAll("script[src]")].map((el) => el.getAttribute("src")),
  ].map((href) => new URL(href, pageUrl).href);
  let count = 0;
  const todo = [...files];
  while (todo.length && count < MAX_FILES) {
    const file = todo.shift();
    if (fetched.has(file) || !file.startsWith(SITE_ROOT.href) || file.includes("/vendor/")) continue;
    count += 1;
    const text = await get(file);
    if (!file.endsWith(".js")) continue;
    // the modules this one imports (import ... from "./x.js", export ... from, import("./y.js"))
    for (const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
      const next = new URL(match[1], file).href;
      if (!fetched.has(next) && !todo.includes(next)) todo.push(next);
    }
  }
}
