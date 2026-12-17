# VISTA LIVE v4.0 — Asset Replacement & Material Upgrade Report

**Date:** 2026-12-17  
**Branch:** `fix/vista-live-v4-core-overhaul`

---

## 1. Humanoid Assets
- **Retained Locally Bundled MIT Assets:** `public/models/Soldier.glb` (participant with `mixamorig:RightHand` white cane attachment) and `public/models/Xbot.glb` (pedestrian agents with native `Idle` and `Walk` clips).
- **Excluded Asset:** `public/models/Michelle.glb` remains excluded from active walk cycles because it lacks native `Idle`/`Walk` animation clips and exhibits a ~90° hip bind-pose mismatch when cross-retargeted.
- **v4.0 PBR Material Refinement (`src/game/character/RiggedHumanGLB.tsx`):**
  - Replaced metallic mannequin sheen with natural matte fabric/surface PBR parameters (`roughness >= 0.74`, `metalness <= 0.06`) and distinct pedestrian wardrobe tinting (`#4E6E8E`, `#7C8A94`, `#8B6F5E`, `#8DBA9C`).
  - Preserved velocity-coupled `AnimationMixer` blending (`timeScale` scaled to actual Rapier/RVO ground speed) to eliminate foot sliding.

## 2. Indoor Architecture & Hazard Props
- **Procedural Terrazzo PBR Flooring (`src/indoor/IndoorComplex3D.tsx`):**
  - Added deterministic seeded 256×256 architectural tile + terrazzo aggregate `CanvasTexture` shared across streamed indoor wings.
- **Stairwell Floor Cutout (`src/indoor/complexZones.ts` + `src/indoor/IndoorComplex3D.tsx`):**
  - Split `hazard_test_area` floor slab into four perimeter plates (`haz-fl-w`, `haz-fl-e`, `haz-fl-n`, `haz-fl-s`) around `haz-stairs-down` (`110, 88`) and lowered the sub-floor catch slab to `y = -1.95m` so descending steps, risers, and handrails remain physically visible and unoccluded.
- **BLE/NFC Waypoint Plaques:**
  - Removed freestanding dark cylinder poles inside walking corridors and replaced them with overhead wall/ceiling-mounted BLE/NFC beacon plaques (`y = 2.65m`).
- **Rotated Obstacle Collider Fix:**
  - Fixed `<RigidBody position={[o.x, ...]} rotation={[0, -o.angleRad, 0]}>` wrapping centered `<CuboidCollider />` so angled walls and rotated furniture align accurately with their 3D meshes.
