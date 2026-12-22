// Race state plus kart physics: player driving (steer / drift / boost),
// seven AI rivals that genuinely race, collisions, laps, and finishing.

import {
  BOOST_SPEED, MAX_SPEED, OFFROAD_SPEED, RACERS, SAND_SPEED, SHORTCUT_GAIN,
  TOTAL_LAPS, clamp, lerp, mulberry32,
} from "./config.js";
import { buildTrack, isOnShortcut, segmentAt } from "./track.js";
import { checkItemPickups, clampLane, updateBoxes, updateSlicks, usePlayerItem } from "./items.js";

// Starting grid: two columns, four rows, just behind the start line.
// Player starts 5th so there is a field to hunt down.
const GRID = [
  { dist: -7.5, x: -0.45 }, // player
  { dist: -1.5, x: -0.45 },
  { dist: -1.5, x: 0.45 },
  { dist: -3.5, x: -0.45 },
  { dist: -3.5, x: 0.45 },
  { dist: -5.5, x: -0.45 },
  { dist: -5.5, x: 0.45 },
  { dist: -7.5, x: 0.45 },
];

export function createRaceState(seed = 20261222) {
  const track = buildTrack();
  const rng = mulberry32(seed);
  const racers = RACERS.map((meta, i) => ({
    index: i,
    name: meta.name,
    color: meta.color,
    helmet: meta.helmet,
    number: meta.number,
    dist: GRID[i].dist,
    x: GRID[i].x,
    speed: 0,
    // AI pace varies per rival; the fastest are catchable with items/drift.
    topSpeed: i === 0 ? MAX_SPEED : 22.6 + rng() * 3.4,
    lanePhase: rng() * Math.PI * 2,
    laneFreq: 0.25 + rng() * 0.3,
    spinTimer: 0,
    inkTimer: 0,
    boostTimer: 0,
    boostCooldown: 6 + rng() * 14,
    shieldTimer: 0,
    item: null,
    finished: false,
    finishTime: null,
    steerVisual: 0,
  }));

  return {
    track,
    rng,
    phase: "menu", // menu -> countdown -> racing <-> paused -> finished
    time: 0, // race clock (starts at GO)
    animTime: 0, // always advances, drives bobbing / flicker
    countdown: 3.999,
    lastCountBeep: 4,
    player: racers[0],
    rivals: racers.slice(1),
    racers,
    boxes: track.itemBoxes.map((b) => ({ ...b })),
    slicks: [],
    particles: [],
    events: [],
    position: 5,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    drift: { active: false, charge: 0, dir: 0 },
    bgOffset: 0,
    itemFlash: null,
    inkTarget: null,
    banner: null, // { text, timer }
    results: null,
    crashCooldown: 0,
  };
}

export function startCountdown(state) {
  state.phase = "countdown";
  state.countdown = 3.999;
  state.lastCountBeep = 4;
}

function racePosition(state) {
  const p = state.player;
  let pos = 1;
  for (const rival of state.rivals) {
    if (rival.dist > p.dist) pos++;
  }
  return pos;
}

function spawnParticles(state, kind, count) {
  // Screen-space puffs around the player kart (bottom centre of the view).
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    state.particles.push({
      kind,
      x: 640 + state.player.x * 120 + (state.rng() - 0.5) * 190,
      y: 668 + (state.rng() - 0.5) * 26,
      vx: Math.cos(a) * (30 + state.rng() * 90),
      vy: -20 - state.rng() * 70,
      life: 0.45 + state.rng() * 0.5,
      maxLife: 0.95,
      size: 7 + state.rng() * 15,
    });
  }
}

function updatePlayer(state, dt, input) {
  const p = state.player;
  const track = state.track;
  const seg = segmentAt(track, p.dist);
  const speedRatio = p.speed / MAX_SPEED;
  const onRoad = Math.abs(p.x) <= 1.02;
  const onShortcut = isOnShortcut(track, p.dist, p.x);

  if (input.useItem) usePlayerItem(state);

  // Steering: keyboard wins; mouse gives a gentle target lane.
  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;
  const driftHeld = input.drift && steer !== 0 && p.speed > MAX_SPEED * 0.42 && p.spinTimer <= 0;

  if (p.spinTimer > 0) {
    p.spinTimer -= dt;
    p.speed = Math.max(4, p.speed - 26 * dt);
    p.steerVisual += dt * 11;
  } else {
    const steerPower = state.drift.active ? 2.5 : 1.75;
    if (steer !== 0) {
      p.x += steer * steerPower * dt * (0.35 + speedRatio * 0.85);
      p.steerVisual = lerp(p.steerVisual, steer * (state.drift.active ? 0.62 : 0.34), dt * 9);
    } else if (input.mouseSteer !== null && input.mouseSteer !== undefined) {
      const target = clamp(input.mouseSteer, -1.25, 1.25);
      const delta = target - p.x;
      p.x += clamp(delta, -1.5 * dt, 1.5 * dt) * (0.3 + speedRatio);
      p.steerVisual = lerp(p.steerVisual, clamp(delta * 0.7, -0.4, 0.4), dt * 6);
    } else {
      p.steerVisual = lerp(p.steerVisual, 0, dt * 7);
    }
    // Centrifugal push flings the kart wide in bends.
    p.x -= seg.curve * speedRatio * dt * 0.16;
  }
  p.x = clampLane(p.x);

  // Drift: hold Shift while steering to charge; release for a boost burst.
  if (driftHeld) {
    if (!state.drift.active) {
      state.drift.active = true;
      state.drift.charge = 0;
      state.drift.dir = steer;
    }
    state.drift.charge = Math.min(1.6, state.drift.charge + dt);
    if (state.rng() < 0.75) spawnParticles(state, "smoke", 2);
    if (state.drift.charge > 0.55 && state.rng() < 0.5) spawnParticles(state, "spark", 1);
  } else if (state.drift.active) {
    if (state.drift.charge > 0.45) {
      p.boostTimer = Math.max(p.boostTimer, 0.55 + state.drift.charge * 0.75);
      state.events.push("drift-boost");
    }
    state.drift.active = false;
    state.drift.charge = 0;
  }

  // Longitudinal speed.
  let top = MAX_SPEED;
  if (p.boostTimer > 0) {
    p.boostTimer -= dt;
    top = BOOST_SPEED;
    if (state.rng() < 0.8) spawnParticles(state, "flame", 1);
  }
  if (!onRoad && !onShortcut) top = Math.min(top, OFFROAD_SPEED);
  if (onShortcut) top = Math.min(top, p.boostTimer > 0 ? SAND_SPEED + 7 : SAND_SPEED);
  if (state.drift.active) top *= 0.94;

  if (input.up) {
    p.speed += (p.boostTimer > 0 ? 17 : 10.5) * dt;
  } else if (input.down) {
    p.speed -= 24 * dt;
  } else {
    p.speed -= 3.2 * dt; // engine braking / coast
  }
  if (p.speed > top) p.speed = Math.max(top, p.speed - 15 * dt);
  p.speed = clamp(p.speed, 0, BOOST_SPEED);

  const gain = onShortcut ? SHORTCUT_GAIN : 1;
  p.dist += p.speed * gain * dt;
  state.bgOffset += seg.curve * speedRatio * dt * 14;

  if (p.shieldTimer > 0) p.shieldTimer -= dt;
}

function updateRival(state, rival, dt) {
  const track = state.track;
  const ahead = segmentAt(track, rival.dist + 9);
  let top = rival.topSpeed;
  // Brake a little for hard bends, like a real driver.
  top *= 1 - Math.min(0.24, Math.abs(ahead.curve) * 0.045);
  // Gentle rubber-banding keeps the pack in sight without cheating.
  const gap = rival.dist - state.player.dist;
  if (gap < -55) top *= 1.07;
  else if (gap > 70) top *= 0.95;

  rival.boostCooldown -= dt;
  if (rival.boostTimer > 0) {
    rival.boostTimer -= dt;
    top = Math.max(top, MAX_SPEED + 5);
  } else if (rival.boostCooldown <= 0 && rival.spinTimer <= 0 && state.phase === "racing") {
    rival.boostTimer = 1.4;
    rival.boostCooldown = 13 + state.rng() * 16;
  }

  if (rival.spinTimer > 0) {
    rival.spinTimer -= dt;
    rival.speed = Math.max(3.5, rival.speed - 24 * dt);
    rival.steerVisual += dt * 11;
  } else {
    rival.speed += (rival.speed < top ? 8.5 : -13) * dt;
    rival.speed = clamp(rival.speed, 0, MAX_SPEED + 6);
    // Wander between lanes, preferring the inside of the bend ahead.
    const inside = clamp(-ahead.curve * 0.11, -0.55, 0.55);
    const target = clamp(
      inside + Math.sin(state.time * rival.laneFreq + rival.lanePhase) * 0.48,
      -0.78, 0.78,
    );
    const delta = target - rival.x;
    rival.x += clamp(delta, -0.85 * dt, 0.85 * dt);
    rival.steerVisual = lerp(rival.steerVisual, clamp(delta * 1.4, -0.4, 0.4), dt * 5);
  }
  if (rival.inkTimer > 0) rival.inkTimer -= dt;
  rival.dist += rival.speed * dt;

  if (!rival.finished && rival.dist >= TOTAL_LAPS * track.length) {
    rival.finished = true;
    rival.finishTime = state.time;
  }
}

function checkCollisions(state) {
  const p = state.player;
  if (state.crashCooldown > 0) return;
  for (const rival of state.rivals) {
    const gap = rival.dist - p.dist;
    if (Math.abs(gap) < 1.15 && Math.abs(rival.x - p.x) < 0.42) {
      // Shove sideways and scrub speed; nobody teleports.
      const dir = p.x <= rival.x ? -1 : 1;
      p.x = clampLane(p.x + dir * 0.3);
      rival.x = clampLane(rival.x - dir * 0.18);
      if (p.speed > rival.speed) p.speed = Math.max(rival.speed * 0.82, p.speed - 6);
      state.crashCooldown = 0.55;
      state.events.push("crash");
      spawnParticles(state, "spark", 7);
      break;
    }
  }
}

function checkLapAndFinish(state) {
  const p = state.player;
  const trackLen = state.track.length;
  const lap = clamp(Math.floor(p.dist / trackLen) + 1, 1, TOTAL_LAPS);
  if (lap > state.lap) {
    const lapTime = state.time - state.lapStart;
    state.lapTimes.push(lapTime);
    if (state.bestLap === null || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStart = state.time;
    state.lap = lap;
    state.banner = {
      text: lap === TOTAL_LAPS ? "FINAL LAP!" : `LAP ${lap}`,
      timer: 2.0,
    };
    state.events.push("lap");
  }
  if (!p.finished && p.dist >= TOTAL_LAPS * trackLen) {
    p.finished = true;
    p.finishTime = state.time;
    const lapTime = state.time - state.lapStart;
    state.lapTimes.push(lapTime);
    if (state.bestLap === null || lapTime < state.bestLap) state.bestLap = lapTime;
    state.phase = "finished";
    state.banner = { text: "FINISH!", timer: 3 };
    state.events.push("finish");
    state.results = [...state.racers]
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.dist - a.dist;
      })
      .map((r, i) => ({
        place: i + 1,
        name: r.name,
        color: r.color,
        isPlayer: r.index === 0,
        time: r.finished ? r.finishTime : null,
        gapSeg: Math.max(0, p.dist - r.dist),
      }));
    spawnParticles(state, "confetti", 60);
  }
}

const EMPTY_INPUT = { left: false, right: false, up: false, down: false, drift: false, useItem: false, mouseSteer: null };

export function updateRace(state, dt, input = EMPTY_INPUT) {
  state.animTime += dt;
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  if (state.itemFlash) {
    state.itemFlash.timer -= dt;
    if (state.itemFlash.timer <= 0) state.itemFlash = null;
  }
  if (state.inkTarget) {
    state.inkTarget.timer -= dt;
    if (state.inkTarget.timer <= 0) state.inkTarget = null;
  }
  // Particles always settle, even on menu / finish screens.
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.kind === "confetti" ? 130 : -24) * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  if (state.phase === "countdown") {
    state.countdown -= dt;
    const beep = Math.ceil(state.countdown);
    if (beep < state.lastCountBeep && beep >= 1) {
      state.lastCountBeep = beep;
      state.events.push("count");
    }
    // Karts rev on the grid; holding accelerate pre-loads a tiny launch.
    if (state.countdown <= 0) {
      state.phase = "racing";
      state.time = 0;
      state.lapStart = 0;
      state.banner = { text: "GO!", timer: 1.1 };
      state.events.push("go");
    }
    return;
  }

  if (state.phase !== "racing" && state.phase !== "finished") return;

  if (state.phase === "racing") state.time += dt;
  if (state.crashCooldown > 0) state.crashCooldown -= dt;

  if (state.phase === "racing") {
    updatePlayer(state, dt, input);
    for (const rival of state.rivals) updateRival(state, rival, dt);
    checkCollisions(state);
    checkItemPickups(state);
    updateBoxes(state, dt);
    updateSlicks(state, dt);
    state.position = racePosition(state);
    checkLapAndFinish(state);
  } else {
    // Finished: player coasts to a stop under the results panel.
    const p = state.player;
    p.speed = Math.max(0, p.speed - 9 * dt);
    p.dist += p.speed * dt;
    for (const rival of state.rivals) updateRival(state, rival, dt);
  }
}
