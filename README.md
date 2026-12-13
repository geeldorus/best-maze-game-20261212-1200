# Lanternwick — The Twelve Doors

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/geeldorus/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/geeldorus/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
New to make.fun? Join with my referral: https://make.fun/r/wrkfr1gn

Guide **Wren**, lantern-keeper of Lanternwick, through twelve mazes under the
hill — the Ember Hedge, the Tide Cisterns, the Glasshouse and the Star Vault —
plus the endless **Seed Garden**, where any seed grows a new maze.

## What is in the maze

- **12 named mazes** across 4 themed worlds, each teaching then combining a
  system, plus a seeded endless mode (same seed, same maze).
- **Named wardens** — Bram the bramble bear, Sluice the eel, Vesper the moth,
  Noctua the owl — with readable states over their heads: patrolling,
  alerted `?`, chasing `!`, searching, sleeping `Z`, frozen, stunned. Their
  moods genuinely change the chase; a catch knocks you back toward the entrance.
- **21 named pickups** (102 placed across the twelve mazes): brass/silver/moon/star keys gating matching doors,
  star shards the exit wants, lantern oil, hourglasses, ember hearts, chalk,
  exit compass, bark shield, veil cloak, frost bell, wall hammer, return
  rune, map ink, shard magnet, sun seeds — and swift boots, bright wick and
  deep satchel upgrades kept between mazes.
- **Interlocking systems**: a lantern clock that burns down, steps counted
  against par, fog of war with a parchment map that fills as you walk, thorn /
  snare / ember traps, timed portcullis gates, dimmable lantern, dash and
  soft-walk, click-to-path movement.
- **Progression**: level select with 3-star ratings and best time/steps,
  12 medals, saved progress, a ghost replay of your best run to race, and a
  local best-time board for the Seed Garden.

## Controls

- **WASD / arrows** walk · **click** a corridor to path there · swipe on touch
- **Shift** dash (loud) · **C** walk soft · **F** dim/brighten the lantern
- **Space** use tool · **Q/E** choose tool
- **P** pause · **R** restart · **M** mute · **Esc** menu

Every run is timed and counted: elapsed clock, lantern time left, steps
against par, shards, score and hearts are always on the top bar, and the
parchment map fills in as you explore. The side panel carries the progress
fractions (stars, medals, doors lit, shards, doors and tools this run) and
prices the standing choice — hunt the remaining shards or bank the exit —
from the engine's own scoring, while a totals strip along the bottom sums
the game's content (mazes, cells, doors, traps, gates, pickups, wardens,
medals) straight from the level and item tables.

## Running it

The game is static files under `game/` with no build step and no network
request — serve the folder with any static HTTP server and open `index.html`.
All art is drawn in code on a canvas; all sound is WebAudio synthesis.

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/`
to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
`buildDossier` from the kit's `vendor/makefun-game.ts`, copied unchanged.

## Layout

- `game/src/data-levels.js` — the twelve mazes and four worlds
- `game/src/data-items.js` — pickups, wardens, states, medals
- `game/src/maze-gen.js` — seeded generation, doors/keys placed solvably
- `game/src/engine.js` — movement, warden AI, traps, tools, win/lose
- `game/src/render-maze.js` / `render-hud.js` / `render-screens.js` — drawing
- `game/src/audio-synth.js` — synthesized music and effects
- `game/src/input-controls.js` — keyboard, mouse, touch
- `game/src/state.js` — saved stars, bests, ghosts, medals, upgrades
- `game/src/shot-scenes.js` — the `?shot=` scenes the screenshots render

MIT licensed; see `LICENSE`.
