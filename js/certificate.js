// ==========================================================================
//  The keepsake certificate, "Diploma Kerstkampioen", drawn as a picture
//  (1080 x 1350, phone-gallery friendly). It hangs on the living room wall
//  after the celebration (js/finale.js) and is in her Christmas book (boek/).
//
//    const canvas = await drawCertificate({ name, year, steps: [{ title, stars }],
//                                           caught, total, cat, from })
// ==========================================================================

export async function drawCertificate(d) {
  const W = 1080;
  const H = 1350;
  await Promise.all([
    document.fonts?.load('800 72px "Grandstander"'),
    document.fonts?.load('700 120px "Caveat"'),
  ]).catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const display = '"Grandstander", "Trebuchet MS", sans-serif';
  const hand = '"Caveat", "Segoe Print", cursive';

  // paper and borders
  ctx.fillStyle = "#fbf6ea";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 50, W / 2, 0, 900);
  glow.addColorStop(0, "rgba(255,255,255,0.8)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#e2a73a";
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = "#b8283f";
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);
  for (const [x, y] of [[56, 56], [W - 56, 56], [56, H - 56], [W - 56, H - 56]]) holly(ctx, x, y);

  const center = (text, y, font, color) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, W / 2, y, W - 200);
  };

  center("De Werkplaats van de Kerstman", 170, `700 36px ${display}`, "#7e1a2b");
  center("Diploma", 270, `800 76px ${display}`, "#9b2639");
  center("Kerstkampioen", 352, `800 76px ${display}`, "#9b2639");
  center("Hierbij verklaren wij dat", 440, `600 34px ${display}`, "#2e1e12");
  center(d.name, 580, `700 132px ${hand}`, "#2e1e12");
  center(`met kerst ${d.year} alle kerstspelletjes`, 660, `500 32px ${display}`, "#2e1e12");
  center("heeft uitgespeeld.", 708, `500 32px ${display}`, "#2e1e12");

  // every game with its stars (closer together when there are many)
  const gap = Math.min(66, 300 / Math.max(1, d.steps.length));
  const size = gap < 56 ? 30 : 34;
  let y = 790;
  for (const step of d.steps) {
    ctx.font = `700 ${size}px ${display}`;
    ctx.fillStyle = "#2e1e12";
    ctx.textAlign = "left";
    ctx.fillText(step.title, 230, y, 420);
    for (let i = 0; i < 3; i++) star(ctx, 720 + i * 46, y - 12, size === 34 ? 19 : 16, i < step.stars);
    ctx.strokeStyle = "rgba(46,30,18,0.18)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(230, y + gap * 0.27);
    ctx.lineTo(850, y + gap * 0.27);
    ctx.stroke();
    ctx.setLineDash([]);
    y += gap;
  }
  center(`Ontsnapte koekjes gevangen: ${d.caught} van ${d.total}`, Math.max(y + 26, 1010), `600 32px ${display}`, "#2e1e12");

  // signatures and the seal
  const sigY = 1190;
  for (const [x, name, role] of [[270, d.cat, "Huiskat"], [810, d.from, "Secret Santa"]]) {
    ctx.font = `700 54px ${hand}`;
    ctx.fillStyle = "#2e1e12";
    ctx.textAlign = "center";
    ctx.fillText(name, x, sigY, 330);
    ctx.fillRect(x - 160, sigY + 14, 320, 2.5);
    ctx.font = `600 24px ${display}`;
    ctx.fillText(role, x, sigY + 50);
  }
  seal(ctx, W / 2, sigY - 20);

  return canvas;
}

function star(ctx, x, y, r, filled) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = "#e2a73a";
    ctx.fill();
  }
  ctx.strokeStyle = "#c48a22";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function seal(ctx, x, y) {
  ctx.fillStyle = "#9b2235";
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * 14, y + 50);
    ctx.lineTo(x + dir * 34, y + 110);
    ctx.lineTo(x + dir * 18, y + 100);
    ctx.lineTo(x + dir * 8, y + 116);
    ctx.lineTo(x, y + 50);
    ctx.fill();
  }
  ctx.beginPath();
  for (let k = 0; k < 32; k++) {
    const a = (k * Math.PI) / 16;
    const rr = k % 2 ? 66 : 74;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = "#b8283f";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 54, 0, Math.PI * 2);
  ctx.strokeStyle = "#f3b6c0";
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // a little gingerbread person in gold
  ctx.fillStyle = "#f2c14e";
  ctx.save();
  ctx.translate(x, y + 4);
  ctx.scale(0.8, 0.8);
  ctx.beginPath();
  ctx.arc(0, -31, 17, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, -17, -19, 34, 43, 13);
  roundRect(ctx, -43, -15, 86, 19, 9.5);
  ctx.save();
  ctx.rotate((14 * Math.PI) / 180);
  roundRect(ctx, -19 + 2, 8 - 2, 16, 40, 8);
  ctx.restore();
  ctx.save();
  ctx.rotate((-14 * Math.PI) / 180);
  roundRect(ctx, 3 - 2, 8 - 2, 16, 40, 8);
  ctx.restore();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function holly(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#2f7a55";
  for (const angle of [-0.7, 0.7]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -22, 10, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#c23048";
  for (const [bx, by] of [[-6, 4], [6, 4], [0, -6]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
