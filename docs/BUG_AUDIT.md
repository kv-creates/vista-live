# VISTA LIVE — Engineering Bug Audit & Resolution Log

**Audit Date:** December 17, 2026  
**Scope:** Full inspection of VISTA LIVE 2.0 (`src/game/`, `src/navigation/`, `src/vista/`, `src/scene3d/`, `src/ui/`) prior to VISTA LIVE 3.0 Indoor Digital Twin upgrade.

---

### Bug #1 — `Michelle.glb` Skeleton Bind-Pose Pitch Mismatch (Critical)
- **Description:** When retargeting `Soldier.glb` or `Xbot.glb` `Walk`/`Idle` animation clips onto `Michelle.glb`, the character pitched forward ~90° horizontally.
- **Reproduction Steps:** Spawn `RiggedHumanGLB` with `variant="michelle"` and play `Xbot` or `Soldier` animation clips.
- **Root Cause:** `Michelle.glb`'s `mixamorig:Hips` bone has a different local bind-pose quaternion than `Xbot.glb` and `Soldier.glb`. Applying un-retargeted `Hips.quaternion` tracks rotated the torso horizontally.
- **Severity:** Critical (broken human anatomy/posture).
- **Fix:** Use `Xbot.glb` and `Soldier.glb` with their own native skeletal animation clips (zero cross-skeleton quaternion retargeting), and drive `AnimationMixer` weight and `timeScale` directly from actual physics velocity.
- **Verification Method:** Visual inspection of live WebGL screenshots confirming upright posture, grounded feet, and synchronized gait.

### Bug #2 — Stale `yawRef.current` Render Prop on React Three Fiber `<group>` (Major)
- **Description:** In `PlayerController.tsx`, `<group rotation={[0, -yawRef.current, 0]}>` only updated when React re-rendered, causing the character's visual heading to lag behind physics steering between React state updates.
- **Reproduction Steps:** Turn character smoothly while `PlayerController` does not trigger a React re-render every frame.
- **Root Cause:** Reading `ref.current` inside JSX instead of mutating `modelGroupRef.current.rotation.y` inside `useFrame`.
- **Severity:** Major (visual heading desynchronization).
- **Fix:** Attach a dedicated `modelGroupRef` to the character mesh group and update `modelGroupRef.current.rotation.y = -yawRef.current` inside `useFrame` at 60 Hz.
- **Verification Method:** Continuous heading verification during autonomous route turns.

### Bug #3 — Outdoor Campus Layout & Sky Background Violating Indoor Scope (Major)
- **Description:** `campusZones.ts` and `GameShell.tsx` rendered outdoor grass lawns, trees, and a blue skybox (`#98b4c4`), plus a video-game main menu (`Free Roam`, `Game Missions`, `Sandbox Lab`).
- **Reproduction Steps:** Launch application and enter default view.
- **Root Cause:** v2.0 was structured as an outdoor/indoor campus game rather than an indoor assistive mobility digital twin.
- **Severity:** Major (scope & UX misalignment).
- **Fix:** Replace with a cohesive, 100% indoor **140m × 100m two-level University & Healthcare Architectural Complex** (Central Atrium with skylights & mezzanine, Academic Wing, Library Wing, Electronics Lab 204, Hospital Wing, Public Concourse, and Dedicated Hazard Testing Area), remove game terminology, and open directly into the 3D simulation console.
- **Verification Method:** Live screenshot inspection across all wings and presets.

### Bug #4 — `CampusWorld3D` Missing Physics Colliders for Overhead/Ramp Geometry & `useFrame` State Sync (Moderate)
- **Description:** Ramps in `CampusWorld3D` lacked explicit `CuboidCollider` sizing aligned with visual mesh, and `NpcCrowdSystem` used a static `live?.speed` snapshot at render time for `RiggedHumanGLB` rather than a reactive/smoothly updated speed.
- **Reproduction Steps:** Observe NPCs stopping near the participant while their `speedMps` prop remained at initial `n.speedMps`.
- **Root Cause:** `statesRef` mutation did not propagate `speed` to `RiggedHumanGLB` without a state or ref-based speed getter.
- **Severity:** Moderate (NPC walk cycle continues briefly when yielding).
- **Fix:** Pass a `speedGetter: () => number` ref callback to `RiggedHumanGLB` so `useFrame` reads the exact instantaneous physics/crowd speed every frame with zero React re-renders.
- **Verification Method:** Live simulation inspection when an NPC yields to the participant.

### Bug #5 — 3-Layer Walkability Missing Explicit Floor Overlay & Real-Time Clearance Metrics (Moderate)
- **Description:** Walkability was only computed on demand in Navigation Challenge mode rather than continuously exposed as Layer 1 (Physical Walkability), Layer 2 (Dynamic Accessibility), and Layer 3 (Assistive Safety) with metre-level corridor clearance.
- **Reproduction Steps:** Open default view or narrow library aisle without activating Navigation Challenge.
- **Root Cause:** `routeAnalysis` was gated behind `gameMode === 'navigation'`.
- **Severity:** Moderate.
- **Fix:** Compute continuous 3-layer walkability + geometric clearance (in metres) around the participant and render a subtle, restrained floor overlay plus a dedicated **Walkability Analysis** technical tab.
- **Verification Method:** Automated Vitest clearance tests + live Walkability Analysis tab verification.

### Bug #6 — Static/Unused Legacy 2D Files & Large Unchunked Bundle (Minor)
- **Description:** Legacy `SimulationCanvas.tsx` and unused game-menu state remained, and Vite emitted a chunk size warning (>500 kB) due to unsplit Three.js/Rapier/Recharts bundles.
- **Reproduction Steps:** Run `npm run build`.
- **Root Cause:** No `manualChunks` configuration in `vite.config.ts`.
- **Severity:** Minor.
- **Fix:** Configure clean `manualChunks` in `vite.config.ts` and remove obsolete unused components after verifying zero references.
- **Verification Method:** Clean `npm run build` and `npm run test:run`.
