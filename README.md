# Lantern Drift GP — Kart Racing at Dusk

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/SamuraiCodeX/makefun-lantern-drift-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/SamuraiCodeX/makefun-lantern-drift-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A pseudo-3D chase-view kart racer on a lantern-lit lakeside circuit at dusk.
Eight karts, three laps, one hairpin under the lantern gate — and a sandy
shortcut that is shorter, slower, and very tempting.

Race seven AI rivals (Mika, Ren, Sora, Bimo, Lila, Taro, Nara) who brake for
bends, wander between lanes, boost on straights, and spin out when they hit
your hazards. Drift through corners to charge a boost, grab floating lantern
item boxes, and be first across the chequered line after lap 3.

## Items

- **Ember Boost** — a burst of flame speed.
- **Ink Splash** — the nearest rival ahead spins out in a splat of ink.
- **Bubble Shield** — blocks one hazard (watch it pop).
- **Oil Lantern** — drops a glossy slick behind you for followers to find.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Drive and steer |
| Mouse move | Gentle steering |
| Shift + steer | Drift — release for a boost burst |
| Space / click item slot | Use item |
| P | Pause |
| R | Restart |
| M | Mute |
| Enter / click START RACE | Start |

## How to run

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then visit http://localhost:8080
```

No build step, no dependencies, no network calls. All art is procedural
canvas drawing and all sound is synthesized WebAudio (engine hum, pickup
chimes, boost whoosh, crashes, countdown beeps).

## Tech

- Vanilla JavaScript ES modules, one job per file under `game/src/`:
  `config.js` (constants/roster), `track.js` (segments, shortcut, minimap),
  `karts.js` (player physics + AI), `items.js`, `render-world.js`
  (sky/lake/road/lanterns), `render-karts.js`, `render-hud.js`,
  `audio.js`, `input.js`, `shots.js` (deterministic screenshot poses),
  `main.js` (loop + state machine).
- Pseudo-3D road projection with hills, curves, rumble strips, lantern
  gates, pine hills, and lantern boats on the lake.
- `tools/render-shots.mjs` renders the store screenshots with the game's own
  `renderFrame` via `@napi-rs/canvas`, so screenshots are real gameplay.
- `main.ts` is the make.fun entrypoint: it copies `game/` and
  `screenshots/` to the output directory and builds the dossier.
