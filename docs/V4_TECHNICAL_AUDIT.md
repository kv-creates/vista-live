# VISTA LIVE v4.0 — Technical Audit Report

**Audit Date:** 2026-12-17  
**Branch:** `fix/vista-live-v4-core-overhaul`  
**Scope:** Full inspection of physics, global/local planning, obstacle colliders, indoor architecture, character assets, perception overlays, and UI layout.

---

## Verified Issues & Root Causes

### 1. Rotated Obstacle Collider Origin Offset Bug (HIGH)
- **Files Affected:** `src/indoor/IndoorComplex3D.tsx` (lines 178–194)
- **Description:** When an obstacle has a non-zero `angleRad` (e.g., angled wall or rotated furniture), `rotation={[0, -o.angleRad, 0]}` is applied to the parent `<RigidBody>` while `<CuboidCollider position={[o.x, o.elevationM + h / 2, o.y]} />` is offset from the local origin.
- **Root Cause:** Rotating the `<RigidBody>` at `(0, 0, 0)` swings the collider's world position in an arc around the world origin rather than rotating the collider around `(o.x, o.y)`.
- **Fix:** Move `position={[o.x, o.elevationM + h / 2, o.y]}` and `rotation={[0, -o.angleRad, 0]}` onto `<RigidBody>` and keep `<CuboidCollider position={[0, 0, 0]} />` centered on its body.
- **Verification:** Automated Rapier/collider alignment test + visual collider-bounds inspection.

### 2. Missing Floor Cutout Over Downward Staircase (HIGH)
- **Files Affected:** `src/indoor/IndoorComplex3D.tsx` (lines 78–101), `src/indoor/complexZones.ts`
- **Description:** The `downward_staircase` in `hazard_test_area` (and `library_wing` / `central_atrium`) descends below `y = 0`, but the solid continuous sub-floor slab (`CuboidCollider` + wing floor box at `y = 0`) covers the descending steps.
- **Root Cause:** Wing floor plates are rendered as single monolithic rectangles without stairwell openings, visually occluding descending steps and preventing physical descent.
- **Fix:** Split the floor plate around stairwell coordinates in `hazard_test_area` and render a recessed stairwell pit + perimeter guardrails + visible descending steps, risers, and yellow/amber tactile edge strip.
- **Verification:** Visual screenshot of Scenario 5 (`s05_downward_staircase`) and downward ToF drop-off verification.

### 3. Global NavMesh Route Not Chained Into `ParticipantController` DWA Target (HIGH)
- **Files Affected:** `src/ui/IndoorSimulationConsole.tsx` (lines 150–250), `src/indoor/ParticipantController.tsx` (lines 157–192)
- **Description:** `IndoorSimulationConsole` passes `activeScenario.waypoints` directly into `ParticipantController`, which feeds `waypoints[wpIdxRef.current]` into `DwaLocalPlanner`. While `DwaLocalPlanner` handles local avoidance, multi-room or obstacle-blocked routes do not automatically recompute intermediate Global NavMesh waypoints when an architectural wall or large static obstacle lies between spawn and destination.
- **Root Cause:** `sharedIndoorWalkability.analyzeRoute()` / `validateAndSmoothPath()` is used for `navPathPoints` visualization and initial check, but the smoothed global route waypoints are not passed as the active waypoint list to `ParticipantController`.
- **Fix:** Compute the global route via `sharedIndoorWalkability.analyzeRoute()` (falling back to `validateAndSmoothPath` if NavMesh isn't initialized yet) and pass the resulting smoothed global waypoints to `ParticipantController` so Global A*/NavMesh + Local DWA operate as a true two-level planner.
- **Verification:** Automated tests in `tests/regression/v4Overhaul.test.ts` verifying route adaptation when obstacles are moved/added and honest `UNREACHABLE` / blocked classification when no passage exists.

### 4. Flat Untextured Grey Wing Architecture & Scattered Black Landmark Poles (MEDIUM)
- **Files Affected:** `src/indoor/IndoorComplex3D.tsx` (lines 92–245)
- **Description:** Wing floors and walls use flat untextured `meshStandardMaterial` colors (`#d5d3cc`, `#dad8d0`), creating an empty grey blockout appearance. BLE/NFC landmarks render as freestanding black/dark cylinders (`cylinderGeometry args={[0.07, 0.09, 1.2, 12]}`) scattered inside corridors.
- **Root Cause:** Procedural canvas PBR textures (terrazzo/tile/wood/concrete) and architectural trim (baseboards, wainscoting, window mullions, door frames) were only partially applied in legacy `CorridorEnvironment.tsx` and omitted in `IndoorComplex3D.tsx`.
- **Fix:** Add procedural PBR floor/wall textures (shared cached `THREE.CanvasTexture` for zero GPU bloat), baseboards, wall wainscoting/dado rails, recessed window bays, framed doors, and replace freestanding black landmark poles with sleek wall-mounted / ceiling-mounted BLE/NFC beacon plaques.
- **Verification:** Visual inspection of live Puppeteer screenshots across wings.

### 5. `Xbot.glb` Robotic Mannequin Aesthetics & `Michelle.glb` Cross-Skeleton Bind-Pose Issue (HIGH)
- **Files Affected:** `src/game/character/RiggedHumanGLB.tsx`, `public/models/`
- **Description:** `Xbot.glb` looks like a metallic robot mannequin, while `Michelle.glb` only bundles `['SambaDance', 'TPose']` and suffers a 90° hip/forward-pitch bind-pose mismatch when driven by `Soldier.glb`/`Xbot.glb` Mixamo clips.
- **Root Cause:** `Xbot.glb` is Three.js's stylized mannequin mesh; `Michelle.glb` lacks native `Idle`/`Walk` clips.
- **Fix:** Audit available MIT/CC0 GLB assets in `docs/CHARACTER_ASSET_AUDIT.md`, apply natural human clothing/skin PBR material refinement on the cleanest rigged Mixamo skeletons (`Soldier.glb` / `Xbot.glb` or sourced CC0 clothed human if verifiable), ensure zero foot sliding via velocity-coupled `timeScale`, and verify white cane bone attachment on `mixamorig:RightHand`.
- **Verification:** `docs/CHARACTER_ASSET_AUDIT.md` + screenshot verification.

### 6. Absence of Randomized Multi-Obstacle Combination Scenario & 20-Case Regression Matrix (MEDIUM)
- **Files Affected:** `src/indoor/indoorScenarios.ts`, `tests/regression/`
- **Description:** Scenarios test individual hazards cleanly, but there is no seeded randomized multi-obstacle combination scenario proving zero scenario-specific hardcoding, nor a 20-case regression suite with CSV export.
- **Fix:** Add `s13_randomized_combination` (seeded static table + chair + wall protrusion + moving pedestrian) and build `tests/regression/v4Overhaul.test.ts` + CSV generator.
