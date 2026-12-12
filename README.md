# Lumen Cartographer

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/seriwinda24-del/lumen-cartographer/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/seriwinda24-del/lumen-cartographer/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A lantern maze in eight charts, built for the make.fun
[best maze game bounty](https://make.fun/c/best-maze-game-20261212-1200).

You are the mapmaker. Your lantern inks the parchment **automap** as you walk
the moonlit labyrinth — find the glowing moon-gate **EXIT** before par runs out.

- **WASD / arrow keys** move; **click a corridor** to walk the charted route there
- **Brass keys** (hidden in dead ends) open **locked shortcut gates**
- **Ink vials** in dead ends pay 150 — wrong turns pay, if you survive them
- **Braziers** (stand beside one, press **E**) chart a whole neighbourhood at once
- **Violet shades** hunt you through the corridors: a touch steals 8 seconds
- **H** moon-thread hint · **R** instant restart · **P** pause · **M** mute
- Every run is **timed and counted**: time, steps, score, keys, ink and % charted
- Eight charts grow from 17×15 to 32×29, with more loops, locks and shades

## Play

Static files, no build step, no network: serve `game/` with any static server,
or run `node serve.ts` and open http://localhost:8080 in desktop Chrome.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via `vendor/makefun-game.ts`.

## Layout

- `game/src/maze-gen.js` — labyrinth generation, gates, keys, braziers, shades
- `game/src/pathfind.js` — corridor routes for click-to-walk and hunting
- `game/src/render-maze.js` — lantern-lit labyrinth and vector sprites
- `game/src/render-panel.js` — parchment automap, brass meters, cards
- `game/src/main.js` — state, movement, scoring, main loop
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/config.js`, `game/src/rng.js`

MIT licensed. Original idea, art, names and sounds; no libraries.
