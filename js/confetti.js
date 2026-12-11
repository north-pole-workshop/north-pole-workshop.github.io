// ==========================================================================
//  A small confetti burst. burst() with no arguments fires from the middle
//  of the screen; burst(x, y) fires from a point (in CSS pixels).
//  To show it over a full-screen dialog, pass the dialog as `host`.
//  Skipped automatically when the device asks for reduced motion.
// ==========================================================================

const COLORS = ["#b8283f", "#e2a73a", "#f3f6f2", "#5b8db8", "#2f7a55", "#f7eedf"];

export function burst(x = innerWidth / 2, y = innerHeight / 2.5, count = 140, host = document.body) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const dpr = Math.min(devicePixelRatio || 1, 2);
  const ctx = canvas.getContext("2d");
  const resize = () => {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const scale = Math.min(innerWidth, 900) / 900 + 0.4; // smaller burst on phones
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
      color: COLORS[(Math.random() * COLORS.length) | 0],
    };
  });

  const start = performance.now();
  const DURATION = 2600;

  function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - DURATION * 0.6) / (DURATION * 0.4));

    for (const p of pieces) {
      p.vy += 0.28 * scale;      // gravity
      p.vx *= 0.985;             // air drag
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.spin;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.rot * 2)); // fake 3D flutter
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    if (t < DURATION) requestAnimationFrame(frame);
    else canvas.remove();
  }

  requestAnimationFrame(frame);
}

/** Fire confetti from the centre of an element. */
export function burstFrom(element, count) {
  const r = element.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 3, count);
}
