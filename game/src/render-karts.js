// Procedural kart art, drawn from directly behind (chase view).
// drawKart(ctx, x, yBottom, width, racer, opts) is pure canvas 2D and works
// identically in the browser and in the Node screenshot renderer.

import { clamp, shade } from "./config.js";

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWheel(ctx, cx, cy, w, h) {
  ctx.fillStyle = "#15151d";
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.32);
  ctx.fill();
  ctx.fillStyle = "#262633";
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h * 0.34, w * 0.3);
  ctx.fill();
  // Tread ticks + hub.
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = Math.max(1, w * 0.05);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, cy + i * h * 0.26);
    ctx.lineTo(cx + w * 0.34, cy + i * h * 0.26);
    ctx.stroke();
  }
  ctx.fillStyle = "#c9ced6";
  ellipse(ctx, cx, cy, w * 0.2, w * 0.2);
  ctx.fillStyle = "#5b6270";
  ellipse(ctx, cx, cy, w * 0.09, w * 0.09);
}

function drawFlame(ctx, x, y, len, w, t, phase) {
  const flicker = 0.82 + 0.3 * Math.sin(t * 41 + phase) * Math.sin(t * 27 + phase * 2);
  const L = len * flicker;
  const layers = [
    ["rgba(255,90,0,0.85)", 1],
    ["rgba(255,166,0,0.92)", 0.68],
    ["rgba(255,230,140,0.98)", 0.4],
    ["rgba(150,220,255,0.9)", 0.2],
  ];
  for (const [color, k] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w * k, y);
    ctx.quadraticCurveTo(x - w * k * 0.7, y + L * 0.55 * k, x, y + L * k);
    ctx.quadraticCurveTo(x + w * k * 0.7, y + L * 0.55 * k, x + w * k, y);
    ctx.closePath();
    ctx.fill();
  }
}

// opts: { time, boost, shield, spin (radians or 0), tilt, drift, name }
export function drawKart(ctx, x, yBottom, width, racer, opts = {}) {
  const w = width;
  const h = w * 0.78;
  const t = opts.time || 0;
  const bob = Math.sin(t * 17 + racer.number * 2.1) * w * 0.006;

  ctx.save();
  ctx.translate(x, yBottom);
  if (opts.spin) ctx.rotate(Math.sin(opts.spin) * 0.9);
  else if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.translate(0, bob);

  // Ground shadow.
  ctx.fillStyle = "rgba(8,6,24,0.42)";
  ellipse(ctx, 0, -h * 0.015, w * 0.52, h * 0.075);

  // Rear wheels — big and chunky, they sell the chase view.
  drawWheel(ctx, -w * 0.4, -h * 0.17, w * 0.21, h * 0.34);
  drawWheel(ctx, w * 0.4, -h * 0.17, w * 0.21, h * 0.34);
  // Front wheels peeking out ahead.
  drawWheel(ctx, -w * 0.33, -h * 0.3, w * 0.13, h * 0.2);
  drawWheel(ctx, w * 0.33, -h * 0.3, w * 0.13, h * 0.2);

  // Chassis / body tub.
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.52, 0, -h * 0.08);
  bodyGrad.addColorStop(0, shade(racer.color, 0.28));
  bodyGrad.addColorStop(0.55, racer.color);
  bodyGrad.addColorStop(1, shade(racer.color, -0.34));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -h * 0.1);
  ctx.lineTo(-w * 0.34, -h * 0.42);
  ctx.quadraticCurveTo(-w * 0.3, -h * 0.52, -w * 0.16, -h * 0.52);
  ctx.lineTo(w * 0.16, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.3, -h * 0.52, w * 0.34, -h * 0.42);
  ctx.lineTo(w * 0.4, -h * 0.1);
  ctx.quadraticCurveTo(0, -h * 0.02, -w * 0.4, -h * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(10,8,30,0.45)";
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();

  // Side pods.
  ctx.fillStyle = shade(racer.color, -0.18);
  roundRect(ctx, -w * 0.44, -h * 0.34, w * 0.15, h * 0.2, w * 0.045);
  ctx.fill();
  roundRect(ctx, w * 0.29, -h * 0.34, w * 0.15, h * 0.2, w * 0.045);
  ctx.fill();

  // Boost flames streaming from the exhausts, angled outward so they
  // stay visible beside the rear wheels in chase view.
  if (opts.boost) {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * w * 0.19, -h * 0.18);
      ctx.rotate(s * 0.34);
      drawFlame(ctx, 0, 0, h * 0.46, w * 0.105, t, racer.number + (s > 0 ? 2.4 : 0));
      ctx.restore();
    }
  }

  // Rear wing on struts.
  ctx.fillStyle = "#22222e";
  ctx.fillRect(-w * 0.2, -h * 0.62, w * 0.045, h * 0.18);
  ctx.fillRect(w * 0.155, -h * 0.62, w * 0.045, h * 0.18);
  const wingGrad = ctx.createLinearGradient(0, -h * 0.72, 0, -h * 0.6);
  wingGrad.addColorStop(0, shade(racer.color, 0.35));
  wingGrad.addColorStop(1, shade(racer.color, -0.22));
  ctx.fillStyle = wingGrad;
  roundRect(ctx, -w * 0.46, -h * 0.72, w * 0.92, h * 0.115, w * 0.035);
  ctx.fill();
  ctx.fillStyle = shade(racer.color, -0.38);
  ctx.fillRect(-w * 0.46, -h * 0.72, w * 0.035, h * 0.16);
  ctx.fillRect(w * 0.425, -h * 0.72, w * 0.035, h * 0.16);

  // Exhaust pipes.
  for (const sx of [-0.17, 0.17]) {
    ctx.fillStyle = "#8d94a3";
    ellipse(ctx, w * sx, -h * 0.17, w * 0.055, h * 0.045);
    ctx.fillStyle = "#2c2f38";
    ellipse(ctx, w * sx, -h * 0.17, w * 0.038, h * 0.03);
  }

  // Number plate.
  ctx.fillStyle = "#fdf6e3";
  ellipse(ctx, 0, -h * 0.3, w * 0.115, h * 0.105);
  ctx.strokeStyle = "rgba(10,8,30,0.5)";
  ctx.lineWidth = Math.max(1, w * 0.007);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.3, w * 0.115, h * 0.105, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#1d1d2b";
  ctx.font = `900 ${Math.max(8, w * 0.13)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(racer.number), 0, -h * 0.295);

  // Seat back.
  ctx.fillStyle = "#23232f";
  roundRect(ctx, -w * 0.17, -h * 0.66, w * 0.34, h * 0.3, w * 0.07);
  ctx.fill();

  // Driver torso (racing suit) leaning with steering.
  const lean = clamp(opts.tilt || 0, -0.5, 0.5) * w * 0.1;
  ctx.save();
  ctx.translate(lean, 0);
  const suitGrad = ctx.createLinearGradient(0, -h * 0.86, 0, -h * 0.5);
  suitGrad.addColorStop(0, shade(racer.color, 0.12));
  suitGrad.addColorStop(1, shade(racer.color, -0.42));
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.155, -h * 0.5);
  ctx.quadraticCurveTo(-w * 0.19, -h * 0.78, -w * 0.1, -h * 0.84);
  ctx.lineTo(w * 0.1, -h * 0.84);
  ctx.quadraticCurveTo(w * 0.19, -h * 0.78, w * 0.155, -h * 0.5);
  ctx.closePath();
  ctx.fill();
  // Suit stripe down the back.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(-w * 0.028, -h * 0.84, w * 0.056, h * 0.34);

  // Arms reaching forward to the wheel.
  ctx.strokeStyle = shade(racer.color, -0.28);
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.14, -h * 0.78);
    ctx.quadraticCurveTo(s * w * 0.26, -h * 0.7, s * w * 0.21, -h * 0.56);
    ctx.stroke();
    // Gloves.
    ctx.fillStyle = "#fdf6e3";
    ellipse(ctx, s * w * 0.21, -h * 0.56, w * 0.045, w * 0.045);
  }

  // Scarf fluttering behind the helmet.
  const flutter = Math.sin(t * 13 + racer.number) * w * 0.03;
  ctx.fillStyle = shade(racer.helmet, 0.1);
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, -h * 0.86);
  ctx.quadraticCurveTo(-w * 0.2, -h * 0.8 + flutter, -w * 0.3, -h * 0.68 + flutter * 1.6);
  ctx.quadraticCurveTo(-w * 0.16, -h * 0.72 + flutter, -w * 0.02, -h * 0.8);
  ctx.closePath();
  ctx.fill();

  // Helmet: glossy dome, centre stripe, rim.
  const helmGrad = ctx.createRadialGradient(-w * 0.05, -h * 1.02, w * 0.03, 0, -h * 0.92, w * 0.19);
  helmGrad.addColorStop(0, shade(racer.helmet, 0.55));
  helmGrad.addColorStop(0.55, racer.helmet);
  helmGrad.addColorStop(1, shade(racer.helmet, -0.4));
  ctx.fillStyle = helmGrad;
  ellipse(ctx, 0, -h * 0.92, w * 0.155, h * 0.145);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.92, w * 0.155, h * 0.145, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillRect(-w * 0.032, -h * 1.08, w * 0.064, h * 0.32);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ellipse(ctx, -w * 0.07, -h * 1.0, w * 0.045, h * 0.03);
  ctx.restore();
  ctx.fillStyle = shade(racer.helmet, -0.5);
  roundRect(ctx, -w * 0.155, -h * 0.815, w * 0.31, h * 0.035, w * 0.015);
  ctx.fill();
  ctx.restore(); // driver lean

  // Ink splash splat over a hit rival.
  if (opts.ink) {
    ctx.fillStyle = "rgba(38,16,84,0.88)";
    const blobs = [[0, -0.82, 0.16], [-0.17, -0.66, 0.1], [0.18, -0.7, 0.12], [0.05, -0.5, 0.09], [-0.1, -0.95, 0.08]];
    for (const [bx, by, br] of blobs) ellipse(ctx, bx * w, by * h, br * w, br * w * 0.85);
    ctx.fillStyle = "rgba(120,90,255,0.7)";
    ellipse(ctx, -w * 0.04, -h * 0.88, w * 0.05, w * 0.035);
  }

  // Bubble shield.
  if (opts.shield) {
    const pulse = 1 + Math.sin(t * 5) * 0.02;
    ctx.strokeStyle = "rgba(140,230,255,0.9)";
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.fillStyle = "rgba(120,220,255,0.14)";
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.56 * pulse, h * 0.58 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.56 * pulse, h * 0.58 * pulse, 0, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();
  }

  ctx.restore();

  // Name plate above rival karts (screen-space, unrotated).
  if (opts.name && width > 92) {
    ctx.save();
    const label = opts.name;
    ctx.font = `800 ${clamp(width * 0.11, 11, 21)}px sans-serif`;
    const tw = ctx.measureText(label).width;
    const px = x - tw / 2 - 8;
    const py = yBottom - h * 1.16 - 24;
    ctx.fillStyle = "rgba(14,10,38,0.72)";
    roundRect(ctx, px, py, tw + 16, 24, 12);
    ctx.fill();
    ctx.fillStyle = racer.color;
    ellipse(ctx, px + 11, py + 12, 4.5, 4.5);
    ctx.fillStyle = "#fff7e6";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px + 20, py + 13);
    ctx.restore();
  }
}
