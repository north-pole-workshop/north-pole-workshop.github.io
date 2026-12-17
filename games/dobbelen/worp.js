// ==========================================================================
//  Round 1: "Worp op Worp" (after Keer op Keer), played together with Mistletoe.
//
//  They take turns throwing. The thrower picks a colour die and a number die
//  first; the other one picks from the four dice that are left. She crosses
//  off that many connected boxes of that colour on her board, starting in
//  the middle column E or next to an earlier cross. Mistletoe does the same on
//  his little board. The mission card says when the round is done.
//
//  The dice help a little (worp-rules.js, helpedThrow), so it never drags on.
// ==========================================================================

import * as R from "./worp-rules.js";
import { symbolSvg } from "./dice.js";
import { sfx, buzz } from "../../js/audio.js";
import { liveEvent } from "../../js/live.js";
import { chefName } from "../kitchen/kitchen.js";

const COLOR_WORD = { g: "groen", y: "geel", b: "blauw", p: "roze", o: "oranje" };
const COLOR_ADJ = { g: "groene", y: "gele", b: "blauwe", p: "roze", o: "oranje" };
const DIE_IDS = ["c0", "c1", "c2", "n0", "n1", "n2"];
const indexOf = (id) => DIE_IDS.indexOf(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const MARK = `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><path class="mark__a" d="M 10 9 Q 20 19 31 31"/><path class="mark__b" d="M 31 9 Q 21 20 9 31"/></svg>`;
const STAR = `<svg class="cell__star" viewBox="0 0 24 24" aria-hidden="true"><path d="M 12 2.6 L 14.7 8.6 L 21.2 9.2 L 16.3 13.5 L 17.8 19.9 L 12 16.5 L 6.2 19.9 L 7.7 13.5 L 2.8 9.2 L 9.3 8.6 Z"/></svg>`;
const RING = `<svg class="ring" viewBox="0 0 44 30" aria-hidden="true"><path d="M 30 4 C 40 5 43 13 40 20 C 36 27 14 29 6 22 C -1 15 6 4 22 3.5 C 27 3.4 31 4.5 33 6"/></svg>`;
const TICK = `<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M 4 13 L 10 19 L 21 4"/></svg>`;

const dieWord = (id, v) => (id[0] === "c" ? (v === R.JOKER ? "joker" : COLOR_WORD[R.COLORS[v]]) : v === 6 ? "vraagteken" : String(v));
const throwText = (values) =>
  `${values.slice(0, 3).map((v) => (v === R.JOKER ? "joker" : COLOR_WORD[R.COLORS[v]])).join(", ")} · ${values.slice(3).map((v) => (v === 6 ? "?" : v)).join(", ")}`;

// ==========================================================================
//  Drawing the boards
// ==========================================================================

function boardMarkup(missionList = R.MISSIONS) {
  const pts = R.COLUMN_POINTS.map((p, c) => `<span class="worp__pts${c === R.START ? " is-start" : ""}" data-c="${c}"><b>${p}</b>${RING}</span>`).join("");
  const letters = [...R.LETTERS].map((l, c) => `<span class="worp__letter${c === R.START ? " is-start" : ""}">${l}</span>`).join("");
  let cells = "";
  const board = R.createBoard();
  for (let i = 0; i < R.W * R.H; i++) {
    const k = board.color[i];
    const name = `${R.LETTERS[R.colOf(i)]}${R.rowOf(i) + 1}, ${COLOR_WORD[k]}${board.star[i] ? ", ster" : ""}`;
    cells += `<button type="button" class="cell${R.colOf(i) === R.START ? " is-start" : ""}" data-i="${i}" data-k="${k}" aria-label="${name}">${symbolSvg(k, "cell__sym")}${board.star[i] ? STAR : ""}</button>`;
  }
  const bangs = Array.from({ length: R.JOKERS }, () => `<span class="bang"><b>!</b></span>`).join("");
  const missions = missionList.map((m) => `<li class="mission" data-m="${m.id}"><span class="mission__box">${TICK}</span><span class="mission__text">${m.text}</span><span class="mission__count"></span></li>`).join("");
  return `
    <div class="sheet sheet--worp">
      <header class="sheet__title"><b>Worp op Worp</b><span>samen · missiekaart</span></header>
      <div class="worp__grid" id="worp-grid">${pts}${letters}${cells}</div>
      <footer class="worp__foot">
        <div class="worp__jokers" aria-label="Jokers">${bangs}</div>
        <ol class="missions" aria-label="Missiekaart">${missions}</ol>
      </footer>
      <p class="sheet__total" id="worp-total" hidden></p>
    </div>`;
}

function catBoardMarkup(cat) {
  let cells = "";
  for (let i = 0; i < R.W * R.H; i++) cells += `<span data-k="${cat.color[i]}"${cat.star[i] ? ' class="is-star"' : ""}></span>`;
  return `<span class="cat-board__title">${chefName}</span><div class="cat-board__grid">${cells}</div>`;
}

// ==========================================================================
//  The round
// ==========================================================================

export async function playWorp(ctx) {
  const { tray, say, talk, stat, random, face, catBoardEl, buttons, waitThrow, dev } = ctx;
  const full = ctx.full !== false;
  const MISSIONS = R.missionsFor(full); // two the first time, all three when she plays it again
  const me = R.createBoard();
  const mirror = R.mirrored();
  const cat = R.createBoard(mirror.layout, mirror.stars);
  ctx.state.me = me;
  ctx.state.cat = cat;

  face.innerHTML = boardMarkup(MISSIONS);
  catBoardEl.innerHTML = catBoardMarkup(cat);
  catBoardEl.hidden = false;
  const grid = face.querySelector("#worp-grid");
  const cellEls = [...grid.querySelectorAll(".cell")];
  const catCells = [...catBoardEl.querySelectorAll(".cat-board__grid span")];
  const bangs = [...face.querySelectorAll(".bang")];
  const missionEls = Object.fromEntries([...face.querySelectorAll(".mission")].map((el) => [el.dataset.m, el]));

  tray.build([
    ...[0, 1, 2].map((n) => ({ id: `c${n}`, kind: "color", label: "Kleurendobbelsteen" })),
    ...[0, 1, 2].map((n) => ({ id: `n${n}`, kind: "number", label: "Getallendobbelsteen" })),
  ]);
  tray.rest();
  document.body.dataset.game = "worp";
  ctx.fit?.();

  // ---------- small things on the board ----------

  function markCell(i, state) {
    const el = cellEls[i];
    if (!el.querySelector(".mark")) el.insertAdjacentHTML("beforeend", MARK);
    el.classList.toggle("is-picked", state === "picked");
    el.classList.toggle("is-crossed", state === "crossed");
    if (!state) el.querySelector(".mark")?.remove();
  }

  function showOptions(cells) {
    const set = new Set(cells);
    cellEls.forEach((el, i) => el.classList.toggle("is-option", set.has(i)));
    grid.classList.toggle("is-choosing", cells.length > 0);
  }

  function updateMissions() {
    const stars = R.starsCrossed(me);
    missionEls.stars.querySelector(".mission__count").textContent = stars < 3 ? `${stars}/3` : "";
    const middle = [0, 1, 2, 3, 4, 5, 6].filter((r) => me.crossed[R.index(r, R.START)]).length;
    missionEls.middle.querySelector(".mission__count").textContent = middle < R.H ? `${middle}/${R.H}` : "";
  }

  const done = new Set();
  async function checkMissions() {
    updateMissions();
    for (const m of MISSIONS) {
      if (done.has(m.id) || !R.missionDone(me, m.id)) continue;
      done.add(m.id);
      missionEls[m.id].classList.add("is-done");
      sfx("sparkle");
      buzz([20, 40, 20]);
      liveEvent("dice-mission", { text: m.short, n: done.size, total: MISSIONS.length });
      const left = MISSIONS.length - done.size;
      say(left ? `Missie gehaald: ${m.short.toLowerCase()}! Nog ${left} te gaan.` : "En dat was de laatste missie!", "wow");
      await sleep(900);
    }
  }

  function useJokers(n) {
    for (let k = 0; k < n; k++) {
      const used = R.JOKERS - me.jokers + k; // (called before the board counts them)
      const el = bangs[used];
      if (el) {
        el.insertAdjacentHTML("beforeend", MARK);
        el.classList.add("is-used");
      }
    }
  }

  /** Cross her boxes. Returns true if that finished something worth a cheer. */
  async function crossMine(cells, jokers) {
    useJokers(jokers);
    const missionsBefore = done.size;
    const finished = R.cross(me, cells, jokers);
    cells.forEach((i) => markCell(i, "crossed"));
    sfx("marker", cells.length);
    for (const c of finished.columns) {
      await sleep(260);
      const pts = face.querySelector(`.worp__pts[data-c="${c}"]`);
      pts.classList.add("is-ringed");
      grid.querySelectorAll(`.cell`).forEach((el, i) => R.colOf(i) === c && el.classList.add("is-column-done"));
      sfx("ding");
      liveEvent("dice-column", { col: R.LETTERS[c], points: R.COLUMN_POINTS[c] });
      say(`Kolom ${R.LETTERS[c]} is vol! Dat is ${R.COLUMN_POINTS[c]} ${R.COLUMN_POINTS[c] === 1 ? "punt" : "punten"}.`, "happy");
      await sleep(700);
    }
    await checkMissions();
    return finished.columns.length > 0 || done.size > missionsBefore;
  }

  function crossCat(cells, jokers) {
    R.cross(cat, cells, jokers);
    cells.forEach((i, k) => setTimeout(() => catCells[i]?.classList.add("is-crossed"), 120 + k * 90));
  }

  // ---------- her choice: a colour die, a number die, then the boxes ----------

  let tapDie = null;
  tray.onTap = (id) => tapDie?.(id);
  let tapCell = null;

  // taps and swipes over the boxes
  let dragging = false;
  grid.addEventListener("pointerdown", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell || event.button > 0 || !tapCell) return;
    event.preventDefault();
    dragging = true;
    grid.setPointerCapture?.(event.pointerId);
    tapCell?.(Number(cell.dataset.i), "down");
  });
  grid.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest?.(".cell");
    if (cell && grid.contains(cell)) tapCell?.(Number(cell.dataset.i), "drag");
  });
  const stopDrag = () => (dragging = false);
  grid.addEventListener("pointerup", stopDrag);
  grid.addEventListener("pointercancel", stopDrag);
  // keyboard: Enter or Space on a box
  grid.addEventListener("click", (event) => {
    const cell = event.target.closest(".cell");
    if (cell && event.detail === 0) tapCell?.(Number(cell.dataset.i), "down");
  });

  function chooseMove(values, used, { throwerWasMe }) {
    const dice = R.diceOf(values, used.map(indexOf));
    const all = R.options(me, dice);
    const free = DIE_IDS.filter((id) => !used.includes(id));
    let selC = null;
    let selN = null;
    let picked = [];
    let option = null;

    return new Promise((resolve) => {
      const finish = (move) => {
        tapDie = null;
        tapCell = null;
        buttons.pass.hidden = true;
        buttons.done.hidden = true;
        showOptions([]);
        tray.rest();
        resolve(move);
      };

      if (!all.length) {
        say(throwerWasMe ? "Hmm, met deze worp past er niks. Passen dan!" : "Hier past niks bij, helaas. Passen dan!", "oops");
        tray.choosable([], { dimOthers: true });
        buttons.pass.textContent = "Passen";
        buttons.pass.hidden = false;
        buttons.pass.classList.add("is-nudge");
        buttons.pass.onclick = () => {
          buttons.pass.classList.remove("is-nudge");
          finish(null);
        };
        return;
      }

      // passing while something fits: a second tap to be sure (no popup)
      buttons.pass.hidden = false;
      buttons.pass.classList.remove("is-nudge");
      buttons.pass.textContent = "Passen";
      let sure = 0;
      buttons.pass.onclick = () => {
        if (Date.now() - sure < 3000) {
          buttons.pass.textContent = "Passen";
          finish(null);
          return;
        }
        sure = Date.now();
        buttons.pass.textContent = "Echt passen? Tik nog eens";
        sfx("blip");
        setTimeout(() => {
          if (Date.now() - sure >= 3000 && !buttons.pass.hidden) buttons.pass.textContent = "Passen";
        }, 3050);
      };
      buttons.done.onclick = () => {
        const group = option?.groups.find((g) => g.cells.length === picked.length && g.cells.every((i) => picked.includes(i)));
        if (group) commit(group);
      };

      const refresh = () => {
        // dice: dim what doesn't go with the one she holds
        const combos = new Set(all.map((o) => `${o.colorDie}-${o.numberDie}`));
        const ok = (id) => {
          const i = indexOf(id);
          if (id[0] === "c") return selN ? combos.has(`${i}-${indexOf(selN)}`) : all.some((o) => o.colorDie === i);
          return selC ? combos.has(`${indexOf(selC)}-${i}`) : all.some((o) => o.numberDie === i);
        };
        tray.choosable(free, { dimOthers: true });
        tray.dim(DIE_IDS.filter((id) => !free.includes(id) || (!ok(id) && id !== selC && id !== selN)));
        for (const id of free) tray.pick(id, id === selC || id === selN);

        option = selC && selN ? all.find((o) => o.colorDie === indexOf(selC) && o.numberDie === indexOf(selN)) ?? null : null;
        if (!option) {
          showOptions([]);
          buttons.done.hidden = true;
          return;
        }
        const fits = option.groups.filter((g) => picked.every((i) => g.cells.includes(i)));
        const next = new Set();
        fits.forEach((g) => g.cells.forEach((i) => !picked.includes(i) && next.add(i)));
        showOptions([...next]);
        const anyCount = values[indexOf(selN)] === 6;
        const exact = fits.some((g) => g.cells.length === picked.length);
        buttons.done.hidden = !(anyCount && picked.length && exact);
      };

      const explain = () => {
        if (!selC || !selN) return;
        if (!option) {
          say(`Met ${dieWord(selC, values[indexOf(selC)])} en ${dieWord(selN, values[indexOf(selN)])} kan het nergens. Kies een andere.`, "oops");
          sfx("nope");
          return;
        }
        const cv = values[indexOf(selC)];
        const nv = values[indexOf(selN)];
        const one = nv === 1;
        const what = cv === R.JOKER
          ? (one ? "vakje naar keuze" : "vakjes van één kleur naar keuze")
          : one ? `${COLOR_WORD[R.COLORS[cv]]} vakje` : `${COLOR_ADJ[R.COLORS[cv]]} vakjes`;
        const count = nv === 6 ? "1 tot 5" : nv;
        const cost = option.jokers ? ` Dat kost ${option.jokers === 1 ? "een uitroepteken" : "twee uitroeptekens"}.` : "";
        say(one ? `Kruis 1 ${what} af.${cost}` : `Kruis ${count} ${what} af, aan elkaar vast.${cost}`);
      };

      tapDie = (id) => {
        if (!free.includes(id)) return;
        sfx("click");
        if (id[0] === "c") selC = selC === id ? null : id;
        else selN = selN === id ? null : id;
        picked.forEach((i) => markCell(i, null));
        picked = [];
        refresh();
        explain();
        liveEvent("dice-hold", { text: [selC, selN].filter(Boolean).map((d) => dieWord(d, values[indexOf(d)])).join(" + ") });
      };

      tapCell = (i, how) => {
        if (!option) {
          if (how === "down") {
            say(selC && selN ? "Met deze twee kan het nergens. Kies een andere dobbelsteen." : selC || selN ? "Kies er nog een dobbelsteen bij: een kleur én een getal." : "Kies eerst twee dobbelstenen: een kleur en een getal.");
            sfx("nope");
          }
          return;
        }
        if (picked.includes(i)) {
          if (how !== "down") return;
          // tap a box again to take it back
          picked = picked.filter((j) => j !== i);
          markCell(i, null);
          if (picked.length && !option.groups.some((g) => picked.every((j) => g.cells.includes(j)))) {
            picked.forEach((j) => markCell(j, null));
            picked = [];
          }
          sfx("swish");
          refresh();
          return;
        }
        const fits = option.groups.filter((g) => g.cells.includes(i) && picked.every((j) => g.cells.includes(j)));
        if (!fits.length) {
          if (how === "down") {
            cellEls[i].classList.remove("is-nope");
            void cellEls[i].offsetWidth;
            cellEls[i].classList.add("is-nope");
            sfx("nope");
          }
          return;
        }
        picked.push(i);
        markCell(i, "picked");
        sfx("marker", 1);
        const anyCount = values[indexOf(selN)] === 6;
        const full = fits.find((g) => g.cells.length === picked.length);
        // done when the number is reached (with "?": at 5, or when it can't grow any further)
        const canGrow = fits.some((g) => g.cells.length > picked.length);
        if (full && (!anyCount || !canGrow)) {
          commit(full);
          return;
        }
        refresh();
      };

      const commit = (group) => {
        finish({ colorDie: option.colorDie, numberDie: option.numberDie, cells: group.cells, color: group.color, jokers: option.jokers });
      };

      refresh();
    });
  }

  // ==========================================================================
  //  Throw after throw
  // ==========================================================================

  // the rules while she can already throw (her first throw cuts it short)
  talk([
    { text: "Eerst Worp op Worp. We spelen samen, met een missiekaart.", mood: "happy" },
    "Elke worp kies je een kleur en een getal.",
    "Dan kruis je zoveel vakjes van die kleur af, aan elkaar vast.",
    "Begin in kolom E, in het midden. Daarna sluit je steeds aan.",
    "Jij gooit eerst. Tik op de dobbelbak!",
  ]);
  updateMissions();

  let throws = 0;
  while (!R.allMissionsDone(me, MISSIONS) && throws < 40) {
    const meThrows = throws % 2 === 0;
    stat(`Potje 1 · worp ${throws + 1}`);
    if (throws < 2) ctx.fit?.();
    let values;
    if (meThrows) {
      if (throws > 0) say("Jouw worp!");
      await waitThrow();
      values = dev.nextWorp?.() ?? R.helpedThrow(me, cat, true, throws, random);
      await tray.throw(DIE_IDS, Object.fromEntries(DIE_IDS.map((id, k) => [id, values[k]])), { by: "her", cells: { c0: 0, c1: 1, c2: 2, n0: 3, n1: 4, n2: 5 } });
      liveEvent("dice-throw", { by: "her", text: throwText(values) }); // once they've landed: no spoilers for the family
    } else {
      say("Nu gooi ik!");
      await sleep(650);
      values = dev.nextWorp?.() ?? R.helpedThrow(me, cat, false, throws, random);
      await tray.throw(DIE_IDS, Object.fromEntries(DIE_IDS.map((id, k) => [id, values[k]])), { by: "cat", cells: { c0: 0, c1: 1, c2: 2, n0: 3, n1: 4, n2: 5 } });
      liveEvent("dice-throw", { by: "cat", text: throwText(values) });
    }
    DIE_IDS.forEach((id, k) => tray.label(id, id[0] === "c" ? `Kleurendobbelsteen: ${dieWord(id, values[k])}` : `Getallendobbelsteen: ${dieWord(id, values[k])}`));
    throws += 1;
    ctx.state.values = values;

    let used = [];
    if (!meThrows) {
      // Mistletoe picks first, and leaves her something good
      const k = R.catFirst(cat, me, values);
      if (k) {
        used = [DIE_IDS[k.colorDie], DIE_IDS[k.numberDie]];
        tray.moveTo(used[0], "cat", 0);
        tray.moveTo(used[1], "cat", 1);
        crossCat(k.cells, k.jokers);
        say(`Ik neem ${dieWord(used[0], values[k.colorDie])} en ${dieWord(used[1], values[k.numberDie])}. Kies jij maar uit de rest!`);
        liveEvent("dice-cat", { text: `${dieWord(used[0], values[k.colorDie])} + ${dieWord(used[1], values[k.numberDie])}` });
        await sleep(1100);
      } else {
        used = [];
        say("Ik kan er zelf niks mee. Kies jij maar!");
        await sleep(900);
      }
    }
    ctx.state.used = used;
    if (meThrows && R.options(me, R.diceOf(values, [])).length) say("Kies een kleur en een getal.");

    ctx.state.phase = "choose";
    const move = await chooseMove(values, used, { throwerWasMe: meThrows });
    ctx.state.phase = "busy";
    if (move) {
      liveEvent("dice-move", { text: `${move.cells.length}× ${COLOR_WORD[move.color]} afgekruist${move.jokers ? " (met joker)" : ""}` });
      const cheered = await crossMine(move.cells, move.jokers);
      if (!cheered) say(praise(move, random), "happy");
    } else {
      liveEvent("dice-move", { text: "passen" });
      say("Gepast. Volgende worp!");
    }

    if (meThrows && !R.allMissionsDone(me, MISSIONS)) {
      // Mistletoe picks from what she left
      const left = move ? [DIE_IDS[move.colorDie], DIE_IDS[move.numberDie]] : [];
      const k = R.catAfter(cat, values, left.map(indexOf));
      if (k) {
        tray.moveTo(DIE_IDS[k.colorDie], "cat", 0);
        tray.moveTo(DIE_IDS[k.numberDie], "cat", 1);
        crossCat(k.cells, k.jokers);
      }
      await sleep(700);
    } else {
      await sleep(450);
    }
  }

  // ---------- the end of the round: count it up ----------
  ctx.state.phase = "done";
  tray.rest();
  const points = R.score(me);
  const total = face.querySelector("#worp-total");
  total.innerHTML = `<span>Kolommen ${points.columns}</span><span>Sterren ${points.stars}</span><span>Jokers ${points.jokers}</span><b>${points.total} punten</b>`;
  total.hidden = false;
  sfx("scribble");
  const stars = full ? (throws <= 8 ? 3 : throws <= 12 ? 2 : 1) : (throws <= 6 ? 3 : throws <= 9 ? 2 : 1);
  liveEvent("dice-score", { name: "Worp op Worp", total: points.total, throws });
  await talk([{ text: `Alle missies gehaald, in ${throws} worpen!`, mood: "wow" }]);
  return { throws, points: points.total, stars };
}

function praise(move, random) {
  const lines = move.cells.length >= 4 ? ["Mooi, een hele rij!", "Strak!", "Lekker veel vakjes!"] : move.jokers ? ["Slim, met een joker!", "Joker ingezet!"] : ["Netjes!", "Goed gekozen.", "Mooi zo!", "Die past."];
  return lines[Math.floor(random() * lines.length)];
}
