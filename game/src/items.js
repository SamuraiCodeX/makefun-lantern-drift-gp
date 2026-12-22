// Item logic: granting, using, and the hazards items leave behind.
// Effects are applied to the shared race state; sounds are queued as events
// for main.js / audio.js to play, so this module stays DOM-free.

import { ITEM_WEIGHTS, clamp } from "./config.js";

export function grantRandomItem(state) {
  const roll = state.rng();
  for (const [id, ceiling] of ITEM_WEIGHTS) {
    if (roll <= ceiling) return id;
  }
  return "ember";
}

// Shortest signed distance from a to b along the loop, in segments.
export function loopDelta(track, from, to) {
  let d = (to - from) % track.length;
  if (d > track.length / 2) d -= track.length;
  if (d < -track.length / 2) d += track.length;
  return d;
}

export function usePlayerItem(state) {
  const p = state.player;
  if (!p.item || state.phase !== "racing") return false;
  const id = p.item;
  p.item = null;
  state.events.push(`item-${id}`);
  state.itemFlash = { id, timer: 1.4 };

  if (id === "ember") {
    p.boostTimer = Math.max(p.boostTimer, 2.3);
    state.events.push("boost");
  } else if (id === "bubble") {
    p.shieldTimer = 9;
  } else if (id === "oil") {
    state.slicks.push({ dist: p.dist - 2.2, x: p.x, age: 0, owner: 0 });
  } else if (id === "ink") {
    // Nearest rival ahead within striking range takes the splash.
    let best = null;
    let bestGap = Infinity;
    for (const rival of state.rivals) {
      const gap = rival.dist - p.dist;
      if (gap > 0 && gap < 34 && gap < bestGap) {
        best = rival;
        bestGap = gap;
      }
    }
    if (best) {
      best.spinTimer = 1.7;
      best.inkTimer = 1.7;
      state.inkTarget = { rival: best, timer: 0.55 };
      state.events.push("splash");
    } else {
      state.inkTarget = null; // whiffed into the dusk; item is still spent
    }
  }
  return true;
}

// Player collects a lantern box by driving through it with an empty slot.
export function checkItemPickups(state) {
  const p = state.player;
  for (const box of state.boxes) {
    if (!box.active) continue;
    const gap = loopDelta(state.track, p.dist, box.seg);
    if (Math.abs(gap) < 1.1 && Math.abs(p.x - box.offset) < 0.42) {
      box.active = false;
      box.respawn = 9;
      if (!p.item) {
        p.item = grantRandomItem(state);
        state.events.push("pickup");
        state.itemFlash = { id: p.item, timer: 1.4 };
      } else {
        state.events.push("pickup-full");
      }
    }
  }
}

export function updateBoxes(state, dt) {
  for (const box of state.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
    }
  }
}

// Oil slicks: rivals (and, on a later lap, the player) spin on contact
// unless a bubble shield absorbs it.
export function updateSlicks(state, dt) {
  const p = state.player;
  for (const slick of state.slicks) slick.age += dt;
  state.slicks = state.slicks.filter((s) => s.age < 26);

  for (const slick of state.slicks) {
    for (const rival of state.rivals) {
      if (rival.spinTimer > 0) continue;
      const gap = loopDelta(state.track, rival.dist, slick.dist);
      if (Math.abs(gap) < 1.0 && Math.abs(rival.x - slick.x) < 0.4) {
        rival.spinTimer = 1.6;
        state.events.push("rival-spin");
      }
    }
    if (slick.owner === 0 && slick.age < 4) continue; // grace for the dropper
    if (p.spinTimer > 0) continue;
    const gap = loopDelta(state.track, p.dist, slick.dist);
    if (Math.abs(gap) < 1.0 && Math.abs(p.x - slick.x) < 0.4) {
      if (p.shieldTimer > 0) {
        p.shieldTimer = 0;
        slick.age = 999; // consumed by the shield pop
        state.events.push("shield-pop");
      } else {
        p.spinTimer = 1.5;
        state.events.push("player-spin");
      }
    }
  }
}

export function clampLane(x) {
  return clamp(x, -2.3, 2.3);
}
