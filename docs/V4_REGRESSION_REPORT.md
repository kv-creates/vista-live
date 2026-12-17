# VISTA LIVE v4.0 — Regression & Verification Report

**Date:** 2026-12-17  
**Branch:** `fix/vista-live-v4-core-overhaul`  
**Suite:** `tests/regression/v4Overhaul.test.ts` (20 cases) + 10 existing Vitest suites (50 cases) = **70 total tests**

---

## Summary Results

- **Total Test Files:** 11 passed (`vitest run`)
- **Total Tests:** 70 passed, 0 failed, 0 skipped
- **Production Build:** `tsc -b && vite build` exited 0
- **CSV Export:** `deliverables/VISTA_LIVE_V4_Regression.csv`

## 20-Case v4.0 Regression Matrix

| ID | Category | Test Case | Result |
|---|---|---|---|
| TC01 | Static Obstacle | Table in center path with sufficient side clearance | PASS |
| TC02 | Static Obstacle | Moved table adapts trajectory automatically | PASS |
| TC03 | Static Obstacle | Full-width corridor blockage stops honestly without pushing through | PASS |
| TC04 | Walkability | Narrow 0.45m gap rejected vs 1.40m accessible aisle accepted | PASS |
| TC05 | Combined | Chair + crossing pedestrian resolved cleanly in same run | PASS |
| TC06 | Static Obstacle | Multiple staggered static obstacles (table + chairs + protrusion) | PASS |
| TC07 | Dynamic Obstacle | Directly approaching pedestrian dynamic avoidance | PASS |
| TC08 | Dynamic Obstacle | Moving hospital trolley/cart avoided cleanly | PASS |
| TC09 | Navigation | Doorway passage validation respects participant radius | PASS |
| TC10 | Sensing Challenge | Transparent glass door detected via ultrasonic | PASS |
| TC11 | Ground Hazard | Downward staircase triggers drop-off detection & halt | PASS |
| TC12 | Sensor Fault | Upper ultrasonic failure degraded mode without crash | PASS |
| TC13 | Sensor Fault | Camera occlusion falls back to ultrasonic + DWA safely | PASS |
| TC14 | Lifecycle | Rapid scenario transitions invalidate stale generation tokens | PASS |
| TC15 | Navigation | Unreachable closed-enclosure destination flagged invalid | PASS |
| TC16 | Physics | Fixed `1/60s` timestep accumulator caps frame spikes | PASS |
| TC17 | Crowd RVO | Opposing pedestrian RVO avoids mutual overlap | PASS |
| TC18 | Stuck Recovery | `StuckDetectionService` + `RecoveryStateMachine` escalation | PASS |
| TC19 | Determinism | Seeded randomized obstacle placement reproduces identically | PASS |
| TC20 | Scenarios | All 13 indoor scenarios & 7 architectural wings load cleanly | PASS |
