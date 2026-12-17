// ==========================================================================
//  The deluxe dice tray, and the dice in it.
//
//  Every die is a little 3D cube (plain HTML, so the family's watch page
//  shows it too). A throw is one class and a few CSS variables per die: the
//  cube tumbles and the die flies in and bounces, all in CSS. Dice can lie
//  in the felt, in her three "choice" slots, on the silver tray (round 2) or
//  on Mistletoe's spot.
//
//    const tray = new Tray(document.getElementById("bak"), { onTap: (id) => ... });
//    tray.build([{ id: "c0", kind: "color" }, { id: "n0", kind: "number" }, ...]);
//    await tray.throw(["c0", "n0"], { c0: 2, n0: 5 }, { by: "her" });
//    tray.moveTo("n0", "slot", 0);
// ==========================================================================

import { sfx } from "../../js/audio.js";

// Which face is shown for a value, and the cube's turn that brings that face to the front.
// Faces: 0 front, 1 back, 2 right, 3 left, 4 top, 5 bottom (opposites add up to 7 for pips)
const FACE_TRANSFORM = ["rotateY(0deg)", "rotateY(180deg)", "rotateY(90deg)", "rotateY(-90deg)", "rotateX(90deg)", "rotateX(-90deg)"];
const SHOW_FACE = [[0, 0], [0, 180], [0, -90], [0, 90], [-90, 0], [90, 0]];
const PIP_FACE = { 1: 0, 6: 1, 2: 2, 5: 3, 3: 4, 4: 5 };
const KOK_COLORS = ["g", "y", "b", "p", "o"];

// the shapes on the colour dice and boxes (for telling the colours apart without colour)
export const SYMBOLS = {
  g: `<path d="M 12 4 L 21 19 L 3 19 Z"/>`,
  y: `<circle cx="12" cy="12" r="8"/>`,
  b: `<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/>`,
  p: `<path d="M 12 20.5 C 4 15 2.5 11 2.5 8.4 C 2.5 5.4 4.8 3.4 7.4 3.4 C 9.4 3.4 11 4.6 12 6.4 C 13 4.6 14.6 3.4 16.6 3.4 C 19.2 3.4 21.5 5.4 21.5 8.4 C 21.5 11 20 15 12 20.5 Z"/>`,
  o: `<path d="M 12 2.5 L 21.5 12 L 12 21.5 L 2.5 12 Z"/>`,
};

export function symbolSvg(key, className = "sym") {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${SYMBOLS[key] ?? ""}</svg>`;
}

const PIPS = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

function pipsMarkup(n) {
  return PIPS[n].map((p) => `<i style="grid-area: p${p}"></i>`).join("");
}

/** The six faces of a die, in face order. */
function facesFor(kind, color) {
  const faces = new Array(6);
  if (kind === "color") {
    // colour die: five colours and a joker
    KOK_COLORS.forEach((k, v) => (faces[v] = `<span class="die__face die__face--color" data-k="${k}">${symbolSvg(k)}</span>`));
    faces[5] = `<span class="die__face die__face--joker"><span class="joker-ring"></span><b>?</b></span>`;
  } else if (kind === "number") {
    // number die: 1-5 and a "?" joker (6), opposite faces like a real die
    for (let v = 1; v <= 6; v++) {
      faces[PIP_FACE[v]] = v === 6
        ? `<span class="die__face die__face--num die__face--q"><b>?</b></span>`
        : `<span class="die__face die__face--num"><b>${v}</b></span>`;
    }
  } else {
    for (let v = 1; v <= 6; v++) faces[PIP_FACE[v]] = `<span class="die__face die__face--pips" data-k="${color}">${pipsMarkup(v)}</span>`;
  }
  return faces;
}

/** Face index for a value. colour dice: 0-4 colour, 5 joker; others 1-6. */
function faceOf(kind, value) {
  return kind === "color" ? value : PIP_FACE[value];
}

export class Tray {
  constructor(root, { onTap } = {}) {
    this.root = root;
    this.layer = root.querySelector(".bak__dice");
    this.felt = root.querySelector(".bak__felt");
    this.platter = root.querySelector(".bak__platter");
    this.cat = root.querySelector(".bak__cat");
    this.slots = [...root.querySelectorAll(".bak__slot")];
    this.dice = new Map();
    this.onTap = onTap;
    this.random = Math.random;
    this.layer.addEventListener("click", (event) => {
      const die = event.target.closest(".die");
      if (!die || die.getAttribute("aria-disabled") === "true") return;
      this.onTap?.(die.dataset.id);
    });
    let resizeTimer = 0;
    addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => this.relayout(), 120);
    });
  }

  /** Make the dice: [{ id, kind: "color" | "number" | "pip", color, label }] */
  build(specs) {
    this.layer.replaceChildren();
    this.dice.clear();
    specs.forEach((spec, n) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `die die--${spec.kind}`;
      if (spec.color) el.dataset.k = spec.color;
      el.dataset.id = spec.id;
      el.setAttribute("aria-label", spec.label ?? "Dobbelsteen");
      const faces = facesFor(spec.kind, spec.color)
        .map((html, f) => html.replace('class="die__face', `style="transform: ${FACE_TRANSFORM[f]} translateZ(calc(var(--die) / 2))" class="die__face`))
        .join("");
      el.innerHTML = `<span class="die__shadow"></span><span class="die__hop"><span class="die__cube">${faces}</span></span>`;
      this.layer.append(el);
      const die = { ...spec, el, value: spec.kind === "color" ? 0 : 1, place: { at: "felt", n }, jitter: { x: 0, y: 0, r: 0 } };
      this.dice.set(spec.id, die);
      this.show(die, die.value, false);
    });
    this.relayout();
  }

  value(id) {
    return this.dice.get(id)?.value;
  }

  /** Point the cube at a value (and tilt it a little, so it looks like a cube). */
  show(die, value, spin) {
    die.value = value;
    const [cx, cy] = SHOW_FACE[faceOf(die.kind, value)];
    const s = die.el.style;
    s.setProperty("--cx", `${cx}deg`);
    s.setProperty("--cy", `${cy}deg`);
    if (spin) {
      const sign = () => (this.random() < 0.5 ? -1 : 1);
      s.setProperty("--sx", `${sign() * (540 + Math.round(this.random() * 3) * 90)}deg`);
      s.setProperty("--sy", `${sign() * (360 + Math.round(this.random() * 3) * 90)}deg`);
      s.setProperty("--sz", `${sign() * Math.round(90 + this.random() * 180)}deg`);
    }
  }

  // ---------- where things are ----------

  /** Middle of a box, relative to the tray. */
  centre(el) {
    const a = this.root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height };
  }

  /** Position for a place: { at: "felt", n } | { at: "slot", n } | { at: "platter", n } | { at: "cat", n } */
  spot(place, jitter = { x: 0, y: 0 }) {
    const size = parseFloat(getComputedStyle(this.root).getPropertyValue("--die")) || 44;
    if (place.at === "slot") return this.centre(this.slots[place.n] ?? this.slots[0]);
    if (place.at === "felt") {
      const f = this.centre(this.felt);
      const cols = 3;
      const col = place.n % cols;
      const row = Math.floor(place.n / cols) % 2;
      const cw = f.w / cols;
      const rh = f.h / 2;
      return { x: f.x - f.w / 2 + cw * (col + 0.5) + jitter.x * Math.max(0, cw - size) * 0.45, y: f.y - f.h / 2 + rh * (row + 0.5) + jitter.y * Math.max(0, rh - size) * 0.45 };
    }
    const box = this.centre(place.at === "platter" ? this.platter : this.cat);
    // smaller dice side by side: the silver tray holds six (two rows of three), Mistletoe's spot a row
    const k = place.n % 6;
    const step = size * 0.74;
    if (place.at === "platter") {
      const col = k % 3;
      const row = Math.floor(k / 3);
      return { x: box.x + (col - 1) * step, y: box.y + (row - 0.5) * step * 1.02 + size * 0.04 };
    }
    const many = this.root.dataset.cat === "3";
    return { x: box.x + (many ? (k % 3) - 1 : (k % 2) - 0.5) * step * (many ? 1 : 1.12), y: box.y - size * 0.08 };
  }

  /** Dice on the silver tray and Mistletoe's spot are drawn a bit smaller. */
  scaleFor(place) {
    return place.at === "platter" || place.at === "cat" ? 0.7 : 1;
  }

  /** Put a die somewhere (it slides there). */
  moveTo(id, at, n = 0) {
    const die = this.dice.get(id);
    if (!die) return;
    die.place = { at, n };
    if (at !== "felt") die.jitter = { x: 0, y: 0, r: (this.random() - 0.5) * (at === "slot" ? 14 : 10) };
    this.position(die);
    die.el.dataset.at = at;
  }

  position(die) {
    const p = this.spot(die.place, die.jitter);
    die.el.style.setProperty("--x", `${p.x.toFixed(1)}px`);
    die.el.style.setProperty("--y", `${p.y.toFixed(1)}px`);
    die.el.style.setProperty("--rz", `${die.jitter.r.toFixed(1)}deg`);
    die.el.style.setProperty("--s", this.scaleFor(die.place));
  }

  relayout() {
    this.root.classList.add("is-snapping");
    for (const die of this.dice.values()) this.position(die);
    void this.root.offsetWidth;
    requestAnimationFrame(() => this.root.classList.remove("is-snapping"));
  }

  // ---------- throwing ----------

  /**
   * Throw some dice: they fly into the felt (from her hand at the bottom, or
   * from Mistletoe's side), tumble and land on `values` ({ id: value }).
   * `cells`: where in the felt each lands (felt slot numbers), by id.
   */
  throw(ids, values, { by = "her", cells = null } = {}) {
    const felt = this.centre(this.felt);
    const from = by === "her" ? { x: felt.x + felt.w * 0.55, y: felt.y + felt.h * 0.9 } : { x: felt.x - felt.w * 0.6, y: felt.y - felt.h * 0.8 };
    const free = cells ? null : this.shuffle([0, 1, 2, 3, 4, 5]);
    ids.forEach((id, k) => {
      const die = this.dice.get(id);
      if (!die) return;
      die.el.classList.remove("is-thrown", "is-picked", "is-dim", "is-option");
      die.place = { at: "felt", n: cells ? cells[id] : free[k] };
      die.el.dataset.at = "felt";
      die.jitter = { x: this.random() * 2 - 1, y: this.random() * 2 - 1, r: (this.random() - 0.5) * 34 };
      this.show(die, values[id], true);
      const to = this.spot(die.place, die.jitter);
      const s = die.el.style;
      s.setProperty("--x", `${to.x.toFixed(1)}px`);
      s.setProperty("--y", `${to.y.toFixed(1)}px`);
      s.setProperty("--rz", `${die.jitter.r.toFixed(1)}deg`);
      s.setProperty("--s", 1);
      s.setProperty("--fx", `${(from.x - to.x + (this.random() - 0.5) * 30).toFixed(1)}px`);
      s.setProperty("--fy", `${(from.y - to.y + (this.random() - 0.5) * 20).toFixed(1)}px`);
      s.setProperty("--dur", `${Math.round(780 + this.random() * 260)}ms`);
      s.setProperty("--delay", `${k * 45}ms`);
    });
    void this.layer.offsetWidth;
    for (const id of ids) this.dice.get(id)?.el.classList.add("is-thrown");
    sfx("dice", ids.length);
    return new Promise((resolve) =>
      setTimeout(() => {
        for (const id of ids) this.dice.get(id)?.el.classList.remove("is-thrown");
        resolve();
      }, 1150 + ids.length * 45),
    );
  }

  shuffle(items) {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- looks ----------

  /** Lift a die she picked (or put it down). */
  pick(id, on = true) {
    this.dice.get(id)?.el.classList.toggle("is-picked", on);
  }

  /** Only these dice can be tapped (and they glow a little); the rest are dimmed. */
  choosable(ids, { dimOthers = true } = {}) {
    for (const [id, die] of this.dice) {
      const yes = ids.includes(id);
      die.el.setAttribute("aria-disabled", yes ? "false" : "true");
      die.el.classList.toggle("is-option", yes);
      die.el.classList.toggle("is-dim", dimOthers && !yes);
    }
  }

  /** Nothing can be tapped; nothing is dimmed. */
  rest() {
    for (const die of this.dice.values()) {
      die.el.setAttribute("aria-disabled", "true");
      die.el.classList.remove("is-option", "is-dim", "is-picked");
    }
  }

  /** Dim some dice (e.g. those that can't go with the one she picked). */
  dim(ids) {
    for (const [id, die] of this.dice) die.el.classList.toggle("is-dim", ids.includes(id));
  }

  label(id, text) {
    this.dice.get(id)?.el.setAttribute("aria-label", text);
  }
}
