// Deterministic screenshot presets. Each returns a real race state posed
// mid-action; tools/render-shots.mjs renders them with the game's own
// renderFrame, so the store screenshots are genuine gameplay frames.

import { createRaceState } from "./karts.js";

function pose(state, { dist, x, speed, lap, time, bestLap, item = null, steer = 0 }) {
  state.phase = "racing";
  state.player.dist = dist;
  state.player.x = x;
  state.player.speed = speed;
  state.player.item = item;
  state.player.steerVisual = steer;
  state.lap = lap;
  state.time = time;
  state.bestLap = bestLap;
  state.animTime = 12.35;
  return state;
}

// rivals: [gapFromPlayer, laneX, extra] in roster order (Mika..Nara).
function placeRivals(state, rivals) {
  rivals.forEach(([gap, x, extra = {}], i) => {
    const rival = state.rivals[i];
    rival.dist = state.player.dist + gap;
    rival.x = x;
    rival.speed = extra.speed ?? 23;
    rival.boostTimer = extra.boost ? 1.2 : 0;
    rival.spinTimer = extra.spin ? 1.1 : 0;
    rival.inkTimer = extra.ink ? 1.1 : 0;
    rival.steerVisual = extra.steer ?? 0;
  });
  state.position = 1 + state.rivals.filter((r) => r.dist > state.player.dist).length;
}

function moveItemRow(state, seg) {
  const offsets = [-0.55, 0, 0.55];
  offsets.forEach((offset, i) => {
    state.boxes[i].seg = seg;
    state.boxes[i].offset = offset;
    state.boxes[i].active = true;
  });
}

function addParticles(state, kind, count, cx, cy, spreadX, spreadY) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996; // golden angle: even, deterministic scatter
    state.particles.push({
      kind,
      x: cx + Math.cos(a) * spreadX * (0.35 + ((i * 37) % 10) / 14),
      y: cy + Math.sin(a) * spreadY * (0.35 + ((i * 53) % 10) / 14),
      vx: 0,
      vy: 0,
      life: 0.8,
      maxLife: 0.95,
      size: 6 + ((i * 29) % 13),
    });
  }
}

// 1 — Cover: drifting the lantern hairpin, rival alongside, item row ahead.
export function shotDriftDuel() {
  const state = createRaceState(101);
  pose(state, {
    dist: 128, x: 0.28, speed: 24.5, lap: 2, time: 47.3, bestLap: 38.2,
    item: "ink", steer: 0.58,
  });
  placeRivals(state, [
    [3.4, -0.58, { steer: 0.4 }], // Mika alongside on the inside
    [9.5, 0.38, { boost: true }], // Ren boosting away ahead
    [17, -0.25, {}], // Sora further up the hill
    [-6, 0.5, {}],
    [-11, -0.4, {}],
    [-16, 0.15, {}],
    [-22, -0.6, {}],
  ]);
  moveItemRow(state, 143);
  state.drift = { active: true, charge: 0.95, dir: 1 };
  state.itemFlash = { id: "ink", timer: 1.2 };
  addParticles(state, "smoke", 16, 660, 672, 150, 30);
  addParticles(state, "spark", 10, 640, 690, 170, 16);
  return state;
}

// 2 — Starting grid under the lantern gate, countdown running.
export function shotStartingGrid() {
  const state = createRaceState(202);
  state.phase = "countdown";
  state.countdown = 1.55;
  state.animTime = 4.2;
  state.player.dist = -11;
  state.player.x = -0.38;
  state.player.speed = 0;
  state.lap = 1;
  state.time = 0;
  placeRivals(state, [
    [9.5, -0.38, {}],
    [9.5, 0.38, {}],
    [7, -0.38, {}],
    [7, 0.38, {}],
    [4.5, -0.38, {}],
    [4.5, 0.38, {}],
    [2.2, 0.34, {}],
  ]);
  state.position = 5;
  return state;
}

// 3 — Ember Boost just picked up, flames lit, sand shortcut signposted ahead.
export function shotEmberBoost() {
  const state = createRaceState(303);
  pose(state, {
    dist: 209, x: 0.42, speed: 33.5, lap: 2, time: 61.4, bestLap: 37.6,
    item: "ember", steer: 0.22,
  });
  state.player.boostTimer = 1.9;
  placeRivals(state, [
    [8.5, -0.32, { steer: 0.3 }],
    [15.5, 0.45, {}],
    [-5, -0.5, {}],
    [23, -0.1, { boost: true }],
    [-10, 0.4, {}],
    [-15, -0.2, {}],
    [-20, 0.6, {}],
  ]);
  moveItemRow(state, 221);
  state.itemFlash = { id: "ember", timer: 1.25 };
  addParticles(state, "flame", 14, 720, 686, 120, 22);
  addParticles(state, "spark", 8, 700, 696, 150, 12);
  return state;
}

// 4 — Photo finish: first across the chequered line, results banner up.
export function shotPhotoFinish() {
  const state = createRaceState(404);
  pose(state, {
    dist: 1200.4, x: 0.12, speed: 26, lap: 3, time: 112.4, bestLap: 36.8,
    item: "bubble", steer: 0.1,
  });
  state.phase = "finished";
  state.player.finished = true;
  state.player.finishTime = 112.4;
  state.player.shieldTimer = 4;
  placeRivals(state, [
    [-1.0, 0.52, { boost: true }],
    [-4.5, -0.58, {}],
    [-9, -0.2, {}],
    [-13, 0.35, {}],
    [-17, -0.6, {}],
    [-21, 0.1, {}],
    [-26, -0.35, {}],
  ]);
  state.position = 1;
  state.results = [
    { place: 1, name: "YOU", color: "#ffcf3f", isPlayer: true, time: 112.4, gapSeg: 0 },
    { place: 2, name: "Mika", color: "#ef476f", isPlayer: false, time: null, gapSeg: 3.2 },
    { place: 3, name: "Ren", color: "#118ab2", isPlayer: false, time: null, gapSeg: 5.5 },
    { place: 4, name: "Sora", color: "#06d6a0", isPlayer: false, time: null, gapSeg: 9 },
    { place: 5, name: "Bimo", color: "#9b5de5", isPlayer: false, time: null, gapSeg: 13 },
    { place: 6, name: "Lila", color: "#f15bb5", isPlayer: false, time: null, gapSeg: 17 },
    { place: 7, name: "Taro", color: "#fb8500", isPlayer: false, time: null, gapSeg: 21 },
    { place: 8, name: "Nara", color: "#4cc9f0", isPlayer: false, time: null, gapSeg: 26 },
  ];
  addParticles(state, "confetti", 80, 640, 170, 580, 160);
  return state;
}

export const SHOTS = [
  { file: "1-drift-duel.jpg", make: shotDriftDuel },
  { file: "2-starting-grid.jpg", make: shotStartingGrid },
  { file: "3-ember-boost.jpg", make: shotEmberBoost },
  { file: "4-photo-finish.jpg", make: shotPhotoFinish },
];
