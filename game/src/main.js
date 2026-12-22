// Lantern Drift GP — game loop and state machine.
// renderFrame(ctx, state, opts) draws one frame and is reused verbatim by
// the Node screenshot renderer, so screenshots show the real game.

import { MAX_SPEED, VIEW_H, VIEW_W } from "./config.js";
import { createRaceState, startCountdown, updateRace } from "./karts.js";
import { renderWorld } from "./render-world.js";
import { renderHud } from "./render-hud.js";
import { GameAudio } from "./audio.js";
import { Input } from "./input.js";

export function renderFrame(ctx, state, opts = {}) {
  renderWorld(ctx, state);
  renderHud(ctx, state, opts);
}

function boot() {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  let state = createRaceState();
  const audio = new GameAudio();
  const input = new Input(canvas);
  let muted = false;

  function reset(toCountdown) {
    const seed = 20261222 + Math.floor(Math.random() * 100000);
    state = createRaceState(seed);
    if (toCountdown) startCountdown(state);
  }

  window.addEventListener("pointerdown", () => audio.unlock(), { once: false });
  window.addEventListener("keydown", () => audio.unlock());

  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;

    const actions = input.takeActions();
    if (actions.mute) {
      muted = !muted;
      audio.setMuted(muted);
    }
    if (actions.start && state.phase === "menu") {
      audio.unlock();
      startCountdown(state);
    }
    if (actions.restart && state.phase !== "menu") {
      audio.unlock();
      reset(true);
    }
    if (actions.pause) {
      if (state.phase === "racing") state.phase = "paused";
      else if (state.phase === "paused") state.phase = "racing";
    }

    if (state.phase !== "paused") {
      accumulator += dt;
      let firstStep = true;
      while (accumulator >= STEP) {
        // One-shot inputs (item use) only apply to the first sub-step.
        const snap = input.snapshot(now);
        if (!firstStep) snap.useItem = false;
        updateRace(state, STEP, snap);
        accumulator -= STEP;
        firstStep = false;
      }
    } else {
      input.snapshot(now); // drain one-shots while paused
    }

    for (const event of state.events.splice(0)) audio.play(event);
    audio.updateEngine(
      state.player.speed / MAX_SPEED,
      state.phase === "racing" || state.phase === "countdown",
      state.drift.active,
    );

    renderFrame(ctx, state, { muted });
  }
  requestAnimationFrame(frame);
}

if (typeof document !== "undefined") {
  boot();
}
