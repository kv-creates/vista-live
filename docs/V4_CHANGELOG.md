# VISTA LIVE v4.0 — Changelog

**Branch:** `fix/vista-live-v4-core-overhaul`  
**Date:** 2026-12-17

## Architectural & Engineering Upgrades
- **Two-Level Planning Integration (`src/ui/IndoorSimulationConsole.tsx`, `src/indoor/ParticipantController.tsx`):** Chained `sharedIndoorWalkability.analyzeRoute()` Global NavMesh waypoints directly into `DwaLocalPlanner` target tracking.
- **Rotated Collider Origin Fix (`src/indoor/IndoorComplex3D.tsx`):** Centered `<CuboidCollider />` inside positioned and rotated `<RigidBody>` elements so angled walls and rotated furniture align accurately with rendered meshes.
- **Stairwell Floor Cutout (`src/indoor/complexZones.ts`, `src/indoor/IndoorComplex3D.tsx`):** Split `hazard_test_area` floor slabs around `haz-stairs-down` and lowered the catch slab to `y = -1.95m` so descending steps and risers remain visible and unobstructed.
- **Indoor Architectural & Perception Visuals (`src/indoor/IndoorComplex3D.tsx`, `src/scene3d/PerceptionOverlays3D.tsx`, `src/game/character/RiggedHumanGLB.tsx`):**
  - Added deterministic procedural terrazzo PBR floor texture (`createTerrazzoTexture()`).
  - Replaced scattered freestanding corridor landmark cylinders with overhead BLE/NFC beacon plaques.
  - Replaced circular ground rings on tracked objects with fitted rectangular footprint perimeters.
  - Refined humanoid PBR material parameters (`roughness >= 0.74`, `metalness <= 0.06`) and wardrobe tinting on `Soldier.glb` / `Xbot.glb`.
- **New Combination Scenario (`src/indoor/indoorScenarios.ts`):** Added `s13_randomized_combination` (static table + chairs + wall protrusion + crossing pedestrians).
- **20-Case Regression Suite (`tests/regression/v4Overhaul.test.ts`):** Added automated verification across static/dynamic avoidance, sensor faults, stairwell drop-offs, RVO crowds, stuck recovery, and deterministic seeded layouts.
