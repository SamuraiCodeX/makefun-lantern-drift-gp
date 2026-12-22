// HUD and screens: position/lap panels, item slot, speedometer, minimap,
// countdown, menu, pause, and results. Big bold type so thumbnails read.
// Clickable rectangles are exported for input.js mouse handling.

import { ITEMS, MAX_SPEED, TOTAL_LAPS, VIEW_H, VIEW_W, clamp, formatTime, shade } from "./config.js";
import { minimapPoint } from "./track.js";

export const ITEM_SLOT_RECT = { x: VIEW_W / 2 - 52, y: 18, w: 104, h: 104 };
export const START_BUTTON_RECT = { x: VIEW_W / 2 - 170, y: 512, w: 340, h: 72 };
export const PAUSE_BUTTON_RECT = { x: VIEW_W - 118, y: 96, w: 46, h: 46 };
export const MUTE_BUTTON_RECT = { x: VIEW_W - 62, y: 96, w: 46, h: 46 };
export const RESTART_BUTTON_RECT = { x: VIEW_W / 2 - 150, y: 596, w: 300, h: 58 };

function panel(ctx, x, y, w, h, r = 18) {
  ctx.fillStyle = "rgba(16,10,40,0.66)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,205,130,0.4)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = "left", weight = 900) {
  ctx.font = `${weight} ${size}px sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(10,6,28,0.75)";
  ctx.fillText(str, x + 2, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawItemIcon(ctx, id, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  if (id === "ember") {
    const layers = [["#ff5a00", 1], ["#ffa600", 0.68], ["#ffe68c", 0.4]];
    for (const [color, k] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.52 * k - size * 0.1);
      ctx.quadraticCurveTo(size * 0.42 * k, -size * 0.05, size * 0.3 * k, size * 0.34 * k);
      ctx.quadraticCurveTo(size * 0.16 * k, size * 0.52 * k, 0, size * 0.52 * k);
      ctx.quadraticCurveTo(-size * 0.16 * k, size * 0.52 * k, -size * 0.3 * k, size * 0.34 * k);
      ctx.quadraticCurveTo(-size * 0.42 * k, -size * 0.05, 0, -size * 0.52 * k - size * 0.1);
      ctx.fill();
    }
  } else if (id === "ink") {
    ctx.fillStyle = "#2a0a5e";
    ctx.beginPath();
    ctx.arc(0, size * 0.05, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    for (const [bx, by, br] of [[-0.42, -0.3, 0.14], [0.4, -0.38, 0.11], [0.46, 0.3, 0.09], [-0.38, 0.38, 0.1]]) {
      ctx.beginPath();
      ctx.arc(bx * size, by * size, br * size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(170,140,255,0.9)";
    ctx.beginPath();
    ctx.arc(-size * 0.14, -size * 0.12, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "bubble") {
    ctx.strokeStyle = "#8ce6ff";
    ctx.lineWidth = Math.max(2.5, size * 0.06);
    ctx.fillStyle = "rgba(120,220,255,0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.46, Math.PI * 1.1, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = "#e8fbff";
    ctx.beginPath();
    ctx.arc(size * 0.18, size * 0.2, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "oil") {
    ctx.fillStyle = "#191926";
    ctx.beginPath();
    ctx.ellipse(0, size * 0.22, size * 0.48, size * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(140,110,220,0.65)";
    ctx.beginPath();
    ctx.ellipse(-size * 0.16, size * 0.16, size * 0.22, size * 0.08, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Little lantern sitting in the slick.
    ctx.fillStyle = "#ffcf87";
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.18, size * 0.2, size * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(160,80,30,0.85)";
    ctx.lineWidth = Math.max(1.5, size * 0.035);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.18, size * 0.1, size * 0.27, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#7a3b1e";
    ctx.fillRect(-size * 0.11, -size * 0.52, size * 0.22, size * 0.09);
  }
  ctx.restore();
}

function drawItemSlot(ctx, state) {
  const r = ITEM_SLOT_RECT;
  const p = state.player;
  const flash = state.itemFlash ? clamp(state.itemFlash.timer / 1.4, 0, 1) : 0;
  ctx.save();
  if (flash > 0) {
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    const s = 1 + Math.sin(flash * Math.PI) * 0.09;
    ctx.scale(s, s);
    ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  }
  panel(ctx, r.x, r.y, r.w, r.h, 20);
  if (p.item) {
    const meta = ITEMS[p.item];
    const glow = ctx.createRadialGradient(r.x + r.w / 2, r.y + 46, 4, r.x + r.w / 2, r.y + 46, 52);
    glow.addColorStop(0, "rgba(255,205,110,0.55)");
    glow.addColorStop(1, "rgba(255,160,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    drawItemIcon(ctx, p.item, r.x + r.w / 2, r.y + 44, 62);
    text(ctx, meta.name.toUpperCase(), r.x + r.w / 2, r.y + r.h - 15, 15, "#ffe9bd", "center", 900);
  } else if (p.shieldTimer > 0) {
    drawItemIcon(ctx, "bubble", r.x + r.w / 2, r.y + 44, 62);
    text(ctx, "SHIELD ON", r.x + r.w / 2, r.y + r.h - 15, 15, "#bdefff", "center", 900);
  } else {
    ctx.strokeStyle = "rgba(255,233,189,0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.roundRect(r.x + 14, r.y + 12, r.w - 28, 58, 14);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, "ITEM", r.x + r.w / 2, r.y + 41, 19, "rgba(255,233,189,0.55)", "center", 900);
    text(ctx, "SPACE", r.x + r.w / 2, r.y + r.h - 15, 14, "rgba(255,233,189,0.6)", "center", 800);
  }
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const x = 22;
  const y = VIEW_H - 188;
  const w = 216;
  const h = 166;
  panel(ctx, x, y, w, h, 18);
  const cx = x + w / 2;
  const cy = y + h / 2 + 4;
  const scaleX = w * 0.36;
  const scaleY = h * 0.4;
  const pts = state.track.minimap;
  // Track ribbon.
  for (const [width, color] of [[13, "rgba(10,8,30,0.85)"], [8, "#5a5e78"], [2.5, "#ffd98a"]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const px = cx + pt.x * scaleX;
      const py = cy + pt.y * scaleY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
  }
  // Start marker.
  const start = minimapPoint(state.track, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx + start.x * scaleX - 5, cy + start.y * scaleY - 5, 10, 10);
  ctx.fillStyle = "#14141f";
  ctx.fillRect(cx + start.x * scaleX - 5, cy + start.y * scaleY - 5, 5, 5);
  ctx.fillRect(cx + start.x * scaleX, cy + start.y * scaleY, 5, 5);
  // Shortcut hint arc.
  const cutA = minimapPoint(state.track, state.track.shortcut.start);
  const cutB = minimapPoint(state.track, state.track.shortcut.end);
  ctx.strokeStyle = "#e3b26b";
  ctx.lineWidth = 4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(cx + cutA.x * scaleX, cy + cutA.y * scaleY);
  ctx.quadraticCurveTo(
    cx + ((cutA.x + cutB.x) / 2) * scaleX * 0.82,
    cy + ((cutA.y + cutB.y) / 2) * scaleY * 0.82,
    cx + cutB.x * scaleX,
    cy + cutB.y * scaleY,
  );
  ctx.stroke();
  ctx.setLineDash([]);
  // Kart dots: rivals first, player on top with a ring.
  for (const rival of state.rivals) {
    const pt = minimapPoint(state.track, rival.dist);
    ctx.fillStyle = rival.color;
    ctx.beginPath();
    ctx.arc(cx + pt.x * scaleX, cy + pt.y * scaleY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(10,8,30,0.8)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const pp = minimapPoint(state.track, state.player.dist);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx + pp.x * scaleX, cy + pp.y * scaleY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = state.player.color;
  ctx.beginPath();
  ctx.arc(cx + pp.x * scaleX, cy + pp.y * scaleY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, "LAKESIDE GP", cx, y + 16, 13, "rgba(255,233,189,0.75)", "center", 800);
}

function drawSpeedometer(ctx, state) {
  const cx = VIEW_W - 118;
  const cy = VIEW_H - 104;
  const r = 86;
  panel(ctx, cx - r - 14, cy - r - 8, (r + 14) * 2, r + 92, 22);
  const ratio = clamp(state.player.speed / (MAX_SPEED * 1.35), 0, 1);
  const startA = Math.PI * 0.85;
  const endA = Math.PI * 2.15;
  ctx.strokeStyle = "rgba(255,233,189,0.22)";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, startA, endA);
  ctx.stroke();
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, "#06d6a0");
  grad.addColorStop(0.6, "#ffcf3f");
  grad.addColorStop(1, "#ff5a00");
  ctx.strokeStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, startA, startA + (endA - startA) * ratio);
  ctx.stroke();
  const kmh = Math.round((state.player.speed / MAX_SPEED) * 168);
  text(ctx, String(kmh), cx, cy + 6, 52, "#fff7e6", "center", 900);
  text(ctx, "km/h", cx, cy + 42, 17, "#ffd98a", "center", 800);
  if (state.player.boostTimer > 0) {
    text(ctx, "BOOST!", cx, cy - 52, 22, "#ffb35c", "center", 900);
  } else if (state.drift.active) {
    const charge = clamp(state.drift.charge / 1.1, 0, 1);
    text(ctx, charge > 0.42 ? "DRIFT READY!" : "DRIFTING…", cx, cy - 52, 20, charge > 0.42 ? "#8ce6ff" : "#ffe9bd", "center", 900);
  }
}

function drawTopPanels(ctx, state, opts) {
  // Position + lap, top-left, thumbnail-sized.
  panel(ctx, 22, 18, 252, 118, 20);
  text(ctx, "POS", 44, 52, 25, "#ffd98a", "left", 900);
  text(ctx, `${state.position}`, 118, 58, 66, "#ffffff", "left", 900);
  text(ctx, "/8", 164, 66, 34, "rgba(255,247,230,0.75)", "left", 900);
  text(ctx, `LAP ${state.lap}/${TOTAL_LAPS}`, 44, 108, 34, "#ffe9bd", "left", 900);

  // Clock + best lap, top-right.
  panel(ctx, VIEW_W - 274, 18, 252, 70, 20);
  text(ctx, formatTime(state.time), VIEW_W - 248, 44, 36, "#ffffff", "left", 900);
  text(
    ctx,
    state.bestLap ? `BEST ${formatTime(state.bestLap)}` : "BEST --:--.-",
    VIEW_W - 248, 72, 17, "#ffd98a", "left", 800,
  );
  // Pause / mute buttons.
  for (const [rect, label] of [[PAUSE_BUTTON_RECT, "II"], [MUTE_BUTTON_RECT, opts.muted ? "✕♪" : "♪"]]) {
    panel(ctx, rect.x, rect.y, rect.w, rect.h, 13);
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 21, "#ffe9bd", "center", 900);
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const a = clamp(state.banner.timer / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  const isGo = state.banner.text === "GO!";
  text(ctx, state.banner.text, VIEW_W / 2, 218, isGo ? 118 : 76, isGo ? "#7CFC9B" : "#ffcf3f", "center", 900);
  ctx.restore();
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  const frac = state.countdown - Math.floor(state.countdown);
  const scale = 1 + (1 - frac) * 0.25;
  ctx.save();
  ctx.translate(VIEW_W / 2, 288);
  ctx.scale(scale, scale);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const lit = 3 - n > i;
    ctx.fillStyle = "rgba(16,10,40,0.8)";
    ctx.beginPath();
    ctx.arc((i - 1) * 92, -118, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? "#ff4757" : "rgba(255,71,87,0.22)";
    ctx.beginPath();
    ctx.arc((i - 1) * 92, -118, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, String(clamp(n, 1, 3)), 0, 10, 170, "#ffffff", "center", 900);
  ctx.restore();
  text(ctx, "Hold ↑ to launch!", VIEW_W / 2, 428, 27, "#ffe9bd", "center", 800);
}

function drawMenu(ctx, state) {
  ctx.fillStyle = "rgba(14,8,36,0.42)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Title with a dusk gradient.
  ctx.save();
  ctx.font = "900 104px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(10,6,28,0.8)";
  ctx.fillText("LANTERN DRIFT GP", VIEW_W / 2 + 4, 116 + 5);
  const grad = ctx.createLinearGradient(0, 58, 0, 172);
  grad.addColorStop(0, "#fff3c4");
  grad.addColorStop(0.55, "#ffb35c");
  grad.addColorStop(1, "#f27059");
  ctx.fillStyle = grad;
  ctx.fillText("LANTERN DRIFT GP", VIEW_W / 2, 116);
  ctx.restore();
  text(ctx, "Kart racing at dusk · 8 racers · 3 laps · one lakeside circuit", VIEW_W / 2, 186, 26, "#ffe9bd", "center", 800);

  panel(ctx, VIEW_W / 2 - 430, 222, 860, 262, 24);
  const lines = [
    ["↑ ↓ ← →  /  WASD", "Drive and steer (mouse steers gently too)"],
    ["SHIFT + steer", "Drift — release for a boost burst"],
    ["SPACE / click item", "Ember Boost · Ink Splash · Bubble · Oil Lantern"],
    ["Sand shortcut", "Inside the big right bend: shorter, slower, signposted »"],
    ["P pause · R restart · M mute", "First across the line after lap 3 wins"],
  ];
  lines.forEach(([key, desc], i) => {
    const y = 262 + i * 46;
    text(ctx, key, VIEW_W / 2 - 396, y, 23, "#ffcf3f", "left", 900);
    text(ctx, desc, VIEW_W / 2 - 60, y, 22, "#fff7e6", "left", 700);
  });

  const b = START_BUTTON_RECT;
  const btnGrad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  btnGrad.addColorStop(0, "#ffb35c");
  btnGrad.addColorStop(1, "#f27059");
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 20);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,243,196,0.9)";
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, "START RACE", VIEW_W / 2, b.y + b.h / 2 + 2, 36, "#2a1230", "center", 900);
  text(ctx, "or press ENTER", VIEW_W / 2, b.y + b.h + 30, 19, "rgba(255,233,189,0.8)", "center", 700);
}

function drawPause(ctx) {
  ctx.fillStyle = "rgba(14,8,36,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 260, 220, 520, 280, 26);
  text(ctx, "PAUSED", VIEW_W / 2, 300, 72, "#ffffff", "center", 900);
  text(ctx, "P / click II to resume", VIEW_W / 2, 372, 26, "#ffe9bd", "center", 800);
  text(ctx, "R restart · M mute", VIEW_W / 2, 418, 24, "rgba(255,233,189,0.8)", "center", 700);
}

function drawResults(ctx, state) {
  const results = state.results || [];
  const playerPlace = results.find((r) => r.isPlayer)?.place ?? state.position;
  ctx.fillStyle = "rgba(14,8,36,0.38)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const headline = playerPlace === 1 ? "YOU WIN!" : `FINISHED P${playerPlace}`;
  text(ctx, headline, VIEW_W / 2, 76, 80, playerPlace === 1 ? "#ffcf3f" : "#ffffff", "center", 900);
  if (state.player.finishTime) {
    text(ctx, `Your time ${formatTime(state.player.finishTime)} · best lap ${formatTime(state.bestLap)}`, VIEW_W / 2, 132, 27, "#ffe9bd", "center", 800);
  }
  panel(ctx, VIEW_W / 2 - 320, 162, 640, 364, 24);
  results.forEach((r, i) => {
    const y = 204 + i * 41;
    if (r.isPlayer) {
      ctx.fillStyle = "rgba(255,207,63,0.2)";
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - 300, y - 20, 600, 40, 12);
      ctx.fill();
    }
    text(ctx, `P${r.place}`, VIEW_W / 2 - 272, y, 27, r.place === 1 ? "#ffcf3f" : "#ffe9bd", "left", 900);
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 196, y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(10,8,30,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, r.name, VIEW_W / 2 - 170, y, 27, r.isPlayer ? "#ffcf3f" : "#fff7e6", "left", 900);
    const right = r.time !== null ? formatTime(r.time) : `+${(r.gapSeg / 24).toFixed(1)}s`;
    text(ctx, right, VIEW_W / 2 + 272, y, 25, "rgba(255,247,230,0.9)", "right", 800);
  });
  const b = RESTART_BUTTON_RECT;
  const btnGrad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  btnGrad.addColorStop(0, "#ffb35c");
  btnGrad.addColorStop(1, "#f27059");
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 18);
  ctx.fill();
  text(ctx, "RACE AGAIN (R)", VIEW_W / 2, b.y + b.h / 2 + 1, 28, "#2a1230", "center", 900);
}

export function renderHud(ctx, state, opts = {}) {
  if (state.phase === "menu") {
    drawMenu(ctx, state);
    return;
  }
  if (state.phase === "finished") {
    drawResults(ctx, state);
    return;
  }
  drawTopPanels(ctx, state, opts);
  drawItemSlot(ctx, state);
  drawMinimap(ctx, state);
  drawSpeedometer(ctx, state);
  if (state.phase === "countdown") drawCountdown(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === "paused") drawPause(ctx);
  // Item pickup toast under the slot.
  if (state.itemFlash && state.phase === "racing") {
    const meta = ITEMS[state.itemFlash.id];
    if (meta) {
      text(ctx, meta.name, VIEW_W / 2, 148, 25, shade(meta.color, 0.35), "center", 900);
    }
  }
}
