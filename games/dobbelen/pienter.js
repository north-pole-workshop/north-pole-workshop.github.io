// ==========================================================================
//  Round 2: "Pienter" (after Clever), on the back of the board.
//
//  Her turn: throw the six dice, pick one, use it in its colour's area.
//  Every die lower than the one she picked slides onto the silver tray. She
//  throws what's left and picks again, three times in all. Then Mistletoe takes
//  his turn (he always grabs the highest die), and she may use one die from
//  his silver tray. Two rounds, then the points are added up.
//  Bonus boxes fire straight away, and can set each other off.
// ==========================================================================

import * as P from "./pienter-rules.js";
import { MARK } from "./worp.js";
import { sfx, buzz } from "../../js/audio.js";
import { liveEvent } from "../../js/live.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const NAME = { w: "witte", y: "gele", b: "blauwe", g: "groene", o: "oranje", p: "roze" };
const AREA_WORD = { y: "geel", b: "blauw", g: "groen", o: "oranje", p: "roze" };
const SHORT_RULE = { y: "precies", b: "blauw + wit", g: "minstens", o: "tel op", p: "steeds hoger" };
export const PAW = `<svg class="paw" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="15.5" rx="5.2" ry="4.4"/><ellipse cx="5.6" cy="10" rx="2.1" ry="2.6"/><ellipse cx="9.4" cy="6.2" rx="2.1" ry="2.7"/><ellipse cx="14.6" cy="6.2" rx="2.1" ry="2.7"/><ellipse cx="18.4" cy="10" rx="2.1" ry="2.6"/></svg>`;
const FLAMINGO = `<svg class="flamingo" viewBox="0 0 24 24" aria-hidden="true"><path d="M 15.5 3 C 13.5 3 12.6 4.8 13.4 6.4 C 14.2 8 15.6 9.4 13.6 11.6 C 11.8 11 8.6 11 6.8 13 C 5 15 6.6 17.4 9.6 17.2 C 11 17.1 11.8 16.6 12.4 16 L 12.4 21.5 M 12.4 16 L 10.4 21.5 M 13.6 11.6 C 15.6 9.6 16.6 7.6 15.4 5.2 M 15.5 3 L 18.6 4.2 L 17 5.6"/></svg>`;

function bonusMarkup(b) {
  if (!b) return "";
  if (b.t === "x") return `<span class="bonus bonus--x" data-k="${b.a}" title="Kruis een ${AREA_WORD[b.a]} vakje">✕</span>`;
  if (b.t === "v") return `<span class="bonus bonus--v" data-k="${b.a}" title="Schrijf ${b.v} bij ${AREA_WORD[b.a]}">${b.v}</span>`;
  if (b.t === "plus") return `<span class="bonus bonus--plus" title="Nog een dobbelsteen">+1</span>`;
  if (b.t === "reroll") return `<span class="bonus bonus--reroll" title="Opnieuw gooien">↻</span>`;
  return `<span class="bonus bonus--paw" title="Pootje">${PAW}</span>`;
}

export function pienterMarkup(rounds = P.ROUNDS) {
  const rows = P.AREAS.map((area) => {
    let boxes = "";
    if (area.kind === "match" || area.kind === "sum") {
      boxes = area.groups.map((group, g) => `<span class="p-pair" data-g="${g}">${group.map((b) => {
        const label = area.kind === "match" ? area.boxes[b] : area.boxes[b].length > 3 ? `${area.boxes[b][0]}+` : area.boxes[b].length > 1 ? `${area.boxes[b][0]}-${area.boxes[b][area.boxes[b].length - 1]}` : area.boxes[b][0];
        return `<span class="p-box" data-b="${b}"><em>${label}</em></span>`;
      }).join("")}${bonusMarkup(area.groupBonus[g])}</span>`).join("");
    } else {
      boxes = area.boxes.map((n, b) => {
        const label = area.kind === "min" ? `≥${n}` : area.kind === "add" && n > 1 ? `×${n}` : "";
        return `<span class="p-box" data-b="${b}"><em>${label}</em>${bonusMarkup(area.bonus[b])}</span>`;
      }).join("");
    }
    return `<div class="p-area" data-a="${area.key}" data-k="${area.key}">
      <span class="p-area__tag"><span class="p-area__chip">${area.key === "p" ? FLAMINGO : ""}</span><b>${area.name}</b><small>${SHORT_RULE[area.key]}</small></span>
      <div class="p-area__boxes">${boxes}</div>
      <span class="p-area__score"></span>
    </div>`;
  }).join("");
  return `
    <div class="sheet sheet--pienter">
      <header class="sheet__title"><b>Pienter</b><span id="p-round">${rounds > 1 ? `ronde 1 van ${rounds}` : "één ronde"}</span></header>
      <div class="p-areas">${rows}</div>
      <footer class="p-foot">
        <span class="p-token" id="p-rerolls" title="Herkansingen"><span class="p-token__icon">↻</span><b>0</b></span>
        <span class="p-token" id="p-paws" title="Pootjes: elk is aan het eind zoveel waard als je zwakste kleur"><span class="p-token__icon">${PAW}</span><b>0</b></span>
        <span class="p-foot__note" id="p-note">Lager dan je keuze? Naar de zilveren schaal.</span>
      </footer>
      <p class="sheet__total" id="pienter-total" hidden></p>
    </div>`;
}

export async function playPienter(ctx) {
  const { tray, say, talk, stat, random, face, buttons, waitThrow, dev } = ctx;
  const full = ctx.full !== false;
  const ROUNDS = full ? P.ROUNDS : 1; // one round the first time, two when she plays it again
  const sheet = P.createSheet();
  if (!face.querySelector(".sheet--pienter")) face.innerHTML = pienterMarkup(ROUNDS);
  document.body.dataset.game = "pienter";
  const values = Object.fromEntries(P.DICE.map((d) => [d, 1]));
  const rows = Object.fromEntries(P.AREAS.map((a) => [a.key, face.querySelector(`.p-area[data-a="${a.key}"]`)]));
  const boxEl = (a, b) => rows[a].querySelector(`.p-box[data-b="${b}"]`);
  ctx.state.sheet = sheet;
  ctx.state.dice = values;

  document.getElementById("bak").dataset.cat = "3"; // Mistletoe's spot holds three dice in this round
  tray.build(P.DICE.map((d, n) => ({ id: d, kind: "pip", color: d, label: `De ${NAME[d]} dobbelsteen` })));
  tray.rest();
  document.getElementById("bak").classList.remove("is-swapping");
  ctx.fit?.();

  // ---------- taps ----------
  let tapDie = null;
  tray.onTap = (id) => tapDie?.(id);
  let tapBox = null;
  face.addEventListener("click", (event) => {
    const box = event.target.closest(".p-box");
    if (!box) return;
    tapBox?.(box.closest(".p-area").dataset.a, Number(box.dataset.b));
  });

  function tokens() {
    face.querySelector("#p-rerolls b").textContent = sheet.rerolls;
    face.querySelector("#p-paws b").textContent = sheet.paws;
    face.querySelector("#p-rerolls").classList.toggle("is-on", sheet.rerolls > 0);
    face.querySelector("#p-paws").classList.toggle("is-on", sheet.paws > 0);
    buttons.reroll.textContent = `↻ Opnieuw gooien (${sheet.rerolls})`;
  }

  function labelDice() {
    for (const d of P.DICE) tray.label(d, `De ${NAME[d]} dobbelsteen: ${values[d]}`);
  }

  async function roll(ids, by) {
    for (const d of ids) values[d] = dev.nextPienter?.(d) ?? 1 + Math.floor(random() * 6);
    labelDice();
    await tray.throw(ids, Object.fromEntries(ids.map((d) => [d, values[d]])), { by });
    liveEvent("dice-throw", { by, text: ids.map((d) => `${P.DIE_NAMES[d]} ${values[d]}`).join(", ") });
  }

  /** Show where a value went: a cross, or the number written in. */
  function draw(a, b, v, { bonus = false } = {}) {
    const el = boxEl(a, b);
    if (!el) return;
    if (a === "o" || a === "p") {
      el.insertAdjacentHTML("beforeend", `<span class="p-write">${v}</span>`);
    } else {
      el.insertAdjacentHTML("beforeend", MARK);
    }
    el.classList.add("is-filled");
    if (bonus) el.classList.add("is-bonus-fill");
    sfx("marker", 1);
    // a finished pair lights up its bonus
    const pair = el.closest(".p-pair");
    if (pair && [...pair.querySelectorAll(".p-box")].every((x) => x.classList.contains("is-filled"))) pair.classList.add("is-done");
  }

  function highlight(list) {
    face.querySelectorAll(".p-box.is-target").forEach((el) => el.classList.remove("is-target"));
    for (const { area, box } of list) boxEl(area, box)?.classList.add("is-target");
    face.classList.toggle("is-targeting", list.length > 0);
  }

  /** She taps one of these boxes. */
  function chooseBox(list, prompt) {
    say(prompt);
    highlight(list);
    return new Promise((resolve) => {
      tapBox = (a, b) => {
        const hit = list.find((t) => t.area === a && t.box === b);
        if (!hit) {
          sfx("nope");
          return;
        }
        tapBox = null;
        highlight([]);
        resolve(hit);
      };
    });
  }

  /** She taps one of these dice. */
  function chooseDie(ids, { reroll = null } = {}) {
    tray.choosable(ids);
    if (!reroll) buttons.reroll.hidden = true;
    return new Promise((resolve) => {
      const done = (id) => {
        tapDie = null;
        buttons.reroll.hidden = true;
        tray.rest();
        resolve(id);
      };
      tapDie = (id) => {
        if (!ids.includes(id)) return;
        sfx("click");
        done(id);
      };
      if (reroll) {
        buttons.reroll.hidden = sheet.rerolls < 1;
        buttons.reroll.onclick = async () => {
          if (sheet.rerolls < 1) return;
          sheet.rerolls -= 1;
          tokens();
          tapDie = null;
          buttons.reroll.hidden = true;
          tray.rest();
          liveEvent("dice-reroll", {});
          resolve(await reroll());
        };
      }
    });
  }

  function flashBonus(from) {
    if (!from) return;
    const el = from.group !== undefined
      ? rows[from.area].querySelector(`.p-pair[data-g="${from.group}"] .bonus`)
      : boxEl(from.area, from.box)?.querySelector(".bonus");
    if (!el) return;
    el.classList.remove("is-firing");
    void el.offsetWidth;
    el.classList.add("is-firing");
  }

  /** Use a die: where it fits (her choice if more than one place), then the bonuses. */
  async function useDie(d, pool) {
    const ts = P.targets(sheet, d, values);
    if (!ts.length) {
      say(`De ${values[d]} past nergens meer. Jammer!`, "oops");
      await sleep(900);
      return;
    }
    let t = ts[0];
    if (ts.length > 1) {
      t = await chooseBox(ts, d === "w" ? `Wit telt als elke kleur. Waar zet je de ${values[d]}?` : "Waar wil je hem hebben?");
    } else {
      highlight([t]);
      await sleep(320);
      highlight([]);
    }
    const v = P.valueFor(t.area, d, values);
    const bonuses = P.place(sheet, t.area, t.box, v);
    draw(t.area, t.box, v);
    liveEvent("dice-move", { text: `${P.DIE_NAMES[d]} ${v} bij ${AREA_WORD[t.area]}` });
    await sleep(380);
    await chain(bonuses, pool);
  }

  /** Bonuses, one after another (and whatever they set off in turn). */
  async function chain(first, pool) {
    const queue = [...first];
    let count = 0;
    while (queue.length) {
      const b = queue.shift();
      count += 1;
      flashBonus(b.from);
      sfx("note", Math.min(10, 2 + count * 2));
      buzz(15);
      await sleep(420);
      if (b.t === "reroll") {
        sheet.rerolls += 1;
        tokens();
        say("Bonus: een herkansing! Daarmee mag je straks opnieuw gooien.", "happy");
        await sleep(1100);
      } else if (b.t === "paw") {
        sheet.paws += 1;
        tokens();
        say("Een pootje! Dat telt aan het eind als je zwakste kleur.", "happy");
        await sleep(1300);
      } else if (b.t === "x" || b.t === "v") {
        const boxes = P.bonusTarget(sheet, b);
        if (!boxes) {
          say(`Bonus voor ${AREA_WORD[b.a]}, maar dat is al vol.`);
          await sleep(900);
          continue;
        }
        let box = boxes[0];
        if (b.t === "x" && boxes.length > 1) {
          box = (await chooseBox(boxes.map((x) => ({ area: b.a, box: x })), `Bonus: kruis een ${AREA_WORD[b.a]} vakje naar keuze!`)).box;
        } else {
          say(b.t === "v" ? `Bonus: een ${b.v} bij ${AREA_WORD[b.a]}!` : `Bonus: een kruisje bij ${AREA_WORD[b.a]}!`, "happy");
          highlight([{ area: b.a, box }]);
          await sleep(500);
          highlight([]);
        }
        const v = b.t === "v" ? b.v : b.a === "g" ? P.AREA.g.boxes[sheet.g.length] : 0;
        queue.push(...P.place(sheet, b.a, box, v));
        draw(b.a, box, v, { bonus: true });
        await sleep(420);
      } else if (b.t === "plus") {
        const fits = (list) => list.filter((d) => P.targets(sheet, d, values).length);
        const choices = fits(pool).length ? fits(pool) : fits(P.DICE);
        if (!choices.length) {
          say("Bonus +1, maar er past niks meer...");
          await sleep(900);
          continue;
        }
        say(fits(pool).length ? "Bonus +1: pak nog een dobbelsteen van de zilveren schaal!" : "Bonus +1: pak nog een dobbelsteen, welke je wilt!", "wow");
        const d = await chooseDie(choices);
        await useDieInChain(d, queue);
      }
    }
    if (count >= 2) {
      liveEvent("dice-chain", { n: count });
      say(`Kettingreactie! ${count} bonussen achter elkaar.`, "wow");
      sfx("sparkle");
      await sleep(1200);
    }
  }

  // a +1 die's own bonuses join the running chain
  async function useDieInChain(d, queue) {
    const ts = P.targets(sheet, d, values);
    let t = ts[0];
    if (ts.length > 1) t = await chooseBox(ts, `Waar zet je de ${values[d]}?`);
    const v = P.valueFor(t.area, d, values);
    queue.push(...P.place(sheet, t.area, t.box, v));
    draw(t.area, t.box, v);
    liveEvent("dice-move", { text: `${P.DIE_NAMES[d]} ${v} bij ${AREA_WORD[t.area]} (+1)` });
    await sleep(420);
  }

  // ---------- her turn ----------
  const picks = () => [...tray.dice.values()].filter((die) => die.place.at === "slot").length;

  async function herTurn(round) {
    let available = [...P.DICE];
    const platter = [];
    for (let pick = 0; pick < P.PICKS && available.length; pick++) {
      if (round > 1 || pick > 0) say(pick === 0 ? "Jouw beurt! Gooi alle zes." : `Gooi de ${available.length === 1 ? "laatste" : available.length} ${available.length === 1 ? "dobbelsteen" : "die over zijn"}!`);
      await waitThrow();
      await roll(available, "her");
      ctx.state.available = available;
      ctx.state.platter = platter;

      const pickFrom = async () => {
        const usable = available.filter((d) => P.targets(sheet, d, values).length);
        if (!usable.length) {
          say("Niks past... Kies er een om weg te leggen.", "oops");
          return { d: await chooseDie(available, { reroll: rerollThese }), wasted: true };
        }
        if (pick === 0 && round === 1) say("Kies een dobbelsteen. Wat lager is, gaat naar de schaal.");
        else say(pick === P.PICKS - 1 ? "Laatste keuze van deze beurt!" : "Kies er weer een.");
        return { d: await chooseDie(usable, { reroll: rerollThese }), wasted: false };
      };
      const rerollThese = async () => {
        say("Opnieuw!");
        await roll(available, "her");
        return (await pickFrom()).d;
      };
      const first = await pickFrom();
      const d = first.d;
      const v = values[d];
      tray.moveTo(d, "slot", pick);
      available = available.filter((e) => e !== d);
      const lower = available.filter((e) => values[e] < v);
      lower.forEach((e) => {
        tray.moveTo(e, "platter", platter.length);
        platter.push(e);
      });
      available = available.filter((e) => values[e] >= v);
      if (lower.length) sfx("swish");
      await sleep(lower.length ? 520 : 260);
      if (P.targets(sheet, d, values).length) await useDie(d, platter);
      else {
        say("Weggelegd.");
        await sleep(700);
      }
    }
    if (!available.length && picks() < P.PICKS) {
      say("Geen dobbelstenen meer over: je beurt zit erop.");
      await sleep(1500);
    }
    available.forEach((e) => {
      tray.moveTo(e, "platter", platter.length);
      platter.push(e);
    });
    await sleep(available.length ? 500 : 0);
    return platter;
  }

  // ---------- Mistletoe's turn ----------
  async function catTurn(herPlatter) {
    if (herPlatter.length) {
      const d = herPlatter.reduce((m, e) => (values[e] > values[m] ? e : m), herPlatter[0]);
      tray.moveTo(d, "cat", 0);
      say(`Ik pak de ${values[d]} van jouw schaal.`);
      await sleep(1300);
    }
    say("Mijn beurt! Ik pak gewoon steeds de hoogste.");
    await sleep(700);
    let left = [...P.DICE];
    const platter = [];
    for (let pick = 0; pick < P.PICKS && left.length; pick++) {
      await roll(left, "cat");
      const d = left.reduce((m, e) => (values[e] > values[m] ? e : m), left[0]);
      tray.moveTo(d, "cat", pick);
      left = left.filter((e) => e !== d);
      const lower = left.filter((e) => values[e] < values[d]);
      lower.forEach((e) => {
        tray.moveTo(e, "platter", platter.length);
        platter.push(e);
      });
      left = left.filter((e) => values[e] >= values[d]);
      await sleep(650);
    }
    left.forEach((e) => {
      tray.moveTo(e, "platter", platter.length);
      platter.push(e);
    });
    await sleep(400);
    return platter;
  }

  async function passivePick(platter) {
    const usable = platter.filter((d) => P.targets(sheet, d, values).length);
    ctx.state.platter = platter;
    if (!usable.length) {
      say("Op mijn schaal ligt niks wat bij jou past. Jammer!", "oops");
      await sleep(1600);
      return;
    }
    say(usable.length === 1 ? "Er ligt er één op mijn schaal die past. Pak maar!" : "Kies een dobbelsteen van mijn zilveren schaal!");
    const d = await chooseDie(usable);
    tray.moveTo(d, "slot", 0);
    await sleep(350);
    await useDie(d, platter.filter((e) => e !== d));
  }

  // ==========================================================================
  //  Two rounds
  // ==========================================================================

  tokens();
  // the rules while she can already throw (her first throw cuts it short)
  talk([
    { text: "En nu de achterkant: Pienter!", mood: "happy" },
    "Je kiest steeds één dobbelsteen, drie keer per beurt.",
    "Alles wat lager is, gaat naar de zilveren schaal. Die ben je kwijt!",
    "Wit telt als elke kleur. Bij blauw tel je blauw en wit op.",
    "Jij begint. Gooi alle zes!",
  ]);

  for (let round = 1; round <= ROUNDS; round++) {
    stat(ROUNDS > 1 ? `Potje 2 · ronde ${round}` : "Potje 2 van 2");
    face.querySelector("#p-round").textContent = ROUNDS > 1 ? `ronde ${round} van ${ROUNDS}` : "één ronde";
    liveEvent("dice-round", { n: round, total: ROUNDS });
    const herPlatter = await herTurn(round);
    const catPlatter = await catTurn(herPlatter);
    await passivePick(catPlatter);
  }

  // ---------- adding up ----------
  tray.rest();
  const result = P.score(sheet);
  for (const area of P.AREAS) {
    const el = rows[area.key].querySelector(".p-area__score");
    el.textContent = result.areas[area.key];
    el.classList.add("is-written");
    sfx("marker", 1);
    await sleep(260);
  }
  const total = face.querySelector("#pienter-total");
  total.innerHTML = `${sheet.paws ? `<span>${PAW} ${sheet.paws} × ${result.lowest} = ${result.paws}</span>` : ""}<b>${result.total} punten</b>`;
  total.hidden = false;
  sfx("scribble");
  const stars = full ? (result.total >= 45 ? 3 : result.total >= 30 ? 2 : 1) : (result.total >= 22 ? 3 : result.total >= 14 ? 2 : 1);
  liveEvent("dice-score", { name: "Pienter", total: result.total });
  await talk([{ text: result.total >= 50 ? `${result.total} punten! Dat is echt pienter.` : `${result.total} punten. Goed gespeeld!`, mood: "wow" }]);
  return { points: result.total, stars };
}
