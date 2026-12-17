# VISTA LIVE — Indoor Mobility Digital Twin

**OVERCLOCK 2027 · Domain 5: Healthcare & Assistive Technology · PS-02**

VISTA LIVE is a real-time, 3D indoor mobility simulation that explores how environmental perception, obstacle prediction, route accessibility and non-visual feedback can support safer independent movement for people with visual impairments.

<https://kv-creates.github.io/vista-live/>

> **Demonstration scope:** This repository contains a software simulation. Sensor observations and edge-perception behaviour are simulated; no physical camera, Raspberry Pi, ESP32, ultrasonic sensor or haptic device is connected. The prototype has not been validated in real-world trials and is intended to complement—not replace—a white cane and established orientation-and-mobility skills.

## What the simulation demonstrates

- **Indoor digital twin:** connected indoor spaces with corridors, open areas, furniture, glass, overhead obstructions and floor hazards.
- **Perception loop:** synthetic camera and range-sensor observations feed object tracking and a local occupancy representation.
- **Predictive mobility:** trajectory candidates account for mapped static geometry and perceived moving objects, with clearance checks and obstacle avoidance.
- **Pedestrian behaviour:** route-following agents use local yielding, neighbour avoidance, collision resolution and stuck recovery.
- **Accessibility and safety:** route-clearance estimates, unknown-area warnings, drop-off alerts, graded risk states and simulated audio/haptic cues.
- **Scenario-based evaluation:** repeatable test scenarios and regression tests exercise perception, tracking, planning and safety behaviour.

## Run locally

Requirements: **Node.js 22** and npm.

```bash
git clone https://github.com/kv-creates/vista-live.git
cd vista-live
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Verify the project

```bash
npm run test:run   # Run the Vitest regression suite
npm run build      # TypeScript project build and Vite production bundle
```

Optional engineering utilities:

```bash
npm run benchmarks
npm run generate:diagrams
npm run generate:reports
```

## GitHub Pages deployment

Deployment is automated through GitHub Actions:

1. **CI** runs on pushes and pull requests targeting `main` or `master`. It installs dependencies, runs tests and builds the app.
2. **Deploy to GitHub Pages** runs after a push to `main` (or via manual workflow dispatch), builds the production bundle and publishes `dist/`.
3. In the repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

The deploy workflow supplies `VITE_BASE_PATH=/<repository-name>/`, so Vite assets and GLB models resolve correctly under the project Pages URL.

Live demo: <https://kv-creates.github.io/vista-live/>

For troubleshooting and manual verification, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Engineering notes

- [System architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Algorithms](docs/ALGORITHMS.md)
- [Bug audit](docs/BUG_AUDIT.md)
- [Testing and results](docs/TESTING_AND_RESULTS.md)
- [Asset credits](docs/ASSET_CREDITS.md)

## Technology

React · TypeScript · Vite · Three.js · React Three Fiber · Rapier · Recast Navigation · Vitest

---

VISTA LIVE is a research and hackathon demonstration, not a certified mobility or medical device. Never rely on this simulation as a substitute for a white cane, mobility training or appropriate human assistance.
