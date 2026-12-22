// World rendering: dusk sky, lake, pine hills, pseudo-3D road, lantern
// posts and gates, item boxes, oil slicks, and every kart on track.
// renderWorld(ctx, state) is pure canvas 2D — browser and Node alike.

import {
  CAMERA_BACK, CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_SEGMENTS, ROAD_HALF,
  SEG_LEN, VIEW_H, VIEW_W, clamp, lerp, shade,
} from "./config.js";
import { drawKart } from "./render-karts.js";

const HORIZON = 336;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

// Project the segments ahead of the camera. Each entry describes one
// segment's near edge on screen; the far edge is the next entry.
export function computeProjections(state) {
  const track = state.track;
  const p = state.player;
  const camDist = p.dist - CAMERA_BACK;
  const baseIndex = ((Math.floor(camDist) % track.length) + track.length) % track.length;
  const basePercent = camDist - Math.floor(camDist);
  const playerSeg = track.segments[((Math.floor(p.dist) % track.length) + track.length) % track.length];
  const nextSeg = track.segments[(playerSeg.index + 1) % track.length];
  const playerY = lerp(playerSeg.y, nextSeg.y, p.dist - Math.floor(p.dist));
  const camY = playerY + CAMERA_HEIGHT;
  const camX = p.x * ROAD_HALF * 0.82;

  const entries = [];
  let x = 0;
  let dx = -(track.segments[baseIndex].curve * basePercent);
  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = track.segments[(baseIndex + n) % track.length];
    const dzSeg = n - basePercent; // segments from camera to this near edge
    const dzWorld = Math.max(0.35, dzSeg) * SEG_LEN;
    const scale = CAMERA_DEPTH / dzWorld;
    const worldX = x;
    x += dx;
    dx += seg.curve;
    entries.push({
      seg,
      index: seg.index,
      dzSeg,
      scale,
      cx: VIEW_W / 2 + scale * (worldX - camX) * (VIEW_W / 2),
      cy: VIEW_H / 2 - scale * (seg.y - camY) * (VIEW_H / 2),
      half: scale * ROAD_HALF * (VIEW_W / 2),
      worldX,
      y: seg.y,
    });
  }
  return { entries, camDist, camX, camY };
}

// Screen position for any track distance / lane offset, by interpolating
// between projected segment edges. Returns null when behind/too far.
export function projectAt(state, proj, dist, laneX) {
  const track = state.track;
  let dz = (dist - proj.camDist) % track.length;
  if (dz < -track.length / 2) dz += track.length;
  if (dz > track.length / 2) dz -= track.length;
  if (dz < 0.6 || dz > DRAW_SEGMENTS - 2) return null;
  const { entries } = proj;
  // entries[i].dzSeg increases by 1 each step starting near 0.
  const f = dz - entries[0].dzSeg;
  const i = clamp(Math.floor(f), 0, entries.length - 2);
  const t = clamp(f - i, 0, 1);
  const a = entries[i];
  const b = entries[i + 1];
  const scale = lerp(a.scale, b.scale, t);
  return {
    dz,
    scale,
    x: lerp(a.cx, b.cx, t) + laneX * lerp(a.half, b.half, t),
    y: lerp(a.cy, b.cy, t),
    half: lerp(a.half, b.half, t),
  };
}

function drawSky(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 90);
  grad.addColorStop(0, "#1b1040");
  grad.addColorStop(0.38, "#4a1e63");
  grad.addColorStop(0.66, "#a63d63");
  grad.addColorStop(0.88, "#f27059");
  grad.addColorStop(1, "#ffb35c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, HORIZON + 90);

  // Early stars up top.
  ctx.fillStyle = "rgba(255,246,220,0.8)";
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3 + 41) % VIEW_W;
    const sy = (i * 67.7) % 170;
    const r = 0.8 + ((i * 29) % 10) / 7;
    ctx.globalAlpha = 0.25 + ((i * 13) % 10) / 14;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Low sun with a warm halo, drifting slightly against the bends.
  const sunX = VIEW_W * 0.5 - (state.bgOffset % 240) * 0.55;
  const sunY = HORIZON - 46;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, "rgba(255,214,140,0.85)");
  halo.addColorStop(0.35, "rgba(255,150,90,0.38)");
  halo.addColorStop(1, "rgba(255,120,90,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 270, sunY - 270, 540, 540);
  ctx.fillStyle = "#ffe3a3";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(242,112,89,0.55)";
  ctx.fillRect(sunX - 54, sunY + 16, 108, 5);
  ctx.fillRect(sunX - 54, sunY + 30, 108, 7);

  drawHillLayer(ctx, state, 0.35, HORIZON - 6, 92, "#3d2058", 11);
  drawHillLayer(ctx, state, 0.7, HORIZON + 4, 58, "#2a1747", 23);

  // Lake band catching the last light, with lantern boats.
  const lake = ctx.createLinearGradient(0, HORIZON, 0, HORIZON + 96);
  lake.addColorStop(0, "#e8765a");
  lake.addColorStop(0.3, "#8e4468");
  lake.addColorStop(1, "#33204f");
  ctx.fillStyle = lake;
  ctx.fillRect(0, HORIZON, VIEW_W, 110);
  ctx.strokeStyle = "rgba(255,205,140,0.5)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const lx = ((i * 211.7 - state.bgOffset * 2.2) % (VIEW_W + 160) + VIEW_W + 160) % (VIEW_W + 160) - 80;
    const ly = HORIZON + 12 + ((i * 37) % 74);
    const len = 22 + ((i * 53) % 46);
    ctx.globalAlpha = 0.18 + ((i * 7) % 10) / 22;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + len, ly);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 331 + 120 - state.bgOffset * 1.4) % (VIEW_W + 240) + VIEW_W + 240) % (VIEW_W + 240) - 120;
    drawBoat(ctx, bx, HORIZON + 34 + (i % 3) * 22, 0.8 + (i % 3) * 0.24, state.animTime + i * 1.7);
  }
}

function drawHillLayer(ctx, state, parallax, baseY, amp, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 4);
  const off = state.bgOffset * parallax;
  for (let x = 0; x <= VIEW_W; x += 32) {
    const t = (x + off) / 190;
    const y = baseY - amp * (0.45 + 0.3 * Math.sin(t * 1.7 + seed) + 0.25 * Math.sin(t * 4.3 + seed * 2));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, baseY + 4);
  ctx.closePath();
  ctx.fill();
  // Pine silhouettes along the ridge.
  ctx.fillStyle = color;
  for (let i = 0; i < 26; i++) {
    const px = ((i * 149.3 - off) % (VIEW_W + 60) + VIEW_W + 60) % (VIEW_W + 60) - 30;
    const t = (px + off) / 190;
    const py = baseY - amp * (0.45 + 0.3 * Math.sin(t * 1.7 + seed) + 0.25 * Math.sin(t * 4.3 + seed * 2));
    const s = 10 + ((i * 31 + seed) % 14);
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.7);
    ctx.lineTo(px - s * 0.5, py);
    ctx.lineTo(px + s * 0.5, py);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBoat(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.4) * 1.6);
  ctx.scale(s, s);
  ctx.fillStyle = "#1d1236";
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(34, 0);
  ctx.lineTo(24, 10);
  ctx.lineTo(-24, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-2, -26, 3, 26);
  // Glowing lantern on the mast.
  const glow = ctx.createRadialGradient(0, -30, 1, 0, -30, 26);
  glow.addColorStop(0, "rgba(255,196,96,0.95)");
  glow.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-28, -58, 56, 56);
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.ellipse(0, -30, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoad(ctx, state, proj) {
  const { entries } = proj;
  const shortcut = state.track.shortcut;
  // Far to near so nearer asphalt paints over the distance.
  for (let n = entries.length - 2; n >= 0; n--) {
    const a = entries[n];
    const b = entries[n + 1];
    if (a.cy <= b.cy && n > 4) continue; // hidden behind a crest
    const band = Math.floor(a.index / 3) % 2 === 0;
    // Ground: dusk meadow either side of the circuit.
    ctx.fillStyle = band ? "#274036" : "#2d4a3a";
    ctx.fillRect(0, b.cy, VIEW_W, Math.max(1, a.cy - b.cy + 1));

    const rumble = band ? "#e63946" : "#fdf6e3";
    const r1 = a.half * 1.14;
    const r2 = b.half * 1.14;
    poly(ctx, a.cx - r1, a.cy, a.cx + r1, a.cy, b.cx + r2, b.cy, b.cx - r2, b.cy, rumble);

    // Sand shortcut apron on the inside of the big right bend.
    if (a.index >= shortcut.start && a.index <= shortcut.end) {
      poly(
        ctx,
        a.cx + a.half * 1.02, a.cy, a.cx + a.half * 2.02, a.cy,
        b.cx + b.half * 2.02, b.cy, b.cx + b.half * 1.02, b.cy,
        band ? "#d9a45b" : "#dfae63",
      );
      poly(
        ctx,
        a.cx + a.half * 1.98, a.cy, a.cx + a.half * 2.06, a.cy,
        b.cx + b.half * 2.06, b.cy, b.cx + b.half * 1.98, b.cy,
        "#8a5a2b",
      );
    }

    const asphalt = band ? "#3c3f52" : "#43465c";
    poly(ctx, a.cx - a.half, a.cy, a.cx + a.half, a.cy, b.cx + b.half, b.cy, b.cx - b.half, b.cy, asphalt);

    // Edge lines.
    const ew1 = Math.max(1, a.half * 0.035);
    const ew2 = Math.max(1, b.half * 0.035);
    poly(ctx, a.cx - a.half, a.cy, a.cx - a.half + ew1, a.cy, b.cx - b.half + ew2, b.cy, b.cx - b.half, b.cy, "#f4ead2");
    poly(ctx, a.cx + a.half - ew1, a.cy, a.cx + a.half, a.cy, b.cx + b.half, b.cy, b.cx + b.half - ew2, b.cy, "#f4ead2");

    // Centre dashes.
    if (Math.floor(a.index / 2) % 2 === 0) {
      const lw1 = Math.max(1, a.half * 0.028);
      const lw2 = Math.max(1, b.half * 0.028);
      poly(ctx, a.cx - lw1, a.cy, a.cx + lw1, a.cy, b.cx + lw2, b.cy, b.cx - lw2, b.cy, "#ffd98a");
      for (const lane of [-0.5, 0.5]) {
        poly(
          ctx,
          a.cx + lane * a.half - lw1 * 0.7, a.cy, a.cx + lane * a.half + lw1 * 0.7, a.cy,
          b.cx + lane * b.half + lw2 * 0.7, b.cy, b.cx + lane * b.half - lw2 * 0.7, b.cy,
          "rgba(244,234,210,0.55)",
        );
      }
    }

    // Chequered start/finish strip.
    if (a.index === 0 || a.index === 1) {
      const rows = 2;
      const cols = 10;
      for (let r = 0; r < rows; r++) {
        const yA = lerp(a.cy, b.cy, r / rows);
        const yB = lerp(a.cy, b.cy, (r + 1) / rows);
        const cxA = lerp(a.cx, b.cx, r / rows);
        const cxB = lerp(a.cx, b.cx, (r + 1) / rows);
        const hA = lerp(a.half, b.half, r / rows);
        const hB = lerp(a.half, b.half, (r + 1) / rows);
        for (let c = 0; c < cols; c++) {
          const f0 = -1 + (2 * c) / cols;
          const f1 = -1 + (2 * (c + 1)) / cols;
          const color = (c + r + a.index) % 2 === 0 ? "#14141f" : "#fdf6e3";
          poly(ctx, cxA + f0 * hA, yA, cxA + f1 * hA, yA, cxB + f1 * hB, yB, cxB + f0 * hB, yB, color);
        }
      }
    }
  }
}

function drawLanternPost(ctx, x, y, size, t, phase) {
  const poleH = size * 1.55;
  ctx.strokeStyle = "#241a38";
  ctx.lineWidth = Math.max(1.2, size * 0.07);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - poleH);
  ctx.stroke();
  const ly = y - poleH - size * 0.22;
  const flicker = 0.9 + 0.1 * Math.sin(t * 7 + phase);
  const glow = ctx.createRadialGradient(x, ly, 1, x, ly, size * 1.15 * flicker);
  glow.addColorStop(0, "rgba(255,205,110,0.85)");
  glow.addColorStop(0.4, "rgba(255,160,70,0.32)");
  glow.addColorStop(1, "rgba(255,140,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - size * 1.2, ly - size * 1.2, size * 2.4, size * 2.4);
  // Paper lantern body with ribs.
  ctx.fillStyle = "#ffcf87";
  ctx.beginPath();
  ctx.ellipse(x, ly, size * 0.34, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(160,80,30,0.65)";
  ctx.lineWidth = Math.max(0.8, size * 0.03);
  for (const f of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, ly, Math.max(1, size * 0.34 * Math.abs(Math.cos(f * 1.4))), size * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#7a3b1e";
  ctx.fillRect(x - size * 0.16, ly - size * 0.5, size * 0.32, size * 0.1);
  ctx.fillRect(x - size * 0.16, ly + size * 0.4, size * 0.32, size * 0.1);
}

function drawPine(ctx, x, y, size) {
  ctx.fillStyle = "#1c2b26";
  ctx.fillRect(x - size * 0.045, y - size * 0.32, size * 0.09, size * 0.32);
  const tiers = [[0.52, 0.28], [0.42, 0.58], [0.3, 0.88]];
  for (const [wHalf, base] of tiers) {
    ctx.fillStyle = "#17352b";
    ctx.beginPath();
    ctx.moveTo(x, y - size * (base + 0.55));
    ctx.lineTo(x - size * wHalf, y - size * base);
    ctx.lineTo(x + size * wHalf, y - size * base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGate(ctx, entry, isStart, t) {
  const { cx, cy, half } = entry;
  if (half < 26) return;
  const pillarX = half * 1.22;
  const topY = cy - half * 1.02;
  const pw = Math.max(3, half * 0.09);
  // Pillars.
  for (const s of [-1, 1]) {
    const grad = ctx.createLinearGradient(cx + s * pillarX - pw, 0, cx + s * pillarX + pw, 0);
    grad.addColorStop(0, "#5e2a3c");
    grad.addColorStop(0.5, "#8e3b4f");
    grad.addColorStop(1, "#4a2130");
    ctx.fillStyle = grad;
    ctx.fillRect(cx + s * pillarX - pw / 2, topY, pw, cy - topY);
    ctx.fillStyle = "#2e1a2e";
    ctx.fillRect(cx + s * pillarX - pw * 0.85, cy - half * 0.05, pw * 1.7, half * 0.05);
  }
  // Double beam (torii-inspired, original colours).
  ctx.fillStyle = "#7c3049";
  const beamH = Math.max(3, half * 0.11);
  ctx.fillRect(cx - pillarX - pw * 1.5, topY - beamH, (pillarX + pw * 1.5) * 2, beamH);
  ctx.fillStyle = "#93395a";
  ctx.fillRect(cx - pillarX - pw, topY + beamH * 1.5, (pillarX + pw) * 2, beamH * 0.7);
  // Hanging lantern string.
  const n = 7;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const lx = lerp(cx - pillarX, cx + pillarX, f);
    const sag = Math.sin(f * Math.PI) * half * 0.1;
    const ly = topY + beamH * 2.3 + sag;
    ctx.strokeStyle = "rgba(20,12,30,0.7)";
    ctx.lineWidth = Math.max(1, half * 0.008);
    ctx.beginPath();
    ctx.moveTo(lx, topY + beamH * 2.2 + sag * 0.4);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    const ls = Math.max(2.5, half * 0.052);
    const glow = ctx.createRadialGradient(lx, ly + ls, 1, lx, ly + ls, ls * 2.6);
    glow.addColorStop(0, "rgba(255,205,110,0.9)");
    glow.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - ls * 2.6, ly - ls * 1.6, ls * 5.2, ls * 5.2);
    ctx.fillStyle = i % 2 ? "#ffb35c" : "#ff8f6b";
    ctx.beginPath();
    ctx.ellipse(lx, ly + ls, ls * 0.72, ls * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isStart && half > 90) {
    // Chequered banner on the start gate.
    const bw = pillarX * 1.15;
    const bh = half * 0.17;
    const bx = cx - bw / 2;
    const by = topY - beamH - bh - 2;
    const cols = 12;
    const rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (c + r) % 2 ? "#14141f" : "#fdf6e3";
        ctx.fillRect(bx + (c * bw) / cols, by + (r * bh) / rows, bw / cols + 1, bh / rows + 1);
      }
    }
    ctx.strokeStyle = "rgba(10,8,30,0.6)";
    ctx.strokeRect(bx, by, bw, bh);
  }
}

function drawItemBox(ctx, x, y, size, t, phase) {
  const bob = Math.sin(t * 3.2 + phase) * size * 0.14;
  const cy = y - size * 0.85 + bob;
  const squash = 0.86 + 0.14 * Math.cos(t * 2.6 + phase);
  ctx.save();
  ctx.translate(x, cy);
  ctx.scale(squash, 1);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 1.25);
  glow.addColorStop(0, "rgba(255,210,110,0.75)");
  glow.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-size * 1.3, -size * 1.3, size * 2.6, size * 2.6);
  const grad = ctx.createLinearGradient(0, -size * 0.55, 0, size * 0.55);
  grad.addColorStop(0, "#ffe29a");
  grad.addColorStop(0.5, "#ffb35c");
  grad.addColorStop(1, "#f27059");
  ctx.fillStyle = grad;
  const s = size * 0.55;
  ctx.beginPath();
  ctx.roundRect(-s, -s, s * 2, s * 2, size * 0.16);
  ctx.fill();
  ctx.strokeStyle = "rgba(122,59,30,0.85)";
  ctx.lineWidth = Math.max(1.2, size * 0.045);
  ctx.stroke();
  // Lantern glyph + question spark.
  ctx.fillStyle = "#fff3d6";
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.2, size * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(160,80,30,0.8)";
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.1, size * 0.27, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.2, 0);
  ctx.lineTo(size * 0.2, 0);
  ctx.stroke();
  ctx.fillStyle = "#7a3b1e";
  ctx.fillRect(-size * 0.1, -size * 0.36, size * 0.2, size * 0.09);
  ctx.fillRect(-size * 0.1, size * 0.27, size * 0.2, size * 0.09);
  ctx.restore();
  // Ground shadow.
  ctx.fillStyle = "rgba(8,6,24,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y, size * 0.42, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawShortcutSign(ctx, x, y, size) {
  ctx.strokeStyle = "#3a2a1a";
  ctx.lineWidth = Math.max(1.5, size * 0.07);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - size * 0.9);
  ctx.stroke();
  ctx.fillStyle = "#fdf6e3";
  ctx.beginPath();
  ctx.roundRect(x - size * 0.55, y - size * 1.55, size * 1.1, size * 0.68, size * 0.1);
  ctx.fill();
  ctx.strokeStyle = "#8a5a2b";
  ctx.lineWidth = Math.max(1.2, size * 0.05);
  ctx.stroke();
  // Double chevron pointing onto the sand.
  ctx.strokeStyle = "#e63946";
  ctx.lineWidth = Math.max(2, size * 0.11);
  ctx.lineCap = "round";
  for (const off of [-0.22, 0.08]) {
    ctx.beginPath();
    ctx.moveTo(x + off * size, y - size * 1.42);
    ctx.lineTo(x + (off + 0.26) * size, y - size * 1.21);
    ctx.lineTo(x + off * size, y - size * 1.0);
    ctx.stroke();
  }
}

function drawRoadside(ctx, state, proj) {
  const { entries } = proj;
  const shortcut = state.track.shortcut;
  // Far to near so nearer posts overlap farther ones.
  for (let n = entries.length - 2; n >= 0; n--) {
    const e = entries[n];
    if (e.half < 9) continue;
    if (state.track.gates.has(e.index)) drawGate(ctx, e, e.index === 0, state.animTime);
    if (e.index % 4 === 0) {
      const size = e.half * 0.16;
      drawLanternPost(ctx, e.cx - e.half * 1.32, e.cy, size, state.animTime, e.index);
      drawLanternPost(ctx, e.cx + e.half * 1.32, e.cy, size, state.animTime, e.index + 2);
    }
    if (e.index % 7 === 3) {
      const side = Math.floor(e.index / 7) % 2 === 0 ? -1 : 1;
      drawPine(ctx, e.cx + side * e.half * (1.85 + ((e.index * 13) % 10) / 14), e.cy, Math.min(205, e.half * 0.85));
    }
    if (e.index >= shortcut.start - 6 && e.index <= shortcut.end && e.index % 8 === 2 && e.half < 640) {
      drawShortcutSign(ctx, e.cx + e.half * 1.12, e.cy, Math.min(64, Math.max(8, e.half * 0.3)));
    }
  }
}

function drawSlicks(ctx, state, proj) {
  for (const slick of state.slicks) {
    const pos = projectAt(state, proj, slick.dist, slick.x);
    if (!pos) continue;
    const w = pos.half * 0.34;
    ctx.fillStyle = "rgba(16,14,34,0.88)";
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, w, w * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(120,90,200,0.5)";
    ctx.beginPath();
    ctx.ellipse(pos.x - w * 0.3, pos.y - w * 0.05, w * 0.4, w * 0.09, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,190,100,0.55)";
    ctx.beginPath();
    ctx.ellipse(pos.x + w * 0.34, pos.y + w * 0.04, w * 0.22, w * 0.05, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoxes(ctx, state, proj) {
  const sorted = [...state.boxes]
    .filter((b) => b.active)
    .map((b) => ({ box: b, pos: projectAt(state, proj, b.seg + 0.5, b.offset) }))
    .filter((d) => d.pos)
    .sort((a, b) => b.pos.dz - a.pos.dz);
  for (const { box, pos } of sorted) {
    drawItemBox(ctx, pos.x, pos.y, Math.max(7, pos.half * 0.185), state.animTime, box.seg + box.offset * 3);
  }
}

function drawRivals(ctx, state, proj) {
  const drawn = [];
  for (const rival of state.rivals) {
    const pos = projectAt(state, proj, rival.dist, rival.x);
    if (!pos || pos.dz < 1.2) continue;
    drawn.push({ rival, pos });
  }
  drawn.sort((a, b) => b.pos.dz - a.pos.dz);
  for (const { rival, pos } of drawn) {
    // Kart width ~0.38 of road half-width at that depth.
    const width = clamp(pos.half * 0.42, 8, 430);
    drawKart(ctx, pos.x, pos.y + width * 0.04, width, rival, {
      time: state.animTime,
      boost: rival.boostTimer > 0,
      spin: rival.spinTimer > 0 ? rival.steerVisual : 0,
      tilt: rival.spinTimer > 0 ? 0 : rival.steerVisual * 0.35,
      ink: rival.inkTimer > 0,
      name: rival.name,
    });
  }
}

function drawInkArc(ctx, state, proj) {
  if (!state.inkTarget) return;
  const target = state.inkTarget.rival;
  const pos = projectAt(state, proj, target.dist, target.x);
  if (!pos) return;
  const p = state.player;
  const startX = VIEW_W / 2 + p.x * 120;
  const startY = 600;
  const t = 1 - state.inkTarget.timer / 0.55;
  const cx = lerp(startX, pos.x, 0.5);
  const cy = Math.min(startY, pos.y) - 190;
  const x = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * cx + t * t * pos.x;
  const y = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * cy + t * t * (pos.y - pos.half * 0.3);
  ctx.fillStyle = "rgba(38,16,84,0.92)";
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(150,120,255,0.8)";
  ctx.beginPath();
  ctx.arc(x - 5, y - 6, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const x = VIEW_W / 2 + p.x * 193;
  const width = 308;
  drawKart(ctx, x, VIEW_H - 14, width, p, {
    time: state.animTime,
    boost: p.boostTimer > 0,
    shield: p.shieldTimer > 0,
    spin: p.spinTimer > 0 ? p.steerVisual : 0,
    tilt: p.spinTimer > 0 ? 0 : p.steerVisual * 0.42,
  });
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    if (pt.kind === "smoke") ctx.fillStyle = `rgba(226,220,235,${0.34 * a})`;
    else if (pt.kind === "spark") ctx.fillStyle = `rgba(255,196,64,${0.95 * a})`;
    else if (pt.kind === "flame") ctx.fillStyle = `rgba(255,130,40,${0.75 * a})`;
    else ctx.fillStyle = ["#ffcf3f", "#ef476f", "#06d6a0", "#4cc9f0"][Math.abs(Math.floor(pt.x)) % 4];
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (pt.kind === "smoke" ? 1.5 - a * 0.5 : pt.kind === "confetti" ? 0.55 : pt.kind === "flame" ? 0.6 * a : a), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderWorld(ctx, state) {
  const proj = computeProjections(state);
  drawSky(ctx, state);
  drawRoad(ctx, state, proj);
  drawSlicks(ctx, state, proj);
  drawRoadside(ctx, state, proj);
  drawBoxes(ctx, state, proj);
  drawRivals(ctx, state, proj);
  drawInkArc(ctx, state, proj);
  drawPlayer(ctx, state);
  drawParticles(ctx, state);
  // Warm dusk vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, "rgba(20,8,40,0)");
  vig.addColorStop(1, "rgba(20,8,40,0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  return proj;
}
