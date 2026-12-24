# SENJA KELOTOK — 5 beacons, 5 districts, 245 lanterns, 1 floating river market

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/robiyal/best-open-world-game-20261224-0000-entry/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/robiyal/best-open-world-game-20261224-0000-entry/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

A dusk open world on a tropical river. You are the ferryman of a wooden
kelotok — woven canopy, wide caping hat, one gold lantern at the bow —
sailing a floating market of stilt houses and lantern strings. Five harbor
beacons (Dermaga Suar) stand dark across five districts; sail to each one
and its whole district wakes: hundreds of lanterns light, the gold route
on your carved wooden river map redraws to the next beacon, and at 5/5 the
harbor is lit from the mangrove cut to the Muara lighthouse.

## Play

Open `game/index.html` in a desktop browser (static files, fully offline),
or serve the folder:

```sh
node serve.ts        # http://localhost:8080
```

- **W A S D / arrow keys** — throttle and steer, with water inertia and yaw drift
- **Shift** — surge boost (dies at nightfall) · **Space** — ring the boat bell
- **The night front is coming**: a real 4:00 sun countdown (`SUN 3:12` on
  the HUD) rolls a wall of night cloud in from the east, darkening sky,
  fog and water as it crosses. Every beacon you light buys **+25 seconds
  of dusk**; at `NIGHTFALL` the surge dies and only the lanterns guide you.
  The giant HUD number is your live distance in metres to the next beacon
- **E** — step ashore at a beacon pier and walk the market on foot; E again to reboard
- **Drag mouse** — orbit the camera · **wheel** — zoom · **1–4** — chase / close / tilt / aerial views

## The world (every number on the HUD is live game state)

- **5 districts** on one canal network: Pasar Utama (floating market),
  Dermaga Garam (salt pyramids and a waterwheel), Hutan Bakau (misty
  mangrove cut), Jembatan Lonceng (three bell gates), Mercusuar Muara
  (striped lighthouse with a rotating beam, visible from spawn)
- **5 beacons** to light, each waking its district's lantern chain in real time
- **89 stilt houses**, market stalls, crates and barrels along the banks,
  placed by one channel signed-distance field so nothing floats or clips
- **245 hanging lanterns** in catenary strings, plus floating gold route
  lanterns on the water pointing to the next dark beacon
- **8 NPC trade boats** drifting the canals with their own lanterns
- **A carved wooden river map** in the corner: canals, beacon dots, the
  dashed gold route and your boat arrow, drawn from the same centrelines
  the world is built from
- Fresnel water shader with a sunset glitter band and warm pools under the
  nearest lit lanterns; synthesized river audio (water, engine putt, bell,
  pentatonic beacon chime), zero external assets

## Structure

- `game/src/world.js` — districts, canal centrelines, channel field, routes
- `game/src/water.js` — dusk sky dome and the Fresnel canal shader
- `game/src/scene.js` — terrain, stilt houses, bridge, lighthouse, lanterns
- `game/src/boat.js` — hero kelotok, caping ferryman, trade boats, wake foam
- `game/src/hud.js` — HUD strip and the wooden river map
- `game/src/audio.js` — synthesized river sound
- `game/src/main.js` — sailing, beacon loop, on-foot mode, cameras, shots
- `main.ts` — hand-in program: copies `game/` and `screenshots/` out and
  writes `dossier.json` with the vendored make.fun library

Three.js is vendored as a minified build under `game/vendor/`; everything
else is procedural and offline.
