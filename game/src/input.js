// Keyboard + mouse input. Produces a plain input snapshot each frame and
// one-shot action flags (start / pause / restart / mute / use item) that
// main.js consumes. Mouse movement gives gentle steering; clicks hit the
// HUD buttons and the item slot.

import { VIEW_H, VIEW_W } from "./config.js";
import {
  ITEM_SLOT_RECT, MUTE_BUTTON_RECT, PAUSE_BUTTON_RECT, RESTART_BUTTON_RECT, START_BUTTON_RECT,
} from "./render-hud.js";

const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ShiftLeft: "drift", ShiftRight: "drift",
};

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export class Input {
  constructor(canvas) {
    this.keys = { left: false, right: false, up: false, down: false, drift: false };
    this.actions = { start: false, pause: false, restart: false, mute: false, useItem: false };
    this.mouseSteer = null;
    this.mouseSeenAt = -Infinity;
    this.canvas = canvas;
    this.attach();
  }

  attach() {
    if (typeof window === "undefined" || !this.canvas) return;
    window.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      const mapped = KEYMAP[e.code];
      if (mapped) this.keys[mapped] = true;
      if (e.code === "Space") this.actions.useItem = true;
      if (e.code === "Enter") this.actions.start = true;
      if (e.code === "KeyP" || e.code === "Escape") this.actions.pause = true;
      if (e.code === "KeyR") this.actions.restart = true;
      if (e.code === "KeyM") this.actions.mute = true;
    });
    window.addEventListener("keyup", (e) => {
      const mapped = KEYMAP[e.code];
      if (mapped) this.keys[mapped] = false;
    });
    window.addEventListener("blur", () => {
      for (const k of Object.keys(this.keys)) this.keys[k] = false;
    });

    const toGameCoords = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
        y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
      };
    };
    this.canvas.addEventListener("mousemove", (e) => {
      const { x } = toGameCoords(e);
      this.mouseSteer = (x / VIEW_W - 0.5) * 2.1;
      this.mouseSeenAt = performance.now();
    });
    this.canvas.addEventListener("mousedown", (e) => {
      const { x, y } = toGameCoords(e);
      if (inside(START_BUTTON_RECT, x, y)) this.actions.start = true;
      else if (inside(RESTART_BUTTON_RECT, x, y)) this.actions.restart = true;
      else if (inside(ITEM_SLOT_RECT, x, y)) this.actions.useItem = true;
      else if (inside(PAUSE_BUTTON_RECT, x, y)) this.actions.pause = true;
      else if (inside(MUTE_BUTTON_RECT, x, y)) this.actions.mute = true;
    });
    // Touch: left/right halves steer, tap top uses item.
    this.canvas.addEventListener("touchstart", (e) => {
      const touch = e.touches[0];
      const { x, y } = toGameCoords(touch);
      if (inside(START_BUTTON_RECT, x, y)) this.actions.start = true;
      else if (y < VIEW_H * 0.3) this.actions.useItem = true;
      else {
        this.mouseSteer = (x / VIEW_W - 0.5) * 2.1;
        this.mouseSeenAt = performance.now();
        this.keys.up = true;
      }
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener("touchend", () => {
      this.keys.up = false;
    });
  }

  // Snapshot for updateRace; consumes one-shot actions.
  snapshot(nowMs) {
    const mouseFresh = nowMs - this.mouseSeenAt < 2600;
    const snap = {
      left: this.keys.left,
      right: this.keys.right,
      up: this.keys.up,
      down: this.keys.down,
      drift: this.keys.drift,
      useItem: this.actions.useItem,
      mouseSteer: mouseFresh && !this.keys.left && !this.keys.right ? this.mouseSteer : null,
    };
    this.actions.useItem = false;
    return snap;
  }

  takeActions() {
    const a = { ...this.actions };
    this.actions.start = false;
    this.actions.pause = false;
    this.actions.restart = false;
    this.actions.mute = false;
    return a;
  }
}
