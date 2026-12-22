// Lantern Drift GP — shared constants, roster, and tiny math helpers.
// Everything visual is procedural canvas art; there are no external assets.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200; // world units per track segment (projection only)
export const ROAD_HALF = 2000; // world units from road centre to each edge
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 0.84;
export const CAMERA_BACK = 5; // segments the camera sits behind the player kart
export const DRAW_SEGMENTS = 78;

export const TOTAL_LAPS = 3;
export const MAX_SPEED = 27; // segments per second
export const BOOST_SPEED = 36.5;
export const OFFROAD_SPEED = 11;
export const SAND_SPEED = 19.5; // shortcut surface: slower, but a shorter line
export const SHORTCUT_GAIN = 1.48; // distance multiplier while on the sand cut

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (a, b, t) => a + (b - a) * (t * t * (3 - 2 * t));

// Deterministic RNG so item grants and AI flavour never depend on Math.random.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. amt in [-1, 1].
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    r = Math.round(r * (1 + amt));
    g = Math.round(g * (1 + amt));
    b = Math.round(b * (1 + amt));
  }
  return `rgb(${r},${g},${b})`;
}

// Eight racers. Index 0 is the player; the rest are AI rivals.
export const RACERS = [
  { name: "YOU", color: "#ffcf3f", helmet: "#e63946", number: 7 },
  { name: "Mika", color: "#ef476f", helmet: "#ffd166", number: 3 },
  { name: "Ren", color: "#118ab2", helmet: "#f1fa8c", number: 5 },
  { name: "Sora", color: "#06d6a0", helmet: "#073b4c", number: 9 },
  { name: "Bimo", color: "#9b5de5", helmet: "#fee440", number: 4 },
  { name: "Lila", color: "#f15bb5", helmet: "#00f5d4", number: 8 },
  { name: "Taro", color: "#fb8500", helmet: "#023047", number: 6 },
  { name: "Nara", color: "#4cc9f0", helmet: "#7209b7", number: 2 },
];

// Item catalogue. `icon` is drawn procedurally in render-hud / items.
export const ITEMS = {
  ember: { id: "ember", name: "Ember Boost", color: "#ff7b00", blurb: "Flame burst of speed" },
  ink: { id: "ink", name: "Ink Splash", color: "#3a0ca3", blurb: "Nearest rival ahead spins" },
  bubble: { id: "bubble", name: "Bubble Shield", color: "#48cae4", blurb: "Blocks one hazard" },
  oil: { id: "oil", name: "Oil Lantern", color: "#2b2d42", blurb: "Slick dropped behind you" },
};

export const ITEM_WEIGHTS = [
  ["ember", 0.38],
  ["ink", 0.62],
  ["bubble", 0.82],
  ["oil", 1.0],
];

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.-";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}
