# Sky Courier · 云霄信使

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/leoyu-lili1/sky-courier-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/leoyu-lili1/sky-courier-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Sky Courier · 云霄信使** is an original single-player flight game: fly a
little courier plane down a river valley, thread glowing rings, slalom a
mountain pass, and land gently on an island runway to deliver the mail.
Everything — terrain, sky, aircraft, instruments and sounds — is drawn and
synthesised in code. No images, no audio files, no network requests.

## How it plays

- **Three missions, one sortie:** ① 河谷信环 — 6 rings over the river valley;
  ② 山口回环 — 6 rings slaloming the mountain pass; ③ 岛屿降落 — land on the
  island runway. Each mission pays a time bonus against its par time.
- **Fly it like a plane:** throttle sets speed, pitch trades speed for
  altitude, banking turns the nose. Drop below stall speed and the wing gives
  up; burn fuel with the throttle and mind the gauge.
- **Landings are scored:** a gentle, slow, centre-line touchdown pays up to
  300 points and refuels the plane. A hard landing bends the airframe; a
  crash, a mountain, or an empty tank ends the run.
- **Instruments that are flown, not drawn:** airspeed, altitude, heading
  compass, artificial horizon, throttle and fuel gauges, a live minimap and a
  target arrow that points at the next ring or the runway.

## Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ (W / S) | Pitch up / down |
| ← / → (A / D) | Bank left / right |
| Shift / Ctrl (or + / −) | Throttle up / down |
| Space | Airbrake |
| Mouse | Nudge the stick toward the pointer |
| P | Pause · M mute · R restart · Enter confirm |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.

## Files

| File | Job |
| --- | --- |
| `game/index.html` | Page shell: canvas + module entry |
| `game/src/main.js` | Fixed-step loop, input merging, staged shots |
| `game/src/config.js` | Tuning numbers, missions, colours |
| `game/src/state.js` | Screens, missions, score, event handling |
| `game/src/physics.js` | Flight model, fuel, rings, landings, crashes |
| `game/src/world.js` | Terrain, river, town, runway, placed features |
| `game/src/render.js` | Chase-view 3D renderer + code-drawn plane |
| `game/src/hud.js` | Instruments, minimap, target arrow, screens |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/audio.js` | Synthesised engine, wind, chimes (WebAudio) |
| `game/src/random.js` | Seeded RNG + math helpers |
| `game/src/shots.js` | Deterministic staged states for screenshots |
| `main.ts` | Hand-in program (builds `dossier.json`) |
| `serve.ts` | Tiny static server for `game/` |
| `vendor/makefun-game.ts` | make.fun dossier library (kit copy, unchanged) |
