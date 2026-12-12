// ==========================================================================
//  The pocket printer, and the pile of prints in the corner.
//
//  It sits in a dock at the bottom of the screen: on its little table while
//  she pairs it, out of sight while she takes photos, and it pops up when
//  it prints. A print slides out of the slot on top, line by line, and she
//  pulls it out (or it hops out by itself after a while) onto her pile.
//
//    const printer = setupPrinter({ say })
//    printer.show() / printer.hide()
//    printer.led("blue")                      // "off", "red", "green", "blue", "gold" or "blink"
//    await printer.print({ src, caption })    // resolves when the print is on the pile
// ==========================================================================

import { sfx, buzz } from "../../js/audio.js";

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function setupPrinter({ say }) {
  const dock = $("printer-dock");
  const el = $("printer");
  const path = $("paper-path");
  const pile = setupPile();
  let pulledOnce = false;

  function show() {
    dock.classList.add("is-up");
    return sleep(reducedMotion ? 0 : 480);
  }

  function hide() {
    dock.classList.remove("is-up");
  }

  function led(color = "off") {
    el.dataset.led = color;
  }

  /** Print a photo. Resolves once it's on her pile. */
  async function print({ src, caption = "" }) {
    const wasUp = dock.classList.contains("is-up");
    document.body.classList.add("is-printing");
    if (!wasUp) await show();

    // first the picture goes over Bluetooth...
    led("blink");
    sfx("blip");
    await sleep(reducedMotion ? 300 : 900);

    // ...then out it comes
    const paper = makePrint(src, caption);
    path.replaceChildren(paper);
    await paper.querySelector("img").decode?.().catch(() => {});
    const seconds = reducedMotion ? 1 : 3.4;
    paper.style.setProperty("--print-time", `${seconds}s`);
    paper.classList.add("is-printing");
    sfx("printer", seconds);
    buzz([10, 40, 10, 40, 10]);
    await sleep(seconds * 1000 + 100);
    led("blue");
    paper.classList.remove("is-printing");
    paper.classList.add("is-ready");

    // she pulls it out (a drag up, or a tap); otherwise it hops out after a while
    const first = !pulledOnce;
    if (first) say?.("Trek je foto uit de printer!", "happy");
    paper.classList.add("is-nudging");
    await pulled(paper, first ? 7000 : 4500);
    pulledOnce = true;

    sfx("paper");
    await flyToPile(paper, { src, caption });
    document.body.classList.remove("is-printing");
    if (!wasUp) hide();
  }

  function pulled(paper, wait) {
    return new Promise((resolve) => {
      let start = null;
      const done = () => {
        clearTimeout(timer);
        paper.removeEventListener("pointerdown", down);
        resolve();
      };
      const timer = setTimeout(done, wait);
      const down = (event) => {
        start = { id: event.pointerId, y: event.clientY };
        paper.setPointerCapture?.(event.pointerId);
        paper.classList.remove("is-nudging");
      };
      paper.addEventListener("pointerdown", down);
      paper.addEventListener("pointermove", (event) => {
        if (!start || event.pointerId !== start.id) return;
        const dy = Math.min(0, event.clientY - start.y);
        paper.style.transform = `translateY(calc(3% + ${dy}px))`;
        if (dy < -36) done();
      });
      paper.addEventListener("pointerup", (event) => {
        if (start && event.pointerId === start.id) done(); // a tap counts too
      });
    });
  }

  async function flyToPile(paper, item) {
    const from = paper.getBoundingClientRect();
    const fly = document.createElement("div");
    fly.className = "print-fly";
    Object.assign(fly.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    paper.style.transform = "";
    paper.classList.remove("is-ready", "is-nudging");
    fly.append(paper);
    document.body.append(fly);
    pile.show();
    const to = pile.el.getBoundingClientRect();
    const scale = to.width / from.width;
    await nextFrame();
    fly.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale}) rotate(-8deg)`;
    await sleep(reducedMotion ? 0 : 660);
    fly.remove();
    pile.add(item);
  }

  // Tapping the printer (only when asked to, see pair.js)
  const tapHandlers = new Set();
  el.addEventListener("click", () => tapHandlers.forEach((fn) => fn()));

  return {
    el,
    pile,
    show,
    hide,
    led,
    print,
    onTap: (fn) => tapHandlers.add(fn),
    tappable: (on) => el.classList.toggle("is-tappable", on),
    flip: (on) => el.classList.toggle("is-flipped", on),
    isFlipped: () => el.classList.contains("is-flipped"),
    setName: (name) => {
      el.querySelector(".printer__code").textContent = name;
    },
  };
}

/** A print: her photo with a white border and a caption in handwriting. */
export function makePrint(src, caption = "") {
  const paper = document.createElement("figure");
  paper.className = "print";
  const img = document.createElement("img");
  img.alt = caption || "Een foto";
  img.draggable = false;
  img.src = src;
  const text = document.createElement("figcaption");
  text.className = "print__caption";
  text.textContent = caption;
  paper.append(img, text);
  return paper;
}

// ---------- The pile in the corner ----------

function setupPile() {
  const el = $("pile");
  const items = [];

  function card(item, k) {
    const el = document.createElement("div");
    el.className = "pile__item";
    el.style.setProperty("--r", `${[-8, 5, -3][k % 3]}deg`);
    const img = document.createElement("img");
    img.alt = "";
    img.src = item.src;
    el.append(img);
    return el;
  }

  // Only the top three are drawn. New prints are added to what's there rather than redrawing
  // the pile, so the family's watch page isn't sent every photo again.
  function render(fresh) {
    if (fresh) {
      el.replaceChildren(...items.slice(-3).map((item, k, top) => card(item, items.length - top.length + k)));
    } else {
      el.querySelector(".pile__count")?.remove();
      el.append(card(items.at(-1), items.length - 1));
      const cards = el.querySelectorAll(".pile__item");
      if (cards.length > 3) cards[0].remove();
    }
    if (items.length > 1) {
      const count = document.createElement("span");
      count.className = "pile__count";
      count.textContent = String(items.length);
      el.append(count);
    }
    el.setAttribute("aria-label", `${items.length} geprinte foto${items.length === 1 ? "" : "'s"}`);
  }

  return {
    el,
    items,
    show: () => (el.hidden = false),
    hide: () => (el.hidden = true),
    add(item) {
      items.push(item);
      el.hidden = false;
      render(false);
    },
    set(list) {
      items.splice(0, items.length, ...list);
      el.hidden = !items.length;
      render(true);
    },
  };
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}
