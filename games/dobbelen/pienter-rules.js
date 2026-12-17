// ==========================================================================
//  "Pienter": the rules, without any drawing (so they can be tested).
//
//  Six dice: white, yellow, blue, green, orange and pink. On her turn she
//  throws them, picks one and uses it in the area of its colour. Every die
//  lower than the one she picked goes onto the silver tray, out of play for
//  her. She throws what's left, and picks again: three times in all. Then it's
//  Mistletoe's turn, and she may use one die from his silver tray.
//  White counts as any colour. Blue always counts blue + white together.
//  Some boxes hold a bonus that fires right away: chain reactions.
// ==========================================================================

export const DICE = ["w", "y", "b", "g", "o", "p"];
export const DIE_NAMES = { w: "wit", y: "geel", b: "blauw", g: "groen", o: "oranje", p: "roze" };

// bonuses: { t: "x", a: area }  cross a box in that area (yellow/blue: one of her choice, green: the next one)
//          { t: "v", a: area, v }  write v in the next box of that area (orange/pink)
//          { t: "plus" }  pick one more die right away, from the silver tray
//          { t: "reroll" }  a re-roll for later
//          { t: "paw" }  a paw print: at the end worth as much as her weakest area
const x = (a) => ({ t: "x", a });
const write = (a, v) => ({ t: "v", a, v });
const PLUS = { t: "plus" };
const REROLL = { t: "reroll" };
const PAW = { t: "paw" };

export const AREAS = [
  {
    key: "y", name: "Geel", rule: "Kruis het getal van de gele dobbelsteen",
    kind: "match", boxes: [1, 2, 3, 4, 5, 6],
    groups: [[0, 1], [2, 3], [4, 5]], groupBonus: [x("b"), write("o", 5), PAW],
  },
  {
    key: "b", name: "Blauw", rule: "Blauw + wit samen",
    kind: "sum", boxes: [[2, 3, 4], [5], [6], [7], [8], [9, 10, 11, 12]],
    groups: [[0, 1], [2, 3], [4, 5]], groupBonus: [REROLL, x("g"), PAW],
    points: [0, 1, 3, 6, 10, 15, 21],
  },
  {
    key: "g", name: "Groen", rule: "Minstens het getal in het vakje",
    kind: "min", boxes: [1, 2, 3, 4, 3, 5],
    bonus: { 0: REROLL, 1: PLUS, 2: x("y"), 3: write("p", 6), 5: PAW },
    points: [0, 1, 3, 6, 10, 15, 21],
  },
  {
    key: "o", name: "Oranje", rule: "Schrijf het getal op, tel alles op",
    kind: "add", boxes: [1, 1, 2, 1, 1, 3],
    bonus: { 1: x("g"), 2: write("p", 6), 3: REROLL, 4: x("b") },
  },
  {
    key: "p", name: "Roze", rule: "Steeds hoger (na een 6 mag alles)",
    kind: "up", boxes: [1, 1, 1, 1, 1, 1],
    bonus: { 1: x("b"), 2: PLUS, 3: write("o", 6), 5: PAW },
  },
];

export const AREA = Object.fromEntries(AREAS.map((a) => [a.key, a]));
export const ROUNDS = 2;
export const PICKS = 3;

export function createSheet() {
  return {
    y: [false, false, false, false, false, false],
    b: [false, false, false, false, false, false],
    g: [],          // crossed boxes, in order (the values that went in)
    o: [],          // values written in
    p: [],
    groupsDone: { y: [], b: [] },
    rerolls: 0,
    paws: 0,
  };
}

/** The die value an area sees (blue counts blue + white). */
export function valueFor(area, die, dice) {
  if (area === "b") return dice.b + dice.w;
  return dice[die];
}

/**
 * Where can this die go? dice: current values { w, y, b, g, o, p }.
 * Returns [{ area, box }] (box = index in that area).
 */
export function targets(sheet, die, dice) {
  const areas = die === "w" ? ["y", "b", "g", "o", "p"] : [die];
  const out = [];
  for (const a of areas) {
    const box = targetIn(sheet, a, valueFor(a, die, dice));
    if (box !== null) out.push({ area: a, box });
  }
  return out;
}

/** The box a value goes in, in one area (null if it doesn't fit). */
export function targetIn(sheet, a, v) {
  const area = AREA[a];
  if (area.kind === "match") {
    const box = area.boxes.indexOf(v);
    return box >= 0 && !sheet.y[box] ? box : null;
  }
  if (area.kind === "sum") {
    const box = area.boxes.findIndex((sums) => sums.includes(v));
    return box >= 0 && !sheet.b[box] ? box : null;
  }
  const n = sheet[a].length;
  if (n >= area.boxes.length) return null;
  if (area.kind === "min") return v >= area.boxes[n] ? n : null;
  if (area.kind === "up") {
    const prev = sheet.p[n - 1];
    return n === 0 || prev === 6 || v > prev ? n : null;
  }
  return n; // add: anything goes
}

/**
 * Put a value in a box. Returns the bonuses it sets off (to be handled in order).
 * For yellow/blue the box is given; for the others it's always the next one.
 */
export function place(sheet, a, box, v) {
  const area = AREA[a];
  const bonuses = [];
  if (area.kind === "match" || area.kind === "sum") {
    sheet[a][box] = true;
    area.groups.forEach((group, k) => {
      if (!sheet.groupsDone[a].includes(k) && group.every((j) => sheet[a][j])) {
        sheet.groupsDone[a].push(k);
        bonuses.push({ ...area.groupBonus[k], from: { area: a, group: k } });
      }
    });
  } else {
    sheet[a].push(v);
    const at = sheet[a].length - 1;
    if (area.bonus[at]) bonuses.push({ ...area.bonus[at], from: { area: a, box: at } });
  }
  return bonuses;
}

/** Open boxes a "cross one of your choice" bonus can go to. */
export function freeChoices(sheet, a) {
  if (a === "y" || a === "b") return sheet[a].map((done, i) => (done ? -1 : i)).filter((i) => i >= 0);
  const n = sheet[a].length;
  return n < AREA[a].boxes.length ? [n] : [];
}

// ---------- points ----------

export function areaScore(sheet, a) {
  const area = AREA[a];
  if (a === "y") return area.boxes.reduce((sum, n, i) => sum + (sheet.y[i] ? n : 0), 0);
  if (a === "b") return area.points[sheet.b.filter(Boolean).length];
  if (a === "g") return area.points[sheet.g.length];
  if (a === "o") return sheet.o.reduce((sum, v, i) => sum + v * area.boxes[i], 0);
  return sheet.p.reduce((sum, v) => sum + v, 0);
}

export function score(sheet) {
  const areas = Object.fromEntries(AREAS.map((a) => [a.key, areaScore(sheet, a.key)]));
  const lowest = Math.min(...Object.values(areas));
  const paws = sheet.paws * lowest;
  return { areas, lowest, paws, total: Object.values(areas).reduce((s, v) => s + v, 0) + paws };
}

/** Where a bonus that writes a value goes: the next box (or null when the area is full). */
export function bonusTarget(sheet, bonus) {
  if (bonus.t === "x") {
    const free = freeChoices(sheet, bonus.a);
    return free.length ? free : null;
  }
  if (bonus.t === "v") {
    const n = sheet[bonus.a].length;
    return n < AREA[bonus.a].boxes.length ? [n] : null;
  }
  return null;
}

// ---------- choosing well (Mistletoe's hints and the tests) ----------

const BONUS_WORTH = { x: 3, v: 4, plus: 3.5, reroll: 1.5, paw: 3 };

/** Rough worth of putting value v in box `box` of area a (points now plus bonuses). */
export function worth(sheet, a, box, v) {
  const copy = JSON.parse(JSON.stringify(sheet));
  const before = areaScore(copy, a);
  const bonuses = place(copy, a, box, v);
  let w = areaScore(copy, a) - before;
  for (const b of bonuses) w += BONUS_WORTH[b.t] ?? 0;
  // the next boxes stay easy to fill?
  if (a === "p") w -= v >= 6 ? 0 : (v - 1) * 0.35; // a high value blocks the next ones
  if (a === "g") w += 1;
  return w;
}

export function randomDice(random = Math.random) {
  return Object.fromEntries(DICE.map((d) => [d, 1 + Math.floor(random() * 6)]));
}
