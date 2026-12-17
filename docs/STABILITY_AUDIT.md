# VISTA LIVE — Stability, Physics & Navigation Audit

**Audit Date:** December 17, 2026  
**Scope:** Engineering stabilization sprint for `src/indoor/`, `src/vista/`, `src/game/character/`, and `src/ui/IndoorSimulationConsole.tsx`.

---

### STAB-001 (CRITICAL) — Variable Render-Delta Movement & Uncapped `simSpeedMultiplier`
- **Affected Subsystem:** Physics & Movement Loop (`ParticipantController.tsx`, `PedestrianCrowd3D.tsx`)
- **Reproduction Scenario:** Scenario 1 (University Corridor) or Scenario 3 (Approaching Pedestrian) at `2x` simulation speed or during frame-rate drops.
- **Exact Reproduction Steps:** Set simulation speed to `2x` and start simulation; observe `dt = Math.min(delta, 0.05) * 2 = 0.10 s` applied directly to kinematic translation and gravity.
- **Root Cause:** Movement and crowd integration used variable render `delta` multiplied by `simSpeedMultiplier` instead of a fixed `1/60 s` (`0.01667 s`) accumulator loop with capped catch-up steps.
- **Severity:** **CRITICAL**
- **Files Affected:** `src/indoor/ParticipantController.tsx`, `src/indoor/PedestrianCrowd3D.tsx`
- **Fix Implemented:** Created `FixedTimestepAccumulator` (`src/core/physics/fixedStep.ts`) with `FIXED_DT = 1/60`, max catch-up cap (`MAX_STEPS_PER_FRAME = 4`), and separate render interpolation.
- **Test Verifying Fix:** `tests/regression/regression.test.ts` (Tests 19, 20 — pause/resume & simulation speed stability).

### STAB-002 (CRITICAL) — Missing Stuck Detection & Automatic Recovery
- **Affected Subsystem:** Participant & Pedestrian Navigation
- **Reproduction Scenario:** Scenario 1 (Chair at `(58, 25)`), doorways, or opposing pedestrian deadlock.
- **Exact Reproduction Steps:** Start Scenario 1 where the straight-line waypoint crosses the corridor chair; participant pushes into the chair indefinitely without replanning.
- **Root Cause:** No progress-window displacement monitor and no multi-level recovery state machine.
- **Severity:** **CRITICAL**
- **Files Affected:** `src/core/navigation/StuckDetectionService.ts`, `src/core/navigation/RecoveryStateMachine.ts`
- **Fix Implemented:** Implemented `StuckDetectionService` (1.8s progress window, excludes intentional `WAITING`, `YIELDING`, and `AT_DESTINATION`) and 4-level `RecoveryStateMachine` (`LEVEL_1_MOVEMENT_RESET`, `LEVEL_2_LOCAL_REPLAN`, `LEVEL_3_AVOIDANCE_RESET`, `LEVEL_4_CONTROLLED_RELOCATION`, plus `RECOVERY_FAILED` cap).
- **Test Verifying Fix:** `tests/regression/regression.test.ts` (Tests 15, 16 — stuck detection & recovery).

### STAB-003 (CRITICAL) — Unstable Pedestrian Crowd Repulsion & Deadlocks
- **Affected Subsystem:** Pedestrian Crowd Simulation (`PedestrianCrowd3D.tsx`)
- **Reproduction Scenario:** Scenario 9 (Hospital Hall) & Scenario 10 (Central Atrium Crowd).
- **Exact Reproduction Steps:** Two pedestrians meet head-on in a narrow corridor or near the participant; naive repulsion causes oscillation or indefinite freeze (`pDist < 1.15`).
- **Root Cause:** O(N²) naive repulsion without behaviour states (`IDLE`, `WALKING`, `TURNING`, `YIELDING`, `WAITING`, `REPLANNING`, `STUCK`, `RECOVERING`), without spatial grid partitioning, and without reciprocal velocity avoidance (RVO) + wall constraints.
- **Severity:** **CRITICAL**
- **Files Affected:** `src/core/crowd/CrowdSimulationEngine.ts`, `src/indoor/PedestrianCrowd3D.tsx`
- **Fix Implemented:** Built deterministic `CrowdSimulationEngine` with spatial hash grid partitioning, RVO-style velocity-space avoidance, priority-based yielding, explicit 8-state FSM, and wall-boundary clamping.
- **Test Verifying Fix:** `tests/regression/regression.test.ts` (Tests 8, 9, 10, 11 — opposing, crossing, 5-pedestrian corridor, 10-pedestrian atrium).

### STAB-004 (HIGH) — Straight-Line Waypoint Steering Bypassing NavMesh Validation
- **Affected Subsystem:** Pathfollowing & Walkability (`walkabilityEngine.ts`, `ParticipantController.tsx`)
- **Reproduction Scenario:** Scenario 1, Scenario 8 (Library Aisle), and unreachable destination tests.
- **Exact Reproduction Steps:** Participant steers directly toward `waypoints[wpIdx]` without validating start/goal NavMesh polygon connectivity or avoiding intermediate furniture.
- **Root Cause:** `ParticipantController` did not consume validated/smoothed NavMesh path segments from `IndoorWalkabilityEngine`.
- **Severity:** **HIGH**
- **Files Affected:** `src/indoor/walkabilityEngine.ts`, `src/core/navigation/PathValidator.ts`
- **Fix Implemented:** Added start/goal polygon validation, segment obstacle checking, corner smoothing, waypoint arrival radius (`0.45 m`), and explicit `UNREACHABLE` classification without walking into walls.
- **Test Verifying Fix:** `tests/regression/regression.test.ts` (Tests 2, 3, 4, 5, 6, 13, 14, 22).

### STAB-005 (HIGH) — No Centralized `ScenarioLifecycleManager` or Generation Tokens
- **Affected Subsystem:** Scenario Transitions & State Cleanup (`IndoorSimulationConsole.tsx`, `useVistaGameBridge.ts`)
- **Reproduction Scenario:** Rapidly switching between Scenarios 1 → 5 → 12 or resetting mid-run.
- **Exact Reproduction Steps:** Rapidly select different scenarios while simulation is running; `setInterval` ticks in `useVistaIndoorBridge` can overlap or process stale frame state.
- **Root Cause:** No centralized lifecycle manager with monotonic `generationId` tokens to reject stale callbacks and guarantee deterministic cleanup.
- **Severity:** **HIGH**
- **Files Affected:** `src/core/lifecycle/ScenarioLifecycleManager.ts`, `src/ui/IndoorSimulationConsole.tsx`
- **Fix Implemented:** Created `ScenarioLifecycleManager` enforcing pause → cleanup → reset sensors/risk/tracks → spawn → validate navigation → increment `generationId` → start.
- **Test Verifying Fix:** `tests/regression/regression.test.ts` (Tests 17, 18 — scenario reset & rapid switching).

### STAB-006 (MEDIUM) — Missing Collision Group Profiles & Developer Diagnostics
- **Affected Subsystem:** Physics Configuration & Instrumentation
- **Reproduction Scenario:** Developer inspection of physics FPS, render FPS, stuck agents, and recovery logs.
- **Root Cause:** Physics parameters and collision groups were inline literals without a dedicated configuration module or diagnostics HUD.
- **Severity:** **MEDIUM**
- **Files Affected:** `src/core/physics/physicsConfig.ts`, `src/ui/DeveloperDiagnosticsPanel.tsx`
- **Fix Implemented:** Centralized physics profiles (`participant`, `pedestrian`, `static_env`, `dynamic_furniture`, `moving_cart`, `sensor_only`) and added collapsible Developer Diagnostics mode.
- **Test Verifying Fix:** `tests/regression/regression.test.ts` + `npm run build`.
