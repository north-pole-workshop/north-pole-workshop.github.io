// ==========================================================================
//  A small confetti burst. burst() with no arguments fires from the middle
//  of the screen; burst(x, y) fires from a point (in CSS pixels).
//  To show it over a full-screen dialog, pass the dialog as `host`.
//  Skipped automatically when the device asks for reduced motion.
//
//  The family's watch page gets told about every burst (onBurst) and fires
//  the same one inside its copy of her screen (burstInside).
// ==========================================================================

const COLORS = ["#b8283f", "#e2a73a", "#f3f6f2", "#5b8db8", "#2f7a55", "#f7eedf"];
const DURATION = 2600;
const listeners = new Set();

/** fn({ x, y, count, width, height }) runs for every burst on this screen. */
export function onBurst(fn) {
  listeners.add(fn);
}

export function burst(x = innerWidth / 2, y = innerHeight / 2.5, count = 140, host = document.body) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const shot = { x, y, count, width: innerWidth, height: innerHeight };
  listeners.forEach((fn) => {
    try {
      fn(shot);
    } catch {
      // never let the live view break the confetti
    }
  });

  const canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  play(canvas, shot, () => ({ width: innerWidth, height: innerHeight, scale: 1 }));
}

/** Fire confetti from the centre of an element. */
export function burstFrom(element, count) {
  const r = element.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 3, count);
}

/**
 * The same burst inside `box` (an element showing a copy of a screen that was
 * `shot.width` × `shot.height` CSS pixels): the watch page uses this.
 */
export function burstInside(box, shot) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas confetti-canvas--inside";
  canvas.setAttribute("aria-hidden", "true");
  box.append(canvas);
  play(canvas, shot, () => {
    const r = box.getBoundingClientRect();
    return { width: r.width, height: r.height, scale: r.width / shot.width };
  });
}

// The pieces fly in the screen's own CSS pixels; `measure` says how big the
// canvas is and how much to scale them.
//
// Light on the phone: every frame draws one shape per colour (all the pieces of
// that colour together), not a separate drawing for each of the 200 pieces, and
// pieces off the screen aren't drawn at all. The pieces move in steps of a 60th
// of a second, whatever the screen does: on a busy frame they catch up instead of
// slowing down, and on a 120 Hz screen they don't fly twice as fast.
const STEP = 1000 / 60;

function play(canvas, { x, y, count, width }, measure) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const ctx = canvas.getContext("2d");
  let size = measure();
  const resize = () => {
    size = measure();
    canvas.width = Math.max(1, Math.round(size.width * dpr));
    canvas.height = Math.max(1, Math.round(size.height * dpr));
  };
  resize();

  const scale = Math.min(width, 900) / 900 + 0.4; // smaller burst on phones
  const pieces = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = (6 + Math.random() * 9) * scale;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.35,
      color: (Math.random() * COLORS.length) | 0,
    };
  });
  const byColor = COLORS.map((_, c) => pieces.filter((p) => p.color === c));

  const start = performance.now();
  let steps = 0;

  function move() {
    for (const p of pieces) {
      p.vy += 0.28 * scale;      // gravity
      p.vx *= 0.985;             // air drag
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.spin;
    }
  }

  function frame(now) {
    const t = now - start;
    if (Math.round(size.width * dpr) !== canvas.width) resize();
    // as many 60ths of a second as have passed (at least one on the first frame, at most 6 at once)
    const due = Math.min(steps + 6, Math.max(1, Math.floor(t / STEP) + 1));
    while (steps < due) {
      move();
      steps += 1;
    }

    const w = size.width / size.scale;
    const h = size.height / size.scale;
    ctx.setTransform(dpr * size.scale, 0, 0, dpr * size.scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - DURATION * 0.6) / (DURATION * 0.4));

    let left = 0; // pieces that can still be seen (or come back into view)
    for (let c = 0; c < COLORS.length; c++) {
      let drawn = 0;
      ctx.beginPath();
      for (const p of byColor[c]) {
        if (p.y > h + 20 && p.vy > 0) continue; // fallen out at the bottom: gone for good
        left += 1;
        if (p.x < -20 || p.x > w + 20 || p.y < -20) continue; // off the screen for now
        drawn += 1;
        // the piece: a rectangle turned by `rot`, squashed by the flutter (a fake 3D tumble)
        const cos = Math.cos(p.rot);
        const sin = Math.sin(p.rot);
        const hw = p.w / 2;
        const hh = (p.h / 2) * Math.abs(Math.cos(p.rot * 2));
        const ax = cos * hw;
        const ay = sin * hw;
        const bx = -sin * hh;
        const by = cos * hh;
        ctx.moveTo(p.x - ax - bx, p.y - ay - by);
        ctx.lineTo(p.x + ax - bx, p.y + ay - by);
        ctx.lineTo(p.x + ax + bx, p.y + ay + by);
        ctx.lineTo(p.x - ax + bx, p.y - ay + by);
        ctx.closePath();
      }
      if (!drawn) continue;
      ctx.fillStyle = COLORS[c];
      ctx.fill();
    }

    if (t < DURATION && left > 0) requestAnimationFrame(frame);
    else canvas.remove();
  }

  requestAnimationFrame(frame);
}
