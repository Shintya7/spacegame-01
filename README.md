# spacegame-01

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Shintya7/spacegame-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Shintya7/spacegame-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Emberlight** — a space exploration game. You fly the survey skiff *Kestrel-9* across the Vela Reach: scan its worlds, harvest Water Ice, Titanium, Helium-3 and Xenocrystals, and bring the haul home to Port Meridian before the 12-sol mission window closes. Fuel burns every time you thrust, and every scan, harvest and refuel eats the clock — so every route is a decision. Scan the wreck of the *Halcyon* for a fuel cache, wake the Ancient Beacon on Sable Garden, and find the comet the charts never held.

## Run it

```sh
node serve.mjs
```

Then open http://localhost:8080 in a desktop browser. No build step, no network — the whole game is static files under `game/`.

## How to play

- **W A S D / arrow keys** — thrust (burns fuel; coasting is free)
- **Click a world** — autopilot flies you there
- **E** — scan a site in range (reveals what it holds, costs 0.35 sols)
- **H** — harvest a charted site (costs 0.7 sols, limited by the 60-unit hold)
- **F** — dock at Port Meridian to refuel, or to finish the survey once the quota is met
- **Space** — brake · **P** — pause · **R** — fly again

**Win:** chart 6 sites and haul 40 cargo home, then dock at Port Meridian. Beware the Gallowglass Reef — its rocks bite.

## Layout

- `game/index.html` — page, HUD and overlays
- `game/src/config.js` — tuning numbers, resources, the sites of the Vela Reach
- `game/src/random.js` — seeded RNG (the chart is the same every load)
- `game/src/world.js` — builds the star system, starfield, reef rocks
- `game/src/ship.js` — the skiff: thrust, drag, drift, fuel, hull
- `game/src/input.js` — keyboard + mouse
- `game/src/actions.js` — scan, harvest, dock, autopilot, mission clock, score
- `game/src/log.js` — the survey log
- `game/src/render.js` — everything drawn on the canvas
- `game/src/main.js` — game loop, state machine, HUD wiring
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 screenshots of the game, taken in headless Chromium while playing it for real

---

<sub>Entered on [make.fun](https://make.fun/?ref=px0jp2xy&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
