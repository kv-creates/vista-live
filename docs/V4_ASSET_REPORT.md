# VISTA LIVE v4.0 — Asset Report

**Date:** 2026-12-17  
**Audits:** See [CHARACTER_ASSET_AUDIT.md](./CHARACTER_ASSET_AUDIT.md) and [ASSET_REPLACEMENT_REPORT.md](./ASSET_REPLACEMENT_REPORT.md).

## Summary
- **3D Rigged Characters:** Locally bundled MIT-licensed `public/models/Soldier.glb` (participant with `mixamorig:RightHand` white cane) and `public/models/Xbot.glb` (pedestrians with matte fabric/skin PBR overrides). `public/models/Michelle.glb` is excluded from walk cycles due to missing native `Idle`/`Walk` clips and rest-pose hip orientation mismatch.
- **Procedural Architectural Assets:** Shared 256×256 procedural terrazzo `CanvasTexture`, PBR furniture/hazard meshes (`ObstacleModels3D.tsx`), stairwell cutout geometry, and overhead BLE/NFC beacon plaques.
- **Zero External Hotlinks:** All 3D models and textures are self-contained inside `public/models/` or generated procedurally at runtime for offline-first & GitHub Pages compatibility.
