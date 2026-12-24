// ==========================================================================
//  Warming up the games. Once she has found a present, its game's files are
//  fetched quietly in the background while she looks around the room, one
//  at a time, so tapping the present opens the game straight away, even on
//  a slow connection on Bonaire. At the end the same goes for her book. It only
//  fills the browser's normal cache; nothing else is stored, and a failed fetch
//  is simply skipped.
// ==========================================================================

const SITE_ROOT = new URL("../", import.meta.url);
const MAX_FILES = 80;  // per game, more than any game here has
const queue = [];
const fetched = new Set(); // every file warmed up this visit
let busy = false;

/** Warm up a game: its page, stylesheets, pictures and every module it imports. Resolves when that's done. */
export async function warmUp(gameFolder, { delay = 0 } = {}) {
  if (!gameFolder) return;
  const url = new URL(gameFolder, SITE_ROOT).href;
  if (fetched.has(url) || queue.some((job) => job.url === url)) return;
  if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
  await new Promise((done) => {
    queue.push({ url, done });
    run();
  });
}

async function run() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const { url, done } = queue.shift();
    try {
      await warmGame(url);
    } catch {
      // offline for a moment: the game just loads as usual later
    }
    done();
  }
  busy = false;
}

async function get(url) {
  fetched.add(url);
  const response = await fetch(url, { priority: "low" });
  return response.ok ? response.text() : "";
}

// what a file asks for in turn: the modules a script imports (import ... from "./x.js",
// export ... from, import("./y.js")), the pictures and fonts of a stylesheet
const ASKS = {
  ".js": /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g,
  ".css": /\burl\(\s*["']?(?!data:|#)([^"')]+)["']?\s*\)/g,
};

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
    const asks = ASKS[/\.\w+$/.exec(file)?.[0]];
    if (!asks) continue;
    for (const match of text.matchAll(asks)) {
      const next = new URL(match[1], file).href;
      if (!fetched.has(next) && !todo.includes(next)) todo.push(next);
    }
  }
}
