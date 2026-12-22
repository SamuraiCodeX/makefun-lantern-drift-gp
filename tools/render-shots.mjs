// Render the four store screenshots with the game's own render code.
// Usage: npm install @napi-rs/canvas in /tmp/kart-shots, then
//   node tools/render-shots.mjs
// Output: ../screenshots/*.jpg at 1280x720, each at most 240 KB.

import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { renderFrame } from "../game/src/main.js";
import { SHOTS } from "../game/src/shots.js";

const requireFromTmp = createRequire("/tmp/kart-shots/package.json");
const { createCanvas } = requireFromTmp("@napi-rs/canvas");

const MAX_BYTES = 240 * 1024;
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
mkdirSync(outDir, { recursive: true });

for (const shot of SHOTS) {
  const canvas = createCanvas(1280, 720);
  const ctx = canvas.getContext("2d");
  renderFrame(ctx, shot.make(), { muted: false });

  let quality = 90;
  let buffer = canvas.encodeSync("jpeg", quality);
  while (buffer.length > MAX_BYTES && quality > 40) {
    quality -= 6;
    buffer = canvas.encodeSync("jpeg", quality);
  }
  if (buffer.length > MAX_BYTES) {
    throw new Error(`${shot.file} is ${buffer.length} bytes even at quality ${quality}`);
  }
  writeFileSync(join(outDir, shot.file), buffer);
  console.log(`${shot.file}: ${buffer.length} bytes (jpeg quality ${quality})`);
}
