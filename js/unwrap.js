// ==========================================================================
//  Unwrapping the big present, by hand.
//
//  Mare can't unwrap her real presents at home this Christmas, so she does
//  it here, with her own finger, while the family watches on the laptop.
//  After the family's sign (js/question.js, and for her first present
//  js/first-gift.js), step by step:
//
//    ribbon   pull the bow off: drag it away (or tap it twice). The ribbon
//             and the "?" tag come off with it.
//    paper    tear the paper off: every piece her finger swipes across rips
//             off and tumbles away (a tap rips one piece). The last scraps
//             come off by themselves.
//    lid      lift the lid: drag it up and light shines out of the gap
//             (or tap it). Then it flies off.
//    gifts    inside: one small present for every present marked
//             real: true in js/config.js, each in the paper it had in the
//             room. A swipe or tap tears it open and its name appears, with
//             "goed gegokt!" if she guessed it (and its realPhoto, if set).
//
//  Then question.js shows them all together ("Dit krijg je écht!"). Her
//  first present has nothing inside: once the lid is off, first-gift.js
//  shows what it is.
//  Keyboard: Enter or Space on the present does the next bit.
//  Everything happens in the page itself, so the watch page shows it all.
// ==========================================================================

import { sfx, buzz } from "./audio.js";
import { liveEvent } from "./live.js";
import { burst } from "./confetti.js";
import { photoFor, loads } from "./photos.js";
import { WRAPS } from "./room.js";
import { giftNameOf } from "./wishes.js";

const NS = "http://www.w3.org/2000/svg";
const BOW_OFF = 62;       // pull the bow this far (in the drawing's units) and it comes off
const LID_OFF = 66;       // lift the lid this far and it flies off
const HINT_AFTER = 3200;  // a ghost finger shows what to do if nothing happens for this long

const LABELS = {
  ribbon: "Trek de strik eraf",
  paper: "Scheur het papier eraf",
  lid: "Til het deksel eraf",
  gifts: "Pak het cadeau uit",
};

export function setupUnwrap({ dialog, present, setStage, isGuessed, onDone }) {
  const svg = present.querySelector("svg");
  const bow = svg.querySelector(".u-bow");
  const lid = svg.querySelector(".u-lid");
  const rays = present.querySelector(".mystery__rays"); // a drawing of its own, behind the present
  const inside = svg.querySelector(".mystery__inside");
  const torn = svg.querySelector(".u-torn");
  const inner = svg.querySelector(".u-inner");
  const $ = (id) => document.getElementById(id);
  const touch = matchMedia("(pointer: coarse)").matches;

  let stage = null;     // which bit she's on (null: not unwrapping)
  let busy = false;     // something is coming off right now: hands off for a moment
  let drag = null;      // her finger on the present
  let tugs = 0;
  let gifts = [];       // { present, el }
  let giftIndex = -1;
  let giftOpen = false;
  let nextTimer = null;
  let hintTimer = null;
  let scrapsTimer = null;
  let done = onDone;    // what comes after (each start() may bring its own)

  // tips that fit her device
  $("unwrap-tip-ribbon").textContent = touch
    ? "Pak de strik vast en trek hem van het cadeau."
    : "Sleep de strik van het cadeau, of klik erop.";
  $("unwrap-tip-paper").textContent = touch
    ? "Veeg met je vinger over het papier."
    : "Sleep over het papier, of klik op de stukken.";
  $("unwrap-tip-lid").textContent = touch
    ? "Schuif het deksel omhoog. Er schijnt al licht door de kier..."
    : "Sleep het deksel omhoog, of klik erop. Er schijnt al licht door de kier...";

  wrapPaper();

  // ---------- the paper: pieces with torn edges that fit together ----------

  function wrapPaper() {
    torn.replaceChildren();
    fillWithPaper(svg.querySelector(".u-paper--body"), { x: -120, y: -100, w: 240, h: 160, cols: 4, rows: 2, fill: "url(#paper-big)" });
    fillWithPaper(svg.querySelector(".u-paper--lid"), { x: -134, y: -132, w: 268, h: 44, cols: 3, rows: 1, fill: "url(#paper-big-lid)" });
  }

  function fillWithPaper(group, spec) {
    group.replaceChildren(...tornGrid(spec).map(({ d, cx, cy }) => {
      const piece = document.createElementNS(NS, "path");
      piece.setAttribute("d", d);
      piece.setAttribute("fill", spec.fill);
      // a hair bigger than its shape, so the box doesn't shine through between the pieces
      piece.setAttribute("stroke", spec.fill);
      piece.setAttribute("stroke-width", "1.4");
      piece.setAttribute("class", "u-piece");
      piece.dataset.cx = cx.toFixed(0);
      piece.dataset.cy = cy.toFixed(0);
      return piece;
    }));
  }

  const paperLeft = () => [...svg.querySelectorAll(".u-paper .u-piece")];

  /** Rip one piece off, flung the way her finger went. */
  function tear(piece, dirX, dirY) {
    if (stage !== "paper" || !piece?.closest(".u-paper")) return;
    const length = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / length;
    const uy = dirY / length;
    const fling = 110 + Math.random() * 80;
    piece.style.setProperty("--dx", `${(ux * fling).toFixed(0)}px`);
    piece.style.setProperty("--dy", `${(uy * fling * 0.6 - 24).toFixed(0)}px`);
    piece.style.setProperty("--rot", `${((ux >= 0 ? 1 : -1) * (40 + Math.random() * 120)).toFixed(0)}deg`);
    torn.append(piece); // out of the paper's outline, so it can tumble away freely
    piece.classList.add("is-torn");
    setTimeout(() => piece.remove(), 1300);
    sfx("tear");
    buzz(12);
    afterTear();
  }

  /** Rip a piece off away from the middle of the present (a tap, a key, the last scraps). */
  function tearOutward(piece) {
    tear(piece, Number(piece.dataset.cx) + (Math.random() - 0.5) * 30, Number(piece.dataset.cy) + 40 + (Math.random() - 0.5) * 30);
  }

  function afterTear() {
    const left = paperLeft();
    clearTimeout(scrapsTimer);
    if (!left.length) {
      busy = true;
      liveEvent("unwrap-step", { step: "paper" });
      setTimeout(() => {
        sfx("paper");
        toStage("lid");
      }, 700);
      return;
    }
    // the last scraps come off by themselves (nobody hunts for a corner of paper)
    if (left.length <= 2) scrapsTimer = setTimeout(() => paperLeft().forEach(tearOutward), 1500);
  }

  // ---------- the bow ----------

  function moveBow(dx, dy) {
    const distance = Math.hypot(dx, dy);
    const give = Math.min(1, 110 / Math.max(distance, 1)) * 0.85; // it gives, but not endlessly
    bow.style.transform = `translate(${(dx * give).toFixed(1)}px, ${(dy * give).toFixed(1)}px) rotate(${(dx * 0.12).toFixed(1)}deg)`;
    if (distance >= BOW_OFF) bowOff(dx, dy);
  }

  function tug() {
    tugs += 1;
    bow.classList.remove("is-tugged");
    void bow.getBoundingClientRect();
    bow.classList.add("is-tugged");
    sfx("tug");
    buzz(10);
    if (tugs >= 2) setTimeout(() => bowOff(0, -1), 260);
  }

  function bowOff(dx, dy) {
    if (stage !== "ribbon" || busy) return;
    busy = true;
    drag = null;
    const length = Math.hypot(dx, dy) || 1;
    bow.style.setProperty("--bx", `${((dx / length) * 230).toFixed(0)}px`);
    bow.style.setProperty("--by", `${Math.min(-140, (dy / length) * 230).toFixed(0)}px`);
    bow.style.setProperty("--br", `${dx >= 0 ? 55 : -55}deg`);
    bow.classList.remove("is-held", "is-tugged", "is-back");
    dialog.classList.add("u-ribbon-off");
    sfx("pop");
    sfx("whoosh");
    buzz([20, 30, 20]);
    liveEvent("unwrap-step", { step: "ribbon" });
    setTimeout(() => toStage("paper"), 750);
  }

  // ---------- the lid ----------

  function moveLid(dx, dy) {
    const up = Math.max(0, -dy);
    const sideways = dx * 0.25;
    lid.style.transform = `translate(${sideways.toFixed(1)}px, ${(-up).toFixed(1)}px) rotate(${(sideways * 0.15).toFixed(1)}deg)`;
    const open = Math.min(1, up / LID_OFF);
    rays.style.opacity = (open * 0.75).toFixed(2);
    inside.style.opacity = open.toFixed(2);
    if (up >= LID_OFF) lidOff();
  }

  function lidOff() {
    if (stage !== "lid" || busy) return;
    busy = true;
    drag = null;
    lid.classList.remove("is-held", "is-back");
    rays.style.opacity = "";
    inside.style.opacity = "";
    dialog.classList.add("u-lid-off");
    sfx("whoosh");
    sfx("wonder");
    sfx("sparkle", 0.25);
    buzz([30, 50, 60]);
    const box = present.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height * 0.45, 110, dialog);
    liveEvent("unwrap-step", { step: "lid" });
    setTimeout(() => {
      if (gifts.length) toStage("gifts");
      else finish();
    }, 1000);
  }

  // ---------- her real presents, one by one ----------

  function buildGifts(list) {
    inner.replaceChildren();
    gifts = list.map((item, index) => {
      const holder = drawGift(item, index);
      inner.append(holder);
      return { present: item, el: holder.firstChild };
    });
  }

  function nextGift() {
    clearTimeout(nextTimer);
    const previous = gifts[giftIndex];
    if (previous) previous.el.classList.add("is-done");
    giftIndex += 1;
    giftOpen = false;
    if (giftIndex >= gifts.length) {
      setTimeout(finish, previous ? 350 : 0);
      return;
    }
    const n = gifts.length;
    $("unwrap-kicker").textContent = n > 1 ? `Cadeau ${giftIndex + 1} van ${n}` : "Er zit een cadeautje in!";
    $("unwrap-heading").textContent = giftIndex === 0 ? "Pak het uit!" : "Pak ook deze uit!";
    pop($("unwrap-heading"));
    $("unwrap-badge").hidden = true;
    $("unwrap-sub").textContent = touch ? "Scheur het papier open." : "Klik erop om het open te scheuren.";
    $("unwrap-photo").hidden = true;
    dialog.classList.remove("is-photo");
    setTimeout(() => {
      gifts[giftIndex]?.el.classList.add("is-up");
      sfx("whoosh");
      sfx("sparkle", 0.2);
    }, previous ? 300 : 0);
    busy = false;
    restartHint();
  }

  function openGift() {
    const gift = gifts[giftIndex];
    if (!gift || giftOpen || !gift.el.classList.contains("is-up")) return;
    giftOpen = true;
    dialog.classList.remove("is-hinting");
    clearTimeout(hintTimer);
    gift.el.classList.add("is-open");
    sfx("rip");
    setTimeout(() => sfx("fanfare"), 240);
    buzz([20, 40, 70]);
    const box = gift.el.getBoundingClientRect();
    setTimeout(() => burst(box.left + box.width / 2, box.top + box.height / 2, 150, dialog), 200);

    const item = gift.present;
    const name = capitalise(giftNameOf(item)); // what she really gets (js/config.js: giftName)
    const guessed = isGuessed(item.id);
    $("unwrap-heading").textContent = `${name}!`;
    pop($("unwrap-heading"));
    $("unwrap-badge").hidden = !guessed;
    // its line from js/config.js (realMessage), and whether there's more
    const note = String(item.realMessage ?? "").trim();
    $("unwrap-sub").textContent = [note, giftIndex < gifts.length - 1 ? "En er zit nog meer in..." : ""].filter(Boolean).join(" ");
    const photo = item.realPhoto ? photoFor({ src: item.realPhoto }) : null;
    const img = $("unwrap-photo");
    if (photo) {
      loads(photo.src).then((ok) => {
        if (!ok || gifts[giftIndex] !== gift) return;
        img.src = photo.src;
        img.alt = name;
        img.hidden = false;
        dialog.classList.add("is-photo"); // the big present makes room for it (css/room.css)
      });
    }
    liveEvent("unwrap-gift", { title: item.title, wish: giftNameOf(item), guessed, n: giftIndex + 1, of: gifts.length });
    // time to take it in, then the next one (a tap goes on straight away)
    nextTimer = setTimeout(nextGift, Math.min(note ? 9000 : 6500, 3200 + (name.length + note.length) * 45 + (photo ? 1800 : 0)));
  }

  function finish() {
    stage = null;
    clearTimers();
    done();
  }

  // ---------- her finger ----------

  function toUser(x, y) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const point = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  }

  function pieceAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el?.classList?.contains("u-piece") && el.closest(".u-paper") ? el : null;
  }

  present.addEventListener("pointerdown", (event) => {
    if (!stage || busy || !event.isPrimary) return;
    event.preventDefault();
    try {
      present.setPointerCapture(event.pointerId);
    } catch {
      // fine without
    }
    dialog.classList.remove("is-hinting");
    clearTimeout(hintTimer);
    const start = toUser(event.clientX, event.clientY);
    drag = { id: event.pointerId, start, x: event.clientX, y: event.clientY, moved: 0 };
    if (stage === "ribbon") {
      bow.classList.remove("is-back", "is-tugged");
      bow.classList.add("is-held");
    } else if (stage === "lid") {
      lid.classList.remove("is-back");
      lid.classList.add("is-held");
    }
  });

  present.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id || busy) return;
    const step = Math.hypot(event.clientX - drag.x, event.clientY - drag.y);
    const fromX = drag.x;
    const fromY = drag.y;
    drag.moved += step;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const here = toUser(event.clientX, event.clientY);
    const dx = here.x - drag.start.x;
    const dy = here.y - drag.start.y;
    if (stage === "ribbon") moveBow(dx, dy);
    else if (stage === "lid") moveLid(dx, dy);
    else if (stage === "paper" && drag.moved > 6) {
      // every piece along the way (a quick swipe skips past points)
      const samples = Math.max(1, Math.ceil(step / 10));
      for (let i = 1; i <= samples; i++) {
        const x = fromX + ((event.clientX - fromX) * i) / samples;
        const y = fromY + ((event.clientY - fromY) * i) / samples;
        const piece = pieceAt(x, y);
        if (piece) tear(piece, event.clientX - fromX, event.clientY - fromY);
      }
    } else if (stage === "gifts" && !giftOpen && drag.moved > 22) {
      openGift();
    }
  });

  function release(event, cancelled = false) {
    if (!drag || event.pointerId !== drag.id) return;
    const tap = !cancelled && drag.moved < 8;
    drag = null;
    if (busy || !stage) return;
    if (stage === "ribbon") {
      bow.classList.remove("is-held");
      if (tap) tug();
      else {
        bow.classList.add("is-back");
        bow.style.transform = "";
      }
    } else if (stage === "lid") {
      lid.classList.remove("is-held");
      if (tap) lidOff();
      else {
        lid.classList.add("is-back");
        lid.style.transform = "";
        rays.style.opacity = "";
        inside.style.opacity = "";
      }
    } else if (stage === "paper" && tap) {
      const piece = pieceAt(event.clientX, event.clientY) ?? nearestPiece(toUser(event.clientX, event.clientY));
      if (piece) tearOutward(piece);
    } else if (stage === "gifts" && tap) {
      if (giftOpen) nextGift();
      else openGift();
    }
    restartHint();
  }

  present.addEventListener("pointerup", (event) => release(event));
  present.addEventListener("pointercancel", (event) => release(event, true));

  function nearestPiece(point) {
    let best = null;
    let bestDistance = Infinity;
    for (const piece of paperLeft()) {
      const distance = Math.hypot(Number(piece.dataset.cx) - point.x, Number(piece.dataset.cy) - point.y);
      if (distance < bestDistance) {
        best = piece;
        bestDistance = distance;
      }
    }
    return best;
  }

  // The keyboard (Enter or Space on the present): the next bit. A pointer's
  // click is left alone (the pointer events above already did the work).
  present.addEventListener("click", (event) => {
    if (!stage || busy || event.detail !== 0) return;
    if (stage === "ribbon") bowOff(0, -1);
    else if (stage === "paper") {
      const piece = paperLeft()[0];
      if (piece) tearOutward(piece);
    } else if (stage === "lid") lidOff();
    else if (stage === "gifts") {
      if (giftOpen) nextGift();
      else openGift();
    }
  });

  // ---------- the ghost finger ----------

  function restartHint() {
    clearTimeout(hintTimer);
    dialog.classList.remove("is-hinting");
    if (!stage || (stage === "gifts" && giftOpen)) return;
    hintTimer = setTimeout(() => {
      if (stage && !drag && !(stage === "gifts" && giftOpen)) dialog.classList.add("is-hinting");
    }, HINT_AFTER);
  }

  // ---------- going from one bit to the next ----------

  function toStage(next) {
    stage = next;
    busy = false;
    drag = null;
    tugs = 0;
    setStage(next);
    present.setAttribute("aria-label", LABELS[next] ?? "Het grote cadeau");
    restartHint();
    if (next === "gifts") nextGift();
  }

  function clearTimers() {
    clearTimeout(nextTimer);
    clearTimeout(hintTimer);
    clearTimeout(scrapsTimer);
    dialog.classList.remove("is-hinting");
  }

  /** Back to a wrapped present (before unwrapping it, again after a reload). */
  function reset() {
    clearTimers();
    stage = null;
    busy = false;
    drag = null;
    giftIndex = -1;
    giftOpen = false;
    dialog.classList.remove("u-ribbon-off", "u-paper-off", "u-lid-off", "is-instant");
    for (const el of [bow, lid, rays, inside]) {
      el.removeAttribute("style");
      el.classList.remove("is-held", "is-back", "is-tugged");
    }
    inner.replaceChildren();
    wrapPaper();
  }

  return {
    /** Start unwrapping: real is the list of presents inside (marked real: true); onDone: what comes after. */
    start(real, { onDone: then = onDone } = {}) {
      reset();
      done = then;
      buildGifts(real);
      toStage("ribbon");
      sfx("bells", 0.15);
      buzz([30, 60, 30]);
    },
    /** Already unwrapped (to see the reveal again): no paper, no lid, just the light. */
    showOpened() {
      clearTimers();
      stage = null;
      inner.replaceChildren();
      dialog.classList.add("is-instant", "u-ribbon-off", "u-paper-off", "u-lid-off");
    },
    reset,
    isActive: () => Boolean(stage),
  };
}

// ==========================================================================
//  Drawing helpers
// ==========================================================================

/**
 * Cut a rectangle into cols x rows pieces of paper with torn edges. Neighbours
 * share their edge exactly, so together they cover it without gaps.
 */
function tornGrid({ x, y, w, h, cols, rows }) {
  const cellW = w / cols;
  const cellH = h / rows;
  const corners = [];
  for (let r = 0; r <= rows; r++) {
    corners[r] = [];
    for (let c = 0; c <= cols; c++) {
      let px = x + c * cellW;
      let py = y + r * cellH;
      if (c > 0 && c < cols) px += (Math.random() - 0.5) * cellW * 0.4;
      if (r > 0 && r < rows) py += (Math.random() - 0.5) * cellH * 0.4;
      corners[r][c] = [px, py];
    }
  }
  const torn = (a, b, outline) => {
    if (outline) return [a, b];
    const points = [a];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    const nx = -dy / length;
    const ny = dx / length;
    const teeth = Math.max(3, Math.round(length / 11));
    for (let i = 1; i < teeth; i++) {
      const t = i / teeth;
      const off = (i % 2 ? 1 : -1) * (2 + Math.random() * 4);
      points.push([a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]);
    }
    points.push(b);
    return points;
  };
  const across = []; // across[r][c]: from corner (r, c) to (r, c + 1)
  const down = [];   // down[r][c]: from corner (r, c) to (r + 1, c)
  for (let r = 0; r <= rows; r++) {
    across[r] = [];
    for (let c = 0; c < cols; c++) across[r][c] = torn(corners[r][c], corners[r][c + 1], r === 0 || r === rows);
  }
  for (let r = 0; r < rows; r++) {
    down[r] = [];
    for (let c = 0; c <= cols; c++) down[r][c] = torn(corners[r][c], corners[r + 1][c], c === 0 || c === cols);
  }
  const pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const points = [
        ...across[r][c],
        ...down[r][c + 1].slice(1),
        ...[...across[r + 1][c]].reverse().slice(1),
        ...[...down[r][c]].reverse().slice(1, -1),
      ];
      const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
      const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
      pieces.push({ d: `M${points.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L")} Z`, cx, cy });
    }
  }
  return pieces;
}

/** One of her real presents: a small box in the paper it had in the room, ready to tear open. */
function drawGift(item, index) {
  const [paper, ribbon] = WRAPS[item.color] ?? WRAPS.cranberry;
  const el = (tag, attrs = {}, children = []) => {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  };
  // the seam down the middle, where it tears
  const seam = [[0, -40]];
  for (let i = 1; i < 8; i++) seam.push([(i % 2 ? 1 : -1) * (3 + Math.random() * 3), -40 + i * (78 / 8)]);
  seam.push([0, 38]);
  const seamDown = seam.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L");
  const seamUp = [...seam].reverse().map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L");
  const leftOutline = `M${seamDown} L-44 38 L-44 -24 L-50 -24 L-50 -40 Z`;
  const rightOutline = `M${seamUp} L50 -40 L50 -24 L44 -24 L44 38 Z`;
  const half = (side, d) => el("g", { class: `u-gift__half u-gift__half--${side}` }, [
    el("path", { d, fill: paper }),
    el("path", { d, fill: "url(#gift-dots)" }),
    el("path", { d: side === "left" ? "M-44 -24 H0 V-20 H-44 Z" : "M0 -24 H44 V-20 H0 Z", fill: "#000", opacity: "0.18" }),
  ]);
  const shine = el("g", { class: "u-gift__shine" }, [
    el("path", {
      d: "M0 0 L-12 -66 L12 -66 Z M0 0 L46 -48 L56 -34 Z M0 0 L-46 -48 L-56 -34 Z M0 0 L66 6 L62 22 Z M0 0 L-66 6 L-62 22 Z M0 0 L30 58 L14 64 Z M0 0 L-30 58 L-14 64 Z",
      fill: "#ffe7a3",
      opacity: "0.55",
    }),
  ]);
  const card = el("g", {}, [
    el("rect", { x: "-38", y: "-30", width: "76", height: "60", rx: "12", fill: "#fff8ea", stroke: "#e2a73a", "stroke-width": "4" }),
    el("path", { d: "M0 -19 L6 -6 L20 -5 L9 4 L13 18 L0 10 L-13 18 L-9 4 L-20 -5 L-6 -6 Z", fill: "#e2a73a" }),
  ]);
  const inside = el("g", { class: "u-gift__inside" }, [shine, card]);
  const wrapped = el("g", { class: "u-gift__wrapped" }, [
    el("ellipse", { cx: "0", cy: "44", rx: "46", ry: "6", fill: "#000", opacity: "0.25" }),
    half("left", leftOutline),
    half("right", rightOutline),
    el("g", { class: "u-gift__bow" }, [
      el("rect", { x: "-7", y: "-40", width: "14", height: "78", fill: ribbon }),
      el("ellipse", { cx: "-15", cy: "-47", rx: "15", ry: "8", fill: "none", stroke: ribbon, "stroke-width": "6", transform: "rotate(-22 -15 -47)" }),
      el("ellipse", { cx: "15", cy: "-47", rx: "15", ry: "8", fill: "none", stroke: ribbon, "stroke-width": "6", transform: "rotate(22 15 -47)" }),
      el("rect", { x: "-7", y: "-53", width: "14", height: "12", rx: "4", fill: ribbon }),
    ]),
  ]);
  const gift = el("g", { class: "u-gift", "data-i": String(index) }, [inside, wrapped]);
  return el("g", { transform: "translate(0 -176) scale(1.25)" }, [gift]);
}

/** Play a text's entrance again (new words in the same place). */
function pop(el) {
  el.classList.remove("is-new");
  void el.offsetWidth;
  el.classList.add("is-new");
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
