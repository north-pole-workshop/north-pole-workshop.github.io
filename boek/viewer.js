// ==========================================================================
//  The book's pages, turning: a real book on the desk.
//
//  Every page is a <section class="pg"> at a fixed size (480 x 680), drawn
//  once and scaled to fit the screen. On a phone held upright she sees one
//  page at a time; on a wide screen the book lies open, two pages side by
//  side. A page turns over its spine when she swipes or drags it (it
//  follows her finger), taps near its edge, uses the arrows, or the keys.
//
//  Little things to tap inside the pages work from data attributes, so they
//  work the same in the copy she downloads (boek/keep.js inlines this file):
//    data-flap        lifts (or opens) when tapped: class is-open
//    data-flip        a card that turns over: class is-flipped
//    data-say="a|b"   Mistletoe says these lines, one per tap, in a bubble
//    data-find="id"   a hidden gingerbread man: found once tapped
//    data-zoom        a photo that comes up big
//    data-goto="7"    leafs through to page 7 (the contents page)
//    data-found-count shows how many gingerbread men she has found
//
//  This file imports nothing on purpose (see boek/keep.js).
// ==========================================================================

export const PAGE_W = 480;
export const PAGE_H = 680;

const TURN_MS = 720;
const FLURRY_MS = 300;   // per page when leafing through to a chapter
const TAP_EDGE = 0.22;   // share of a page near its outer edge where a tap turns it
const DRAG_START = 9;    // px before a touch counts as a drag
const TAPPABLE = "a, button, video, [data-flap], [data-flip], [data-say], [data-find], [data-zoom], [data-goto]";

export function createViewer(book, {
  desk = book.parentElement,
  at: startAt = 0,
  foundKey = null,
  onTurn = () => {},
  onSound = () => {},
  onFind = () => {},
  onTap = () => {},
} = {}) {
  const pages = [...book.querySelectorAll(":scope > .pg")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = pages.length;
  let mode = null;      // "single" | "spread"
  let leaves = [];      // [{ el, front, back }]
  let pos = 0;          // single: the page shown; spread: how many leaves are turned
  let busy = null;      // the turn running now: { leaf, from, to, ... }
  let scale = 1;

  book.classList.add("book");
  const shade = document.createElement("div");
  shade.className = "book__drop";
  shade.setAttribute("aria-hidden", "true");

  // ---------- leaves for this screen ----------

  function build(nextMode) {
    const page = currentPage();
    mode = nextMode;
    book.dataset.mode = mode;
    for (const leaf of leaves) leaf.el.remove();
    leaves = [];
    const make = (front, back) => {
      const el = document.createElement("div");
      el.className = "leaf";
      el.append(face(front, "front"), face(back, "back"));
      book.append(el);
      leaves.push({ el, front, back });
    };
    if (mode === "single") {
      for (let i = 0; i < N; i++) make(i, -1);
      pos = clamp(page, 0, N - 1);
    } else {
      for (let i = 0; i < N; i += 2) make(i, i + 1 < N ? i + 1 : -1);
      // page 0: closed; pages 1 and 2: one leaf turned; pages 3 and 4: two...
      pos = clamp(page === 0 ? 0 : Math.floor((page + 1) / 2), 0, leaves.length);
    }
    book.append(shade);
    // which side each page sits on decides its gutter shadow
    pages.forEach((p, i) => {
      p.classList.toggle("pg--left", mode === "spread" && i % 2 === 1);
      p.classList.toggle("pg--right", mode === "single" || i % 2 === 0);
    });
    render();
  }

  function face(index, side) {
    const el = document.createElement("div");
    el.className = `leaf__face leaf__face--${side}`;
    if (index >= 0 && index < N) el.append(pages[index]);
    else el.classList.add("leaf__face--blank");
    const sheen = document.createElement("div");
    sheen.className = "leaf__shade";
    el.append(sheen);
    return el;
  }

  // ---------- where everything lies when nothing is turning ----------

  function render() {
    const L = leaves.length;
    leaves.forEach((leaf, i) => {
      const turned = i < pos;
      let show;
      if (mode === "single") show = i === pos || i === pos + 1;
      else show = i === pos || i === pos + 1 || i === pos - 1 || i === pos - 2;
      leaf.el.hidden = !show;
      leaf.el.style.transform = turned ? "rotateY(-180deg)" : "";
      leaf.el.style.zIndex = turned ? String(i + 1) : String(L - i + 1);
      leaf.el.style.removeProperty("--shade");
      leaf.el.classList.remove("is-turning");
      leaf.el.classList.toggle("is-turned", turned);
    });
    shade.style.opacity = "0";
    // only the pages she can see can be tapped or tabbed into
    const visible = new Set(visiblePages());
    pages.forEach((p, i) => {
      const on = visible.has(i);
      p.inert = !on;
      p.setAttribute("aria-hidden", String(!on));
    });
    // the closed book lies in the middle of the desk
    let shift = 0;
    if (mode === "spread") {
      if (pos === 0) shift = -PAGE_W / 2;
      else if (pos === leaves.length) shift = PAGE_W / 2;
    }
    book.style.setProperty("--shift", `${shift}px`);
    book.dataset.closed = mode === "spread" && (pos === 0 || pos === leaves.length) ? (pos === 0 ? "front" : "back") : "";
  }

  function visiblePages() {
    if (mode === "single") return [pos];
    const left = pos > 0 ? leaves[pos - 1].back : -1;
    const right = pos < leaves.length ? leaves[pos].front : -1;
    return [left, right].filter((i) => i >= 0);
  }

  function currentPage() {
    if (!mode) return startAt;
    if (mode === "single") return pos;
    const shown = visiblePages();
    return shown.length ? shown[shown.length - 1] : N - 1;
  }

  function lastPos() {
    return mode === "single" ? N - 1 : leaves.length;
  }

  // ---------- fitting it on the screen ----------

  function fit() {
    const w = desk.clientWidth;
    const h = desk.clientHeight;
    const wide = w >= h * 1.18 && w >= 560;
    const nextMode = wide ? "spread" : "single";
    if (nextMode !== mode) build(nextMode);
    const bookW = mode === "spread" ? PAGE_W * 2 : PAGE_W;
    const pad = mode === "spread" ? 0.94 : 0.96;
    scale = Math.min((w * pad) / bookW, (h * 0.97) / PAGE_H);
    book.style.setProperty("--scale", scale.toFixed(4));
    book.style.width = `${bookW}px`;
    book.style.height = `${PAGE_H}px`;
    book.style.left = `${(w - bookW * scale) / 2}px`;
    book.style.top = `${(h - PAGE_H * scale) / 2}px`;
  }

  // ---------- turning ----------

  /** dir 1: forward, -1: back. Returns the leaf that turns, or null at the ends. */
  function leafFor(dir) {
    if (dir > 0) return pos < (mode === "single" ? N - 1 : leaves.length) ? leaves[pos] : null;
    return pos > 0 ? leaves[pos - 1] : null;
  }

  function startTurn(dir) {
    const leaf = leafFor(dir);
    if (!leaf) return null;
    const index = leaves.indexOf(leaf);
    // what lies under it must be there to be seen
    for (const other of [leaves[index - 1], leaves[index + 1], leaves[index - 2], leaves[index + 2]]) {
      if (other) other.el.hidden = false;
    }
    leaf.el.hidden = false;
    leaf.el.style.zIndex = String(leaves.length + 5);
    leaf.el.classList.add("is-turning");
    const from = dir > 0 ? 0 : 180;
    return { leaf, dir, from, angle: from };
  }

  function setAngle(turn, angle) {
    turn.angle = angle;
    const a = clamp(angle, 0, 180);
    const lift = Math.sin((a / 180) * Math.PI); // 0 flat, 1 standing up
    turn.leaf.el.style.transform = `rotateY(${-a}deg)`;
    turn.leaf.el.style.setProperty("--shade", (lift * 0.42).toFixed(3));
    turn.leaf.el.style.setProperty("--a", (a / 180).toFixed(3));
    // its shadow on the page underneath (the right side going, the left coming back)
    shade.dataset.side = a < 90 ? "right" : "left";
    shade.style.opacity = (lift * 0.55).toFixed(3);
  }

  function animateTo(turn, target, ms) {
    return new Promise((done) => {
      const start = performance.now();
      const from = turn.angle;
      const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
      const step = (now) => {
        const t = ms ? clamp((now - start) / ms, 0, 1) : 1;
        setAngle(turn, from + (target - from) * ease(t));
        if (t < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
  }

  async function finishTurn(turn, commit, ms = TURN_MS) {
    const target = commit ? (turn.dir > 0 ? 180 : 0) : turn.from;
    const left = Math.abs(target - turn.angle) / 180;
    await animateTo(turn, target, reducedMotion ? 0 : Math.max(160, ms * left));
    if (commit) onSound("settle"); // the page lying down on the other side
    if (commit) pos += turn.dir;
    busy = null;
    render();
    if (commit) onTurn({ page: currentPage(), pages: visiblePages(), total: N, mode });
  }

  async function go(dir, ms = TURN_MS) {
    if (busy) return false;
    const turn = startTurn(dir);
    if (!turn) {
      nudge(dir);
      return false;
    }
    busy = turn;
    onSound("flip");
    await finishTurn(turn, true, ms);
    return true;
  }

  /** Leaf through to a page (the contents page, or back to the start). */
  async function goToPage(index) {
    const target = clamp(index, 0, N - 1);
    const wanted = mode === "single" ? target : target === 0 ? 0 : Math.floor((target + 1) / 2);
    const dir = Math.sign(wanted - pos);
    let guard = 0;
    while (pos !== wanted && guard++ < 80) {
      const ok = await go(dir, FLURRY_MS);
      if (!ok) break;
    }
  }

  // at the first or last page: a little bump instead
  function nudge(dir) {
    if (reducedMotion) return;
    book.classList.remove("is-bumped-left", "is-bumped-right");
    void book.offsetWidth;
    book.classList.add(dir > 0 ? "is-bumped-right" : "is-bumped-left");
  }

  // ---------- her finger ----------

  let gesture = null;
  let swallowClick = 0;

  book.addEventListener("pointerdown", (event) => {
    if (busy || event.button > 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), turn: null, target: event.target, lastX: event.clientX, lastT: performance.now(), vx: 0 };
  });

  addEventListener("pointermove", (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const now = performance.now();
    gesture.vx = (event.clientX - gesture.lastX) / Math.max(1, now - gesture.lastT);
    gesture.lastX = event.clientX;
    gesture.lastT = now;
    if (!gesture.turn) {
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(dy) * 1.1) return;
      const turn = startTurn(dx < 0 ? 1 : -1);
      if (!turn) {
        nudge(dx < 0 ? 1 : -1);
        gesture = null;
        return;
      }
      busy = turn;
      gesture.turn = turn;
      onSound("flip");
      try {
        book.setPointerCapture(event.pointerId);
      } catch {
        // fine
      }
    }
    const width = PAGE_W * scale * (mode === "single" ? 0.9 : 1.1);
    const progress = clamp(Math.abs(dx) / width, 0, 1);
    const eased = progress < 1 ? progress ** 0.9 : 1;
    setAngle(gesture.turn, gesture.turn.dir > 0 ? eased * 180 : 180 - eased * 180);
  }, { passive: true });

  const endGesture = (event, cancelled = false) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const g = gesture;
    gesture = null;
    if (g.turn) {
      swallowClick = performance.now();
      const done = g.turn.dir > 0 ? g.turn.angle / 180 : 1 - g.turn.angle / 180;
      const flick = g.turn.dir > 0 ? g.vx < -0.35 : g.vx > 0.35;
      finishTurn(g.turn, !cancelled && (done > 0.32 || (flick && done > 0.04)));
      return;
    }
    if (cancelled) return;
    // a tap: on something to tap, that does its thing (click); near a page's edge, it turns
    if (g.target.closest?.(TAPPABLE)) return;
    const box = book.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    if (mode === "single") {
      if (x > 1 - TAP_EDGE) go(1);
      else if (x < TAP_EDGE * 0.8) go(-1);
      else onTap();
    } else {
      // the closed book: a tap anywhere on it opens it
      if (pos === 0 && x > 0.5) go(1);
      else if (pos === leaves.length && x < 0.5) go(-1);
      else if (x > 1 - TAP_EDGE / 2) go(1);
      else if (x < TAP_EDGE / 2) go(-1);
      else onTap();
    }
  };
  addEventListener("pointerup", (event) => endGesture(event));
  addEventListener("pointercancel", (event) => endGesture(event, true));
  book.addEventListener("click", (event) => {
    if (performance.now() - swallowClick < 350) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  addEventListener("keydown", (event) => {
    if (event.target.closest?.("input, textarea") || event.altKey || event.metaKey || event.ctrlKey) return;
    if (document.querySelector(".bk-zoom")) {
      if (event.key === "Escape") closeZoom();
      return;
    }
    const forward = ["ArrowRight", "PageDown"].includes(event.key) || (event.key === " " && !event.target.closest?.("button, a"));
    const back = ["ArrowLeft", "PageUp"].includes(event.key);
    if (forward || back) {
      event.preventDefault();
      go(forward ? 1 : -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      goToPage(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goToPage(N - 1);
    }
  });

  // ---------- the little things inside the pages ----------

  const found = new Set(loadFound());

  function loadFound() {
    try {
      return foundKey ? JSON.parse(localStorage.getItem(foundKey)) ?? [] : [];
    } catch {
      return [];
    }
  }

  function saveFound() {
    try {
      if (foundKey) localStorage.setItem(foundKey, JSON.stringify([...found]));
    } catch {
      // fine
    }
  }

  const findable = [...book.querySelectorAll("[data-find]")];
  for (const el of findable) el.classList.toggle("is-found", found.has(el.dataset.find));
  function showCounts() {
    const n = findable.filter((el) => found.has(el.dataset.find)).length;
    for (const el of book.querySelectorAll("[data-found-count]")) {
      el.textContent = el.dataset.foundCount === "total" ? String(findable.length) : String(n);
    }
    book.classList.toggle("has-found-all", n === findable.length && n > 0);
    return n;
  }
  showCounts();

  book.addEventListener("click", (event) => {
    const el = event.target.closest?.(TAPPABLE);
    if (!el || !book.contains(el)) return;
    if (el.matches("[data-find]")) {
      if (found.has(el.dataset.find)) {
        wiggle(el);
        return;
      }
      found.add(el.dataset.find);
      saveFound();
      el.classList.add("is-found");
      const n = showCounts();
      onSound("squeak");
      toast(el, `${n} van de ${findable.length}!`);
      onFind({ id: el.dataset.find, n, of: findable.length });
    } else if (el.matches("[data-flap]")) {
      el.classList.toggle("is-open");
      onSound(el.classList.contains("is-open") ? "open" : "paper");
    } else if (el.matches("[data-flip]")) {
      el.classList.toggle("is-flipped");
      onSound("paper");
    } else if (el.matches("[data-say]")) {
      const lines = el.dataset.say.split("|");
      const n = Number(el.dataset.said ?? -1) + 1;
      el.dataset.said = String(n);
      bubble(el, lines[n % lines.length]);
      wiggle(el);
      onSound("mrrp");
    } else if (el.matches("[data-zoom]")) {
      zoom(el);
    } else if (el.matches("[data-goto]")) {
      event.preventDefault();
      onSound("paper");
      goToPage(Number(el.dataset.goto));
    }
  });

  function wiggle(el) {
    el.classList.remove("is-wiggling");
    void el.getBoundingClientRect();
    el.classList.add("is-wiggling");
  }

  // a speech bubble from Mistletoe, on the page itself (so it turns with it)
  function bubble(el, text) {
    const page = el.closest(".pg");
    if (!page) return;
    page.querySelector(".bk-bubble")?.remove();
    const p = page.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const s = p.width / PAGE_W;
    const b = document.createElement("p");
    b.className = "bk-bubble";
    b.setAttribute("role", "status");
    b.textContent = text;
    const x = ((r.left + r.width / 2) - p.left) / s;
    const y = (r.top - p.top) / s;
    const left = (r.left - p.left) / s;
    const right = (r.right - p.left) / s;
    if (y >= 90) {
      // above her head, the tail pointing down at her
      b.style.left = `${clamp(x, 110, PAGE_W - 110)}px`;
      b.style.setProperty("--tail", `${clamp(x - clamp(x, 110, PAGE_W - 110), -90, 90)}px`);
      b.style.bottom = `${PAGE_H - y + 10}px`;
    } else if (left > 200 || PAGE_W - right > 200) {
      // no room above (she's at the top of the page): beside her
      const side = left > PAGE_W - right ? "left" : "right";
      b.classList.add(`is-${side}`);
      b.style.top = `${Math.max(14, y + 10)}px`;
      if (side === "left") b.style.right = `${PAGE_W - left + 8}px`;
      else b.style.left = `${right + 8}px`;
    } else {
      b.classList.add("is-below");
      b.style.left = `${clamp(x, 110, PAGE_W - 110)}px`;
      b.style.top = `${(r.bottom - p.top) / s + 10}px`;
    }
    page.append(b);
    setTimeout(() => b.classList.add("is-leaving"), 2800);
    setTimeout(() => b.remove(), 3200);
  }

  function toast(el, text) {
    const page = el.closest(".pg");
    if (!page) return;
    const p = page.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const s = p.width / PAGE_W;
    const t = document.createElement("span");
    t.className = "bk-toast";
    t.textContent = text;
    t.style.left = `${((r.left + r.width / 2) - p.left) / s}px`;
    t.style.top = `${(r.top - p.top) / s - 8}px`;
    page.append(t);
    setTimeout(() => t.remove(), 1700);
  }

  // a photo, big (outside the book, over everything)
  function zoom(el) {
    const img = el.querySelector("img");
    if (!img) return;
    onSound("pop");
    const layer = document.createElement("div");
    layer.className = "bk-zoom";
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-label", "Foto");
    const card = document.createElement("figure");
    card.className = "bk-zoom__card";
    const big = document.createElement("img");
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    card.append(big);
    const caption = el.querySelector("figcaption")?.textContent?.trim();
    if (caption) {
      const words = document.createElement("figcaption");
      words.textContent = caption;
      card.append(words);
    }
    layer.append(card);
    layer.addEventListener("click", closeZoom);
    document.body.append(layer);
    requestAnimationFrame(() => layer.classList.add("is-open"));
  }

  function closeZoom() {
    const layer = document.querySelector(".bk-zoom");
    if (!layer) return;
    layer.classList.remove("is-open");
    setTimeout(() => layer.remove(), 250);
  }

  // ---------- go ----------

  pos = 0;
  mode = null;
  fit();
  if (startAt) {
    const wanted = clamp(startAt, 0, N - 1);
    pos = mode === "single" ? wanted : wanted === 0 ? 0 : Math.floor((wanted + 1) / 2);
    render();
  }
  let resizeTimer = null;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => !busy && fit(), 120);
  });

  return {
    next: () => go(1),
    prev: () => go(-1),
    goToPage,
    page: () => currentPage(),
    visible: () => visiblePages(),
    total: N,
    mode: () => mode,
    atEnd: () => pos === lastPos(),
    found: () => findable.filter((el) => found.has(el.dataset.find)).length,
    hidden: findable.length,
    fit,
  };
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}
