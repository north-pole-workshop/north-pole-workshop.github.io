// ==========================================================================
//  What happened, in order: everything the book tells, gathered from what
//  her evening left on her phone. The journal (js/journal.js) has the times
//  and the little things; her progress, prints and the family's photos the
//  rest. Anything missing is simply left out of the book.
// ==========================================================================

import { config } from "../js/config.js";

const get = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};

/** Everything from her phone the book is made of. */
export function readSources() {
  return {
    progress: get("secret-santa-progress-v1") ?? {},
    journal: get("secret-santa-journal") ?? {},
    prints: get("secret-santa-prints") ?? [],
    familyPhotos: get("secret-santa-family-photos") ?? [],
  };
}

export function buildStory({ progress = {}, journal = {}, prints = [], familyPhotos = [] }, cfg = config) {
  const entries = [...(journal.entries ?? [])].sort((a, b) => a.t - b.t);
  const counts = journal.counts ?? {};
  const kept = journal.keep ?? {};
  const first = (k, test = () => true) => entries.find((e) => e.k === k && test(e)) ?? null;
  const all = (k, test = () => true) => entries.filter((e) => e.k === k && test(e));
  const time = (iso) => (iso ? Date.parse(iso) || null : null);
  const presents = cfg.presents ?? [];
  const byId = Object.fromEntries(presents.map((p) => [p.id, p]));

  // ---------- the flight and the door ----------
  const flight = cfg.flight
    ? {
        ...cfg.flight,
        homeZone: cfg.flight.homeTimeZone ?? "Europe/Amsterdam",
        gate: first("flight", (e) => e.step === "gate")?.t ?? null,
        takeoff: first("flight", (e) => e.step === "takeoff")?.t ?? null,
        landed: first("flight", (e) => e.step === "landed")?.t ?? null,
      }
    : null;
  const door = {
    knock: first("door", (e) => e.step === "knock")?.t ?? null,
    inside: first("door", (e) => e.step === "inside")?.t ?? null,
  };

  // ---------- the living room: presents found, cookies caught ----------
  const found = presents
    .map((p) => {
      const entry = first("found", (e) => e.id === p.id);
      return { id: p.id, title: p.title, color: p.color, spot: p.spot, where: entry?.spot ?? null, t: entry?.t ?? time(progress.found?.[p.id]) };
    })
    .filter((f) => f.t)
    .sort((a, b) => a.t - b.t);

  const runawayEntries = all("runaway");
  const runaways = {
    caught: Object.keys(progress.runaways ?? {}).length,
    total: runawayEntries.at(-1)?.of ?? 5,
    first: runawayEntries[0]?.t ?? null,
    done: first("runaways-done")?.t ?? null,
  };
  // the village they built with the cookies she caught (js/village.js)
  const villageEntries = all("village");
  const village = {
    total: villageEntries.at(-1)?.of ?? 5,
    built: first("village-done") ? (villageEntries.at(-1)?.of ?? 5) : (villageEntries.at(-1)?.built ?? 0),
    done: first("village-done")?.t ?? null,
  };

  // ---------- the games, in the order she won them ----------
  // what she made that evening: once the book is given, a game played again later doesn't change it
  const givenAt = time(progress.bookGiven) ?? Infinity;
  const keptBy = (id) => {
    const all = kept[id] ?? [];
    const evening = all.filter((k) => (k.t ?? 0) <= givenAt);
    return evening.length ? evening : all;
  };
  const games = presents
    .filter((p) => progress.unwrapped?.[p.id])
    .map((p) => {
      const wins = all("win", (e) => e.id === p.id);
      const firstWin = wins[0];
      return {
        id: p.id,
        title: p.title,
        wish: p.wish ?? "",
        color: p.color,
        real: Boolean(p.real),
        stars: Math.max(progress.stars?.[p.id] ?? 0, ...wins.map((w) => w.stars ?? 0)),
        firstStars: firstWin?.stars ?? progress.stars?.[p.id] ?? 0,
        t: firstWin?.t ?? time(progress.unwrapped[p.id]),
        plays: Math.max(1, wins.length),
        heading: firstWin?.heading ?? "",
        message: firstWin?.message ?? "",
        keep: keptBy(p.id),
      };
    })
    .sort((a, b) => (a.t ?? 0) - (b.t ?? 0));

  // ---------- the family ----------
  const reactions = Object.entries(counts)
    .filter(([key]) => key.startsWith("react:"))
    .map(([key, n]) => ({ emoji: key.slice(6), n }))
    .sort((a, b) => b.n - a.n);
  const cheers = all("cheer").map((e) => ({ text: e.text, t: e.t }));
  const family = {
    watching: first("watching")?.t ?? null,
    cheers,
    reactions,
    hearts: reactions.reduce((sum, r) => sum + r.n, 0),
    hugs: counts.hug ?? 0,
    photos: (familyPhotos ?? []).filter((p) => p?.src).slice().sort((a, b) => (a.t ?? 0) - (b.t ?? 0)),
  };

  // ---------- her first real present (after two games), and the pause after it ----------
  const saved = progress.firstGift;
  const early = saved?.id && saved.opened ? byId[saved.id] : null;
  const sent = Object.entries(counts)
    .filter(([key]) => key.startsWith("sent:"))
    .map(([key, n]) => ({ emoji: key.slice(5), n }))
    .sort((a, b) => b.n - a.n);
  const pauseOver = first("pause-over");
  const firstGift = early
    ? {
        id: early.id,
        title: early.title,
        wish: early.wish || early.title,
        color: early.color,
        photo: early.realPhoto ?? null,
        message: String(early.realMessage ?? "").trim(),
        t: first("gift1-open")?.t ?? time(saved.opened),
        sign: first("gift1-opening")?.t ?? null,
        gamesBefore: games.filter((g) => (g.t ?? 0) <= (first("gift1-open")?.t ?? time(saved.opened) ?? 0)).length,
        pause: Boolean(first("pause") || saved.pauseOver),
        pauseStart: first("pause")?.t ?? time(saved.opened),
        pauseEnd: pauseOver?.t ?? time(saved.pauseOver),
        pauseBy: pauseOver?.by ?? null,
        sent,
        sentTotal: sent.reduce((sum, s) => sum + s.n, 0),
      }
    : null;

  // ---------- the ending ----------
  const guessIds = Array.isArray(progress.guess) ? progress.guess : first("guess")?.ids ?? null;
  // what was in the big present at the end (her first present came earlier)
  const real = presents.filter((p) => p.real && p.id !== firstGift?.id);
  const giftEntries = all("unwrap-gift");
  const unwrapped = real.map((p) => {
    const entry = giftEntries.find((e) => e.title === p.title);
    return { id: p.id, title: p.title, wish: p.wish || p.title, color: p.color, guessed: (guessIds ?? []).includes(p.id), t: entry?.t ?? null, photo: p.realPhoto ?? null };
  });
  const ending = {
    question: first("question")?.t ?? null,
    guess: guessIds,
    guessWishes: (guessIds ?? []).map((id) => byId[id]?.wish ?? id),
    guessT: first("guess")?.t ?? null,
    sign: first("opening")?.t ?? null,
    revealed: progress.revealed ?? null,
    unveilT: first("unveil")?.t ?? null,
    score: first("unveil")?.score ?? scoreText(guessIds ?? [], real),
    real: unwrapped,
    finale: first("finale")?.t ?? (progress.finale ? -1 : null),
    finaleYear: progress.finale ?? null,
    secretFound: first("secret")?.t ?? (progress.secretSeen ? -1 : null),
    letterRead: first("letter")?.t ?? (progress.letterRead ? -1 : null),
  };

  const hasLetter = Boolean(cfg.secret?.message || cfg.secret?.video);
  const done = Boolean(ending.finale) && (!hasLetter || Boolean(ending.letterRead));

  const times = entries.map((e) => e.t).filter(Boolean);
  const start = flight?.gate ?? flight?.takeoff ?? door.knock ?? door.inside ?? times[0] ?? Date.now();
  const year = progress.finale ?? progress.revealed ?? new Date(start).getFullYear();

  return {
    name: cfg.recipientName ?? "Mare",
    cat: cfg.catName ?? "Mistletoe",
    from: cfg.fromName ?? "je Secret Santa",
    year,
    zones: { home: flight?.homeZone ?? "Europe/Amsterdam", her: cfg.flight?.timeZone ?? null },
    start,
    end: times.at(-1) ?? start,
    flight,
    door,
    found,
    runaways,
    village,
    games,
    presentCount: presents.length,
    prints: (prints ?? []).filter((p) => p?.src),
    family,
    firstGift,
    ending,
    reveal: cfg.reveal ?? {},
    secret: hasLetter ? { heading: cfg.secret.heading ?? "Een geheimpje, alleen voor jou", message: cfg.secret.message ?? "", video: cfg.secret.video ?? null } : null,
    counts,
    dice: all("dice-score"),
    shots: all("photo"),
    totalStars: games.reduce((sum, g) => sum + (g.stars || 0), 0),
    maxStars: games.length * 3,
    done,
  };
}

// The same words as at the reveal (js/question.js)
function scoreText(guess, real) {
  const ids = new Set(real.map((p) => p.id));
  if (!ids.size) return "";
  const right = guess.filter((id) => ids.has(id)).length;
  if (!guess.length) return "Je had geen idee... en nu weet je het!";
  if (right === 0) return "Niet geraden... verrassing!";
  if (right === ids.size) return guess.length === right ? "Helemaal goed gegokt!" : "Goed gegokt, het zat erbij!";
  return `Je had er ${right} van de ${ids.size} goed!`;
}

// ---------- telling the time ----------

const formats = new Map();

/** "20:15", in a time zone (or the phone's own). */
export function clock(t, zone = null) {
  if (!t || t < 0) return "";
  const key = zone ?? "local";
  if (!formats.has(key)) {
    try {
      formats.set(key, new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit", ...(zone ? { timeZone: zone } : {}) }));
    } catch {
      formats.set(key, new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit" }));
    }
  }
  return formats.get(key).format(new Date(t));
}

/** "Kerstavond 2026", or the date it really was. */
export function dayName(t, zone = null) {
  const date = new Date(t || Date.now());
  let parts;
  try {
    parts = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "numeric", year: "numeric", ...(zone ? { timeZone: zone } : {}) }).formatToParts(date);
  } catch {
    parts = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "numeric", year: "numeric" }).formatToParts(date);
  }
  const part = (type) => Number(parts.find((p) => p.type === type)?.value);
  const [day, month, year] = [part("day"), part("month"), part("year")];
  if (month === 12 && day === 24) return `Kerstavond ${year}`;
  if (month === 12 && day === 25) return `Eerste kerstdag ${year}`;
  if (month === 12 && day === 26) return `Tweede kerstdag ${year}`;
  try {
    return new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric", ...(zone ? { timeZone: zone } : {}) }).format(date);
  } catch {
    return date.toLocaleDateString("nl-NL");
  }
}
