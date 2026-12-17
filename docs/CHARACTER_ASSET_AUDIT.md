# VISTA LIVE v4.0 — Character Asset Audit

**Audit Date:** 2026-12-17  
**Directory:** `public/models/`  
**Renderer Component:** `src/game/character/RiggedHumanGLB.tsx`

---

## Inventory of Local Rigged Humanoid Assets

| File | Size | License | Rig Type | Embedded Animation Clips | Compatibility Status |
|---|---|---|---|---|---|
| `Soldier.glb` | 2.16 MB | MIT (Three.js examples / Mixamo) | Standard Mixamo `mixamorig:*` | `Idle`, `Run`, `TPose`, `Walk` | **VALIDATED** — Native `Idle` & `Walk` match bind pose cleanly; `mixamorig:RightHand` supports white-cane attachment without deformation. |
| `Xbot.glb` | 2.93 MB | MIT (Three.js examples / Mixamo) | Standard Mixamo `mixamorig:*` | `idle`, `walk`, `run`, `agree`, `headShake`, `sad_pose`, `sneak_pose` | **VALIDATED (Stylized)** — Clean skeletal animation and zero foot sliding, but default surface looks robotic/mannequin-like unless given natural matte clothing/skin PBR material overrides. |
| `Michelle.glb` | 3.27 MB | MIT (Three.js examples / Mixamo) | Mixamo `mixamorig:*` (different rest-pose hip quaternion) | `SambaDance`, `TPose` | **REJECTED FOR WALKING** — Lacks native `Idle`/`Walk` clips; cross-applying `Soldier`/`Xbot` walk clips induces ~90° hip/forward-pitch distortion due to differing rest-pose bone orientations. |

---

## Technical Validation Checklist

1. **Bone Hierarchy & White Cane Attachment:**
   - Participant attaches `white-cane-attachment` group directly to `mixamorig:RightHand` inside `RiggedHumanGLB.tsx`.
   - Cane sweep uses `canePhaseGetter` synced to walking cadence without detaching from the hand bone.
2. **Velocity-Synchronized Blending (Zero Foot Sliding):**
   - `getSpeedMps()` is sampled inside `useFrame` at render rate.
   - `walkWeight = THREE.MathUtils.clamp((speed - 0.04) / 0.35, 0, 1)`.
   - `walkAction.timeScale = THREE.MathUtils.clamp(speed / 1.15, 0.4, 1.85)` so stride frequency scales linearly with actual Rapier/crowd ground velocity.
3. **Floor Grounding & Scale:**
   - Rapier `CapsuleCollider` half-height `0.55m` + radius `0.26m` (`1.62m` total collider, bottom at `-0.81m` relative to body origin); visual GLB group offset aligns feet flush with `y = 0` ground plane.
4. **Action Taken for v4.0:**
   - Retained `Soldier.glb` and `Xbot.glb` (100% locally bundled, MIT-licensed, zero external hotlinks) and upgraded `RiggedHumanGLB.tsx` to apply natural matte fabric/skin PBR shading (`roughness: 0.78`, `metalness: 0.04`, varied pedestrian wardrobe tones) so pedestrians read as natural indoor occupants rather than metallic mannequins, while `Michelle.glb` remains excluded from active walk cycles and documented honestly.
