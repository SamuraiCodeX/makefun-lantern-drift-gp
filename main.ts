// Lantern Drift GP — Kart Racing at Dusk
// Entrypoint for the make.fun kart racer bounty entry.
//
// What this does, in order:
//   1. Copies game/ and screenshots/ (sitting next to this file) into
//      MAKEFUN_OUTPUT_DIR (default /output).
//   2. Validates the screenshots before copying: 3-4 jpg/png files,
//      each at most 262144 bytes.
//   3. Builds dossier.json via buildDossier from ./vendor/makefun-game.ts
//      and writes it into the output directory.
//
// Node standard library only. Deterministic: directory entries are
// processed in sorted order and nothing depends on time or randomness.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier } from "./vendor/makefun-game.ts";

const TITLE = "Lantern Drift GP — Kart Racing at Dusk";

// Caps handed to buildDossier. These mirror the bounty limits.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

const MAX_SCREENSHOT_BYTES = CAPS.screenshots.max_bytes;
const MIN_SCREENSHOTS = 3;
const MAX_SCREENSHOTS = CAPS.screenshots.max;
const SCREENSHOT_EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);

function fail(message: string): never {
  console.error(`[${TITLE}] ERROR: ${message}`);
  process.exit(1);
}

// Recursively count regular files under a directory (for the summary log).
function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      total += countFiles(join(dir, entry.name));
    } else if (entry.isFile()) {
      total += 1;
    }
  }
  return total;
}

// Check that screenshots/ holds 3-4 jpg/png images, each within the size cap.
// Returns the sorted list of screenshot file names.
function validateScreenshots(screenshotsDir: string): string[] {
  const names = readdirSync(screenshotsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();

  const images = names.filter((name) =>
    SCREENSHOT_EXTENSIONS.has(extname(name).toLowerCase()),
  );

  const others = names.filter((name) => !images.includes(name));
  if (others.length > 0) {
    fail(
      `screenshots/ contains non-image file(s): ${others.join(", ")}. ` +
        "Only .jpg/.jpeg/.png screenshots are allowed.",
    );
  }

  if (images.length < MIN_SCREENSHOTS || images.length > MAX_SCREENSHOTS) {
    fail(
      `screenshots/ must contain ${MIN_SCREENSHOTS}-${MAX_SCREENSHOTS} images, ` +
        `found ${images.length}.`,
    );
  }

  for (const name of images) {
    const size = statSync(join(screenshotsDir, name)).size;
    if (size > MAX_SCREENSHOT_BYTES) {
      fail(
        `screenshot ${name} is ${size} bytes, over the ` +
          `${MAX_SCREENSHOT_BYTES}-byte limit.`,
      );
    }
    if (size === 0) {
      fail(`screenshot ${name} is empty (0 bytes).`);
    }
  }

  return images;
}

async function main(): Promise<void> {
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const gameDir = join(repoDir, "game");
  const screenshotsDir = join(repoDir, "screenshots");
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    fail(`game/ directory not found next to main.ts (looked in ${gameDir}).`);
  }
  if (!existsSync(screenshotsDir) || !statSync(screenshotsDir).isDirectory()) {
    fail(
      `screenshots/ directory not found next to main.ts (looked in ${screenshotsDir}).`,
    );
  }

  const screenshots = validateScreenshots(screenshotsDir);

  // The first screenshot (sorted order) is the cover shown in listings.
  // It must be a JPEG so the cover renders everywhere, and it gets its
  // own log line so a missing/oversized cover is obvious in run output.
  const cover = screenshots[0];
  if (!cover.toLowerCase().endsWith(".jpg") && !cover.toLowerCase().endsWith(".jpeg")) {
    fail(`cover screenshot ${cover} must be a .jpg file.`);
  }
  const coverBytes = statSync(join(screenshotsDir, cover)).size;
  console.log(
    `[${TITLE}] cover screenshot: ${cover} (${coverBytes} bytes, ` +
      `limit ${MAX_SCREENSHOT_BYTES}).`,
  );

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, "game"), { recursive: true });
  cpSync(screenshotsDir, join(outputDir, "screenshots"), { recursive: true });

  // buildDossier may return a string, a Uint8Array, or a plain object
  // (possibly via a promise); normalize all three into file contents.
  const dossier = await buildDossier(outputDir, CAPS);
  let dossierText: string;
  if (typeof dossier === "string") {
    dossierText = dossier;
  } else if (dossier instanceof Uint8Array) {
    dossierText = new TextDecoder().decode(dossier);
  } else if (dossier !== null && typeof dossier === "object") {
    dossierText = JSON.stringify(dossier, null, 2);
  } else {
    fail(`buildDossier returned an unexpected value: ${String(dossier)}`);
  }

  if (dossierText.trim().length === 0) {
    fail("buildDossier produced an empty dossier; refusing to write dossier.json.");
  }

  writeFileSync(join(outputDir, "dossier.json"), dossierText, "utf8");

  const gameFiles = countFiles(join(outputDir, "game"));
  console.log(
    `[${TITLE}] copied game/ (${gameFiles} file(s)) and ` +
      `screenshots/ (${screenshots.length} image(s): ${screenshots.join(", ")}) ` +
      `to ${outputDir}; wrote dossier.json (${Buffer.byteLength(dossierText, "utf8")} bytes).`,
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  fail(message);
});
