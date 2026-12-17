// ==========================================================================
//  "Worp op Worp": the rules, without any drawing (so they can be tested).
//
//  A board of 9 columns (A-I) and 7 rows of coloured boxes. Each throw has
//  three colour dice and three number dice. A player takes one of each and
//  crosses off exactly that many boxes of that colour, all connected (side
//  by side, not diagonally), touching the middle column E or a box crossed
//  earlier. A joker face (? on a die) stands for any colour or any number
//  from 1 to 5, and costs one of the board's exclamation marks.
// ==========================================================================

export const W = 9;
export const H = 7;
export const START = 4; // column E
export const LETTERS = "ABCDEFGHI";

// colour keys on the board, and their names
export const COLORS = ["g", "y", "b", "p", "o"];
export const COLOR_NAMES = { g: "groen", y: "geel", b: "blauw", p: "roze", o: "oranje" };

// the board (original layout), row by row from the top
export const LAYOUT = [
  "booybboyg",
  "bopybbgyy",
  "ggppyygpo",
  "ggbbyyypp",
  "yybooobbo",
  "gpppggboo",
  "gpppggboo",
];

// one star per column: [row, column]
export const STARS = [[2, 0], [4, 1], [0, 2], [5, 3], [2, 4], [6, 5], [1, 6], [3, 7], [5, 8]];

/** The same board the other way round (Mistletoe's: each player has a different one). */
export function mirrored(layout = LAYOUT, stars = STARS) {
  return {
    layout: layout.map((row) => [...row].reverse().join("")),
    stars: stars.map(([r, c]) => [r, W - 1 - c]),
  };
}

// points for a full column, A to I: the further from the middle, the more
export const COLUMN_POINTS = [5, 3, 3, 2, 1, 2, 3, 3, 5];
export const JOKERS = 4; // exclamation marks on the board
export const JOKER = 5;  // a die face: any colour (colour die) or "?" (number die, stored as 6)

/** A fresh board. */
export function createBoard(layout = LAYOUT, stars = STARS) {
  const color = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) color.push(layout[r][c]);
  const star = new Array(W * H).fill(false);
  for (const [r, c] of stars) star[r * W + c] = true;
  return { color, star, crossed: new Array(W * H).fill(false), jokers: JOKERS, columnsDone: [] };
}

export const index = (r, c) => r * W + c;
export const rowOf = (i) => Math.floor(i / W);
export const colOf = (i) => i % W;

export function neighbours(i) {
  const r = rowOf(i);
  const c = colOf(i);
  const out = [];
  if (r > 0) out.push(i - W);
  if (r < H - 1) out.push(i + W);
  if (c > 0) out.push(i - 1);
  if (c < W - 1) out.push(i + 1);
  return out;
}

/** May a group start here: in column E, or next to a crossed box? */
function touches(board, cells) {
  return cells.some((i) => colOf(i) === START || neighbours(i).some((n) => board.crossed[n]));
}

function connected(cells) {
  const set = new Set(cells);
  const seen = new Set([cells[0]]);
  const queue = [cells[0]];
  while (queue.length) {
    const i = queue.pop();
    for (const n of neighbours(i)) {
      if (set.has(n) && !seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return seen.size === cells.length;
}

/** The open boxes of one colour, in connected patches. */
function patches(board, color) {
  const seen = new Set();
  const out = [];
  for (let i = 0; i < W * H; i++) {
    if (seen.has(i) || board.crossed[i] || board.color[i] !== color) continue;
    const patch = [];
    const queue = [i];
    seen.add(i);
    while (queue.length) {
      const j = queue.pop();
      patch.push(j);
      for (const n of neighbours(j)) {
        if (!seen.has(n) && !board.crossed[n] && board.color[n] === color) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    out.push(patch);
  }
  return out;
}

/** Every allowed group of exactly n boxes of this colour (arrays of box indexes). */
export function placements(board, color, n) {
  const out = [];
  for (const patch of patches(board, color)) {
    if (patch.length < n) continue;
    // all n-subsets of the patch that hang together (patches are small)
    const pick = [];
    const walk = (from) => {
      if (pick.length === n) {
        if (connected(pick) && touches(board, pick)) out.push([...pick]);
        return;
      }
      for (let k = from; k <= patch.length - (n - pick.length); k++) {
        pick.push(patch[k]);
        walk(k + 1);
        pick.pop();
      }
    };
    walk(0);
  }
  return out;
}

/**
 * Every way to use one colour die and one number die from `dice`:
 *   dice = { colors: [{ i, v }], numbers: [{ i, v }] }   (v: 0-4 colour index or JOKER; 1-5 or 6 for "?")
 * Returns [{ colorDie, numberDie, jokers, groups: [{ color, cells }] }] (only usable pairs).
 */
export function options(board, dice) {
  const out = [];
  for (const cd of dice.colors) {
    for (const nd of dice.numbers) {
      const jokers = (cd.v === JOKER ? 1 : 0) + (nd.v === 6 ? 1 : 0);
      if (jokers > board.jokers) continue;
      const colors = cd.v === JOKER ? COLORS : [COLORS[cd.v]];
      const counts = nd.v === 6 ? [1, 2, 3, 4, 5] : [nd.v];
      const groups = [];
      for (const color of colors) for (const n of counts) for (const cells of placements(board, color, n)) groups.push({ color, cells });
      if (groups.length) out.push({ colorDie: cd.i, numberDie: nd.i, jokers, groups });
    }
  }
  return out;
}

/** Cross off a group. Returns what it finished: { columns: [c...], colors: [k...] }. */
export function cross(board, cells, jokers = 0) {
  for (const i of cells) board.crossed[i] = true;
  board.jokers -= jokers;
  const columns = [];
  for (const c of new Set(cells.map(colOf))) {
    let full = true;
    for (let r = 0; r < H; r++) if (!board.crossed[index(r, c)]) full = false;
    if (full && !board.columnsDone.includes(c)) {
      board.columnsDone.push(c);
      columns.push(c);
    }
  }
  const colors = [];
  for (const k of new Set(cells.map((i) => board.color[i]))) {
    if (board.color.every((col, i) => col !== k || board.crossed[i])) colors.push(k);
  }
  return { columns, colors };
}

export function columnFull(board, c) {
  for (let r = 0; r < H; r++) if (!board.crossed[index(r, c)]) return false;
  return true;
}

export function starsCrossed(board) {
  return board.star.filter((s, i) => s && board.crossed[i]).length;
}

// ---------- the mission card ----------

export const MISSIONS = [
  { id: "middle", text: "Maak kolom E vol", short: "Kolom E vol" },
  { id: "stars", text: "Kruis 3 sterren af", short: "3 sterren" },
  { id: "column", text: "Maak nog een kolom vol", short: "Nog een kolom" },
];

export function missionDone(board, id) {
  if (id === "middle") return columnFull(board, START);
  if (id === "stars") return starsCrossed(board) >= 3;
  if (id === "column") return board.columnsDone.some((c) => c !== START);
  return false;
}

export function allMissionsDone(board, missions = MISSIONS) {
  return missions.every((m) => missionDone(board, m.id));
}

/** The mission card: all three, or the first two in the short version she plays the first time. */
export function missionsFor(full = true) {
  return full ? MISSIONS : MISSIONS.slice(0, 2);
}

/** Points at the end: full columns, crossed stars (2 each) and unused exclamation marks. */
export function score(board) {
  const columns = board.columnsDone.reduce((sum, c) => sum + COLUMN_POINTS[c], 0);
  const stars = starsCrossed(board) * 2;
  return { columns, stars, jokers: board.jokers, total: columns + stars + board.jokers };
}

// ---------- choosing well (for Mistletoe, and for the dice's helping hand) ----------

/** How good is crossing these boxes now? (towards the missions, and towards full columns) */
export function value(board, cells, jokers = 0) {
  let v = cells.length * 1.2 - jokers * 2.2;
  const set = new Set(cells);
  const starsNow = starsCrossed(board);
  for (const i of cells) {
    if (colOf(i) === START && !columnFull(board, START)) v += 2.5;
    if (board.star[i]) v += starsNow < 3 ? 3.5 : 1.2;
  }
  for (const c of new Set(cells.map(colOf))) {
    let open = 0;
    let filled = 0;
    for (let r = 0; r < H; r++) {
      const i = index(r, c);
      if (board.crossed[i] || set.has(i)) filled += 1;
      else open += 1;
    }
    if (open === 0) v += c === START ? 6 : board.columnsDone.some((d) => d !== START) ? 3 : 8;
    else v += (filled / H) ** 2 * 3;
  }
  // a little reach: boxes that open up new neighbours
  let reach = 0;
  for (const i of cells) for (const n of neighbours(i)) if (!board.crossed[n] && !set.has(n)) reach += 0.08;
  return v + reach;
}

/** The best single move in a set of dice, or null. */
export function bestMove(board, dice) {
  let best = null;
  for (const option of options(board, dice)) {
    for (const group of option.groups) {
      const v = value(board, group.cells, option.jokers);
      if (!best || v > best.value) best = { ...option, color: group.color, cells: group.cells, value: v };
    }
  }
  return best;
}

/** Split a throw (6 dice: 3 colour, 3 number) into the shape options() wants. */
export function diceOf(throwValues, used = []) {
  const colors = [];
  const numbers = [];
  throwValues.forEach((v, i) => {
    if (used.includes(i)) return;
    if (i < 3) colors.push({ i, v });
    else numbers.push({ i, v });
  });
  return { colors, numbers };
}

/** A random throw: three colour dice (0-4, 5 = joker) and three number dice (1-5, 6 = "?"). */
export function randomThrow(random = Math.random) {
  const out = [];
  for (let k = 0; k < 3; k++) out.push(Math.floor(random() * 6));
  for (let k = 0; k < 3; k++) out.push(1 + Math.floor(random() * 6));
  return out;
}

// ---------- Mistletoe, and the dice's helping hand ----------

/**
 * Mistletoe throws and picks first. They play together, so he takes a pair
 * that's good for him and still leaves her something good.
 */
export function catFirst(kBoard, mBoard, values) {
  let best = null;
  for (const option of options(kBoard, diceOf(values))) {
    const left = diceOf(values, [option.colorDie, option.numberDie]);
    const hers = bestMove(mBoard, left);
    for (const group of option.groups) {
      const v = value(kBoard, group.cells, option.jokers) + (hers ? hers.value : -4) * 1.6;
      if (!best || v > best.score) best = { ...option, color: group.color, cells: group.cells, score: v };
    }
  }
  return best;
}

/** Mistletoe picks from what she left him. */
export function catAfter(kBoard, values, used) {
  return bestMove(kBoard, diceOf(values, used));
}

/** How good a throw is for her (as the thrower she picks first; otherwise after Mistletoe). */
export function herChances(me, cat, values, meThrows) {
  if (meThrows) return bestMove(me, diceOf(values))?.value ?? -5;
  const k = catFirst(cat, me, values);
  const used = k ? [k.colorDie, k.numberDie] : [0, 3];
  return bestMove(me, diceOf(values, used))?.value ?? -5;
}

/** The dice help a little more the longer it takes: the best of this many throws. */
export function helpFor(throwsSoFar) {
  return throwsSoFar < 2 ? 1 : throwsSoFar < 5 ? 2 : throwsSoFar < 8 ? 3 : throwsSoFar < 11 ? 5 : 10;
}

/** A throw, quietly helped (see helpFor). */
export function helpedThrow(me, cat, meThrows, throwsSoFar, random = Math.random) {
  let values = randomThrow(random);
  const tries = helpFor(throwsSoFar);
  if (tries === 1) return values;
  let bestV = herChances(me, cat, values, meThrows);
  for (let k = 1; k < tries; k++) {
    const other = randomThrow(random);
    const v = herChances(me, cat, other, meThrows);
    if (v > bestV) {
      bestV = v;
      values = other;
    }
  }
  return values;
}
