// Track definition: a winding lakeside circuit at dusk.
// Segments carry a curve value (how hard the road bends) and a world height
// (hills). Item-box rows, lantern gates, and the sand shortcut are placed by
// segment index so physics and rendering share one source of truth.

import { easeInOut } from "./config.js";

function buildSegments() {
  const segments = [];
  let y = 0;

  function addSegment(curve, segY) {
    segments.push({ index: segments.length, curve, y: segY });
  }

  // One road section: ease the curve in, hold it, ease it out, while the
  // height climbs (or falls) by `dy` across the whole section.
  function addRoad(enter, hold, leave, curve, dy) {
    const startY = y;
    const endY = y + dy;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(curve * (n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(curve * (1 - n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
    y = endY;
  }

  addRoad(10, 8, 7, 0, 0); // start/finish straight        0-24
  addRoad(10, 10, 10, 2, 650); // gentle right, climbing   25-54
  addRoad(12, 12, 11, -3, -650); // left sweep down        55-89
  addRoad(8, 6, 6, 0, 0); // lakeside straight            90-109
  addRoad(14, 14, 12, 5, 950); // lantern hairpin right    110-149
  addRoad(12, 12, 11, -2.5, -350); // flowing left         150-184
  addRoad(10, 8, 7, 0, 0); // boat-watch straight          185-209
  addRoad(14, 14, 12, 3.5, -600); // right bend + shortcut 210-249
  addRoad(12, 12, 11, -4, 550); // pine left               250-284
  addRoad(8, 6, 6, 0, 0); // short straight               285-304
  addRoad(10, 10, 10, 2, -550); // right, dropping         305-334
  addRoad(12, 12, 11, -3, 0); // final left                 335-369
  addRoad(12, 10, 8, 0, 0); // run to the line             370-399

  return segments; // exactly 400 segments, height returns to 0
}

// Rows of floating lantern item boxes: [segment, [lane offsets in road halves]]
const ITEM_ROWS = [
  [40, [-0.55, 0, 0.55]],
  [98, [-0.5, 0.5]],
  [168, [-0.55, 0, 0.55]],
  [262, [-0.55, 0, 0.55]],
  [318, [-0.5, 0.5]],
  [382, [-0.55, 0, 0.55]],
];

// Sand shortcut cutting the inside (right side) of the 210-249 right bend.
export const SHORTCUT = { start: 216, end: 246, side: 1 };

// Lantern gates straddling the road (start gate is the big one).
export const GATES = [0, 150, 300];

export function buildTrack() {
  const segments = buildSegments();
  const itemBoxes = [];
  for (const [seg, offsets] of ITEM_ROWS) {
    for (const offset of offsets) {
      itemBoxes.push({ seg, offset, active: true, respawn: 0 });
    }
  }
  return {
    segments,
    length: segments.length, // in segments
    itemBoxes,
    shortcut: SHORTCUT,
    gates: new Set(GATES),
    minimap: buildMinimapPoints(),
  };
}

export function segmentAt(track, distance) {
  const n = track.length;
  const idx = ((Math.floor(distance) % n) + n) % n;
  return track.segments[idx];
}

export function isOnShortcut(track, distance, x) {
  const idx = ((Math.floor(distance) % track.length) + track.length) % track.length;
  const s = track.shortcut;
  return idx >= s.start && idx <= s.end && x * s.side > 1.02 && x * s.side < 2.0;
}

// Schematic closed loop for the minimap. A radius-modulated ring reads as a
// circuit map and always closes, unlike integrating the curve values.
function buildMinimapPoints() {
  const points = [];
  const steps = 160;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = 1 + 0.26 * Math.sin(3 * t + 0.7) + 0.14 * Math.cos(5 * t) + 0.1 * Math.sin(2 * t - 1.2);
    points.push({ x: Math.cos(t) * r, y: Math.sin(t) * r * 0.78 });
  }
  return points;
}

export function minimapPoint(track, distance) {
  const frac = (((distance % track.length) + track.length) % track.length) / track.length;
  const pts = track.minimap;
  const f = frac * pts.length;
  const i = Math.floor(f) % pts.length;
  const j = (i + 1) % pts.length;
  const t = f - Math.floor(f);
  return { x: pts[i].x + (pts[j].x - pts[i].x) * t, y: pts[i].y + (pts[j].y - pts[i].y) * t };
}
