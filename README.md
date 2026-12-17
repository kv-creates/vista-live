# VISTA LIVE 3.0 — Indoor Digital Twin Simulation

**OVERCLOCK 2027 | National-Level Hardware Hackathon | Domain 5: Healthcare & Assistive Technology | PS-02**

> **"Real-time environmental intelligence for safer indoor mobility."**

**VISTA LIVE 3.0** (*Vision Intelligence, Spatial Tracking and Assistance*) is an offline-first 3D indoor digital twin and predictive mobility simulation built with **Three.js**, **React Three Fiber**, **Rapier Physics (`@react-three/rapier`)**, **Recast Navigation WASM (`recast-navigation`)**, and **rigged GLB humanoid avatars**.

---

## Round 1 Scope & Honesty Statement

- This submission is a **software simulation**—no physical Raspberry Pi, ESP32-S3, camera, or ultrasonic hardware is manufactured or connected.
- Camera perception is a **synthetic edge-AI detector abstraction**, and real-world trials with visually impaired participants remain unvalidated.
- VISTA LIVE **complements** a conventional white cane and never replaces orientation-and-mobility (O&M) skills.

---

## Installation & Running

```bash
npm install
npm run dev        # Launch VISTA LIVE 3.0 Indoor Digital Twin Console
npm run test:run   # Run Vitest unit, physics, walkability & scenario tests (20 tests)
npm run build      # TypeScript check + Vite production bundle
npm run benchmarks # Export deterministic simulation benchmark CSVs
```

---

## 140m × 100m 2-Level Indoor Architectural Complex (7 Connected Wings)

1. **A. Central University Atrium** — 7.5m skylight hall, Level-2 interior mezzanine balcony, glass elevator core, reception desk, benches, directory signboard.
2. **B. Academic Wing** — Long corridors, classrooms, wooden chairs, wall protrusions, open cupboard door (`1.48m–2.08m`), hanging signs.
3. **C. Library Wing** — Transparent glass entrance, reading tables, and bookshelf stacks (`0.45m` narrow gap vs `1.40m` accessible aisle).
4. **D. Electronics Laboratory 204** — Workbenches, lab chairs, overhead power busway, Lab 204 NFC landmark.
5. **E. Hospital / Healthcare Wing** — Reception hall, patient waiting benches, moving medical supply trolley, clinical staff & crossing pedestrians.
6. **F. Public Indoor Concourse** — Skylight concourse, glass shopfront partition, food court, multi-pedestrian crowd.
7. **G. Dedicated Hazard Testing Area** — Descending staircase, floor opening, ramp, glass door, acoustic soft curtain, `48°` angled wall, open cupboard.

Includes **5 Indoor Presets** (`University Complex`, `Hospital Wing`, `Library Wing`, `Public Concourse`, `Hazard & Transit Bay`) and **12 Indoor Test Scenarios**.

---

## Engineering Documentation

- [docs/BUG_AUDIT.md](docs/BUG_AUDIT.md)
- [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md)
- [docs/ALGORITHMS.md](docs/ALGORITHMS.md)
- [docs/TESTING_AND_RESULTS.md](docs/TESTING_AND_RESULTS.md)
- [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
