# VISTA LIVE v4.0 — System Architecture

## Closed-Loop Perception-to-Control Pipeline
```
INDOOR ENVIRONMENT (7 Connected Wings, 140m × 100m)
  ↓
SIMULATED 5-CHANNEL SENSORS + IMU + CAMERA ABSTRACTION
  ↓
OBJECT DETECTION & TEMPORAL KALMAN TRACKING (ObjectTracker)
  ↓
LOCAL SEMANTIC OCCUPANCY & 3-LAYER WALKABILITY MODEL
  ↓
GLOBAL NAVMESH ROUTE PLANNER (Recast WASM — analyzeRoute)
  ↓
LOCAL TRAJECTORY PLANNER (DwaLocalPlanner — candidate rollout & clearance scoring)
  ↓
AUTHORITATIVE RAPIER PHYSICS CONTROLLER (Fixed 1/60s timestep + CapsuleCollider)
  ↓
VELOCITY-COUPLED ANIMATION & RISK-PRIORITIZED HAPTIC/AUDIO FEEDBACK
```

## Key Modules
- **Physics & Timestep:** `src/core/physics/physicsConfig.ts` (`FIXED_PHYSICS_DT_SEC = 1/60`, `FixedTimestepAccumulator`, `COLLISION_GROUPS`, `PHYSICS_PROFILES`).
- **Global + Local Planning:** `src/indoor/walkabilityEngine.ts` (Recast NavMesh + 3-layer walkability) & `src/core/planning/DwaLocalPlanner.ts` (DWA local obstacle avoidance).
- **Crowd & Stuck Recovery:** `src/core/crowd/CrowdSimulationEngine.ts` (spatial-hash RVO + 8-state FSM), `src/core/navigation/StuckDetectionService.ts`, `src/core/navigation/RecoveryStateMachine.ts`.
- **Perception, Tracking, Prediction & Risk:** `src/simulator/` (`sensorSuite.ts`, `cameraModel.ts`, `tracker.ts`, `cpa.ts`, `occupancy.ts`, `riskEngine.ts`, `haptics.ts`).
- **3D Digital Twin Renderer:** `src/indoor/IndoorComplex3D.tsx`, `src/indoor/ParticipantController.tsx`, `src/game/character/RiggedHumanGLB.tsx`, `src/scene3d/PerceptionOverlays3D.tsx`.
