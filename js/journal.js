// ==========================================================================
//  The journal: what happened during her evening, in order, so Mistletoe can
//  turn it into her Christmas book at the end (boek/). It stays on her phone,
//  like her progress (localStorage "secret-santa-journal").
//
//    remember("win", { id, stars })  a moment, with the time it happened
//    count("cat")                    a tally (how often she woke Mistletoe up)
//    keep("bakken", { ... })         a keepsake from a game (her own cookie)
//
//  Most moments come in by themselves: every event the family's watch page
//  hears about (js/live.js) is noted here too, so the book gets written
//  whether or not anyone is watching.
// ==========================================================================

const KEY = "secret-santa-journal";
const MAX_ENTRIES = 600;
const MAX_KEEPSAKES = 3; // per game (she may make a second jar)

// The live events worth a line in the book, and what to keep of each.
// (null: not this one; the rest of the events are left out.)
const MOMENTS = {
  flight: (d) => (["gate", "takeoff", "landed"].includes(d.step) ? { step: d.step } : null),
  door: (d) => (["knock", "inside"].includes(d.step) ? { step: d.step } : null),
  found: (d) => ({ id: d.id, spot: d.spot }),
  runaway: (d) => ({ n: d.count, of: d.total }),
  "runaways-done": () => ({}),
  village: (d) => ({ built: d.built, of: d.total, name: d.name ?? "" }),
  "village-done": () => ({}),
  win: (d) => ({ id: d.id, stars: d.stars ?? 0, heading: d.heading ?? "", message: d.message ?? "" }),
  "dice-score": (d) => ({ name: d.name, total: d.total, throws: d.throws ?? null }),
  photo: (d) => ({ title: d.title, stars: d.stars ?? 0 }),
  "gift1-opening": () => ({}),
  "gift1-open": (d) => ({ id: d.id, wish: d.wish ?? "" }),
  pause: (d) => (d.resumed ? null : {}),
  "pause-over": (d) => ({ by: d.by ?? "family", minutes: d.minutes ?? null }),
  question: () => ({}),
  guess: (d) => ({ ids: d.ids ?? [] }),
  opening: () => ({}),
  "unwrap-gift": (d) => ({ title: d.title, wish: d.wish, guessed: Boolean(d.guessed) }),
  unveil: (d) => ({ score: d.score ?? "" }),
  finale: () => ({}),
  secret: () => ({}),
  letter: () => ({}),
  "family-photo": () => ({}),
};

// Events that only count (how often): the cat, the snow globe, the lamp...
const TALLIES = {
  cat: "cat",
  globe: "globe",
  album: "album",
  lamp: "lamp",
  sleigh: "sleigh",
  hug: "hug",
  list: "list",
  "certificate-saved": "certificate-saved",
  "bake-cookie": (d) => `bake:${d.result}`,
  "her-react": (d) => `sent:${d.e}`, // what she sent home during the pause
};

let cache = null;

function load() {
  if (cache) return cache;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.entries)) {
      cache = { entries: saved.entries, counts: saved.counts ?? {}, keep: saved.keep ?? {}, once: saved.once ?? {} };
      return cache;
    }
  } catch {
    // blocked or broken: start a fresh one
  }
  cache = { entries: [], counts: {}, keep: {}, once: {} };
  return cache;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // storage full or blocked: the book is written from what's there
  }
}

// another tab (or the book page) may have written in the meantime
addEventListener("storage", (event) => {
  if (event.key === KEY) cache = null;
});

/** A moment, with the time it happened. once: a name, to note it only the first time. */
export function remember(kind, data = {}, { once = null } = {}) {
  const journal = load();
  if (once) {
    if (journal.once[once]) return;
    journal.once[once] = Date.now();
  }
  journal.entries.push({ k: kind, t: Date.now(), ...data });
  if (journal.entries.length > MAX_ENTRIES) journal.entries.splice(0, journal.entries.length - MAX_ENTRIES);
  save();
}

/** One more of something (how often she woke Mistletoe, how many hearts the family sent). */
export function count(name, by = 1) {
  const journal = load();
  journal.counts[name] = (journal.counts[name] ?? 0) + by;
  save();
}

/** Something she made in a game, for her book (the newest few per game). */
export function keep(id, keepsake) {
  if (!keepsake) return;
  const journal = load();
  const list = journal.keep[id] ?? [];
  list.push({ t: Date.now(), ...keepsake });
  journal.keep[id] = list.slice(-MAX_KEEPSAKES);
  save();
}

/** Everything so far: { entries, counts, keep }. */
export function readJournal() {
  cache = null; // always fresh from storage
  const { entries, counts, keep: kept } = load();
  return { entries: [...entries], counts: { ...counts }, keep: { ...kept } };
}

/** From js/live.js: every event the watch page hears about passes by here. */
export function noteLiveEvent(tag, payload = {}) {
  try {
    const pick = MOMENTS[tag];
    if (pick) {
      const data = pick(payload ?? {});
      if (data) remember(tag, data);
    }
    const tally = TALLIES[tag];
    if (tally) count(typeof tally === "function" ? tally(payload ?? {}) : tally);
  } catch {
    // never in the way of the evening itself
  }
}

/** ?reset and "Opnieuw beginnen": a blank journal. */
export function resetJournal() {
  cache = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}

/** Dev mode "Finale": forget the ending, so it can be played again (and written again). */
export function forgetEnding() {
  const journal = load();
  const ending = new Set(["question", "guess", "opening", "unwrap-gift", "unveil", "finale", "secret", "letter", "book"]);
  journal.entries = journal.entries.filter((entry) => !ending.has(entry.k));
  for (const name of Object.keys(journal.once)) if (name.startsWith("book")) delete journal.once[name];
  save();
}

export const JOURNAL_KEY = KEY;
