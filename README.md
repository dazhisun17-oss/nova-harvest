# Nova Harvest

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/dazhisun17-oss/nova-harvest/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/dazhisun17-oss/nova-harvest/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original neon arcade game for the make.fun "best arcade game" bounty.
You pilot the last harvester drone of the Aurora Reef: collect the falling
sun-motes to fill each wave's quota, chain them into combos, and dodge the
void shards — fallers, chasers that hunt you, and splitters that break apart
mid-flight. Grab shield, magnet and slow-time orbs to survive the later
waves. Three lives, a rising quota, and a game-over screen with your final
score.

## How to play

- **Move:** Arrow keys / WASD, or steer with the mouse.
- **Start / restart:** Space, Enter, or click.
- **Pause:** P or Esc. **Mute:** M.
- Collect sun-motes (gold orbs) to fill the quota bar; every 5 in a row
  without a hit raises the score multiplier, up to x5.
- One touch of a void shard costs a life (a shield orb absorbs one hit).
- Clearing a wave pays a bonus and raises the quota, the fall speed and the
  shard rate. From wave 3 chasers appear; from wave 5 splitters appear.

## The screen

Score at the top centre with the quota bar beneath it, lives as hearts in
the top-left corner, the wave number in the top-right corner, active
power-ups and the best score along the bottom, and a game-over panel with
the final score, wave reached and best score.

## Run it

Static files only — no build step, no network requests, no libraries:

```sh
# serve game/ with any static server, then open it in desktop Chrome
python3 -m http.server --directory game 8080
```

Or use the kit's `serve.ts` pattern (`node serve.ts` in a checkout that has
one). `?seed=N` fixes the falling pattern; `?shot=start|play|wave|end`
stages a screenshot scene instead of running the loop.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with `buildDossier` from the vendored make.fun
library (`vendor/makefun-game.ts`, the kit's copy, unchanged).

## Layout

- `game/index.html` — the page; the canvas and the status line.
- `game/src/config.js` — tuning numbers, palette, wave quotas.
- `game/src/random.js` — seeded RNG (mulberry32).
- `game/src/input.js` — keyboard and mouse input.
- `game/src/audio.js` — synthesised WebAudio sound effects, no audio files.
- `game/src/world.js` — the simulation: motes, shards, waves, combos,
  power-ups, particles, collisions.
- `game/src/render.js` — canvas drawing: starfield, sprites, HUD, screens.
- `game/src/shots.js` — screenshot scenes, driven by an autopilot.
- `game/src/main.js` — boot, the fixed-step loop, screen flow.
- `screenshots/` — 1-start, 2-play, 3-wave, 4-end (real renders).
- `main.ts`, `vendor/makefun-game.ts` — the hand-in program.
