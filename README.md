# Skyweave

Fly an unpowered glider through a chain of mountain gates. The three courses introduce longer routes, narrower targets and stronger crosswinds.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=skyweave&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=skyweave) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![Alpine gliding through thermal currents and mountain gates](docs/preview.webp)

## Try it

1. Pick Stillwater Bay and use **Pilot demo** to see the line. Press **C** or **Take control** to fly a section yourself. Return control to the instructor with C.
2. Choose **Take off** for a scored flight. Use arrow keys, WASD or the touch controls. Use the teal thermals to climb. Press **P** to pause.
3. Cross at least 70% of the rings. Near-centre passes and uninterrupted streaks earn extra points. Save a finished run as JSON and replay it.

4. After a flight, choose a numbered gate to practise. **Flight school** also lets you begin directly at any of the 38 gates.

[Flight school and verification notes](docs/flight-school.md) · [Mountain conditions](docs/wind.webp) · [Phone controls](docs/practice.webp)

## How it works

- `src/flight.ts` steps the flight at 60 Hz. Gate crossings are interpolated between samples. The same code evaluates a replay on the server.
- `src/scene.js` projects the simulation into a Three.js scene. The mountains and valley are generated for the route.
- `src/models.js` builds the glider, navigation beacons and balloons from vertex-coloured geometry.
- `tests/` exercises route completion, input validation and model construction.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`. WebGL 2 is required for the full terrain. A simple 2D instrument view is available if WebGL cannot initialise. The client includes the [Three.js](https://threejs.org/) license and [Chakra Petch](assets/fonts/chakra-petch-OFL.txt) by the Chakra Petch Project Authors under SIL OFL 1.1.

Use `npx playwright install chromium` and `npm run test:browser` for the four interactive scenarios. `CHANNEL=msedge` uses an existing Edge installation. `QA_BASE` selects a hosted portfolio origin instead of the local test server.

## Verification service

The local server accepts JSON at `POST /api/lab`. The portfolio mounts the same handler at `POST /api/sky`. The handler receives a course index and an input string (`course`, `keys`) and recomputes the score, ring count and elapsed ticks. Requests over 32 KiB are rejected. The handler keeps no account, database or replay archive. Static-only hosting leaves the client functional without server confirmation.

## Scope

Arcade flight with simplified lift and drag. Replays check consistency with the simulation. A valid replay cannot prove that a human flew it. Personal bests live in the current browser.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
