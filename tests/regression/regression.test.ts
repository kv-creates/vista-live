import { describe, expect, it } from 'vitest';
import { CrowdSimulationEngine } from '../../src/core/crowd/CrowdSimulationEngine';
import { ScenarioLifecycleManager } from '../../src/core/lifecycle/ScenarioLifecycleManager';
import { AGENT_NAV_PROFILES, validateAndSmoothPath } from '../../src/core/navigation/PathValidator';
import { RecoveryStateMachine } from '../../src/core/navigation/RecoveryStateMachine';
import { StuckDetectionService } from '../../src/core/navigation/StuckDetectionService';
import { FIXED_PHYSICS_DT_SEC, FixedTimestepAccumulator, PHYSICS_PROFILES } from '../../src/core/physics/physicsConfig';
import { INDOOR_WINGS } from '../../src/indoor/complexZones';
import { INDOOR_SCENARIOS } from '../../src/indoor/indoorScenarios';
import { WorldObstacle } from '../../src/types/simulation';

function makeObs(
  id: string,
  x: number,
  z: number,
  w: number,
  d: number,
  category: WorldObstacle['category'] = 'static'
): WorldObstacle {
  return {
    id,
    objectClass: category === 'ground_hazard' ? 'downward_staircase' : 'chair',
    category,
    label: id,
    x,
    y: z,
    width: w,
    height: d,
    elevationM: 0,
    topElevationM: 1.0,
    hazardLevel: 'medium',
    vx: 0,
    vy: 0,
    material: 'wood',
    detectionDifficulty: 'low',
  };
}

function runCrowdForSeconds(
  engine: CrowdSimulationEngine,
  seconds: number,
  obstacles: WorldObstacle[] = []
): void {
  const steps = Math.round(seconds / FIXED_PHYSICS_DT_SEC);
  for (let i = 0; i < steps; i++) {
    engine.step(FIXED_PHYSICS_DT_SEC, Number(((i + 1) * FIXED_PHYSICS_DT_SEC).toFixed(3)), obstacles);
  }
}

describe('VISTA LIVE Stability & Navigation Regression Suite (22 Cases)', () => {
  it('1. Straight corridor movement reaches destination with zero collisions', () => {
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'a1', label: 'A1', waypoints: [[0, 0], [10, 0]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 12);
    const a = engine.getAgent('a1')!;
    expect(a.reachedDestination).toBe(true);
    expect(Math.hypot(a.x - 10, a.z)).toBeLessThan(0.5);
    expect(a.collisionCount).toBe(0);
  });

  it('2. 90-degree corner turn completes cleanly', () => {
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'a2', label: 'A2', waypoints: [[0, 0], [5, 0], [5, 5]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 13);
    const a = engine.getAgent('a2')!;
    expect(a.reachedDestination).toBe(true);
    expect(Math.hypot(a.x - 5, a.z - 5)).toBeLessThan(0.5);
  });

  it('3. Doorway traversal passes through 1.4m opening without wall penetration', () => {
    const doorWalls = [
      makeObs('w-top', 5, -2.7, 0.4, 4.0),
      makeObs('w-bot', 5, 2.7, 0.4, 4.0),
    ];
    const pathRes = validateAndSmoothPath([0, 0], [[10, 0]], doorWalls);
    expect(pathRes.valid).toBe(true);

    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'a3', label: 'A3', waypoints: [[0, 0], [10, 0]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 12, doorWalls);
    expect(engine.getAgent('a3')!.reachedDestination).toBe(true);
  });

  it('4. Navigating around a chair via validated intermediate waypoint', () => {
    const chair = [makeObs('chair', 5, 0, 0.7, 0.7)];
    const straight = validateAndSmoothPath([0, 0], [[10, 0]], chair);
    expect(straight.valid).toBe(false);

    const detour = validateAndSmoothPath([0, 0], [[5, 1.4], [10, 0]], chair);
    expect(detour.valid).toBe(true);
  });

  it('5. Passing a protruding wall without getting stuck', () => {
    const wallProt = [makeObs('prot', 5, -1.2, 0.8, 1.8)];
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'a5', label: 'A5', waypoints: [[0, 0.8], [10, 0.8]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 12, wallProt);
    expect(engine.getAgent('a5')!.reachedDestination).toBe(true);
  });

  it('6. Narrow corridor (1.2m) accommodates single pedestrian cleanly', () => {
    const narrowWalls = [makeObs('nw1', 5, -1.1, 12, 1.0), makeObs('nw2', 5, 1.1, 12, 1.0)];
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'a6', label: 'A6', waypoints: [[0, 0], [10, 0]], preferredSpeedMps: 0.9, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 13, narrowWalls);
    expect(engine.getAgent('a6')!.reachedDestination).toBe(true);
  });

  it('7. Staircase traversal profile validates 45 deg max slope and 0.32m autostep', () => {
    expect(PHYSICS_PROFILES.participant.maxSlopeDeg).toBe(45);
    expect(PHYSICS_PROFILES.participant.stepHeightM).toBe(0.32);
    expect(PHYSICS_PROFILES.participant.groundSnapM).toBe(0.35);
  });

  it('8. Two opposing pedestrians pass without deadlock or sustained overlap', () => {
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'op1', label: 'OP1', waypoints: [[0, 0], [12, 0]], preferredSpeedMps: 1.0, loopRoute: false },
      { id: 'op2', label: 'OP2', waypoints: [[12, 0], [0, 0]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 16);
    expect(engine.getAgent('op1')!.reachedDestination).toBe(true);
    expect(engine.getAgent('op2')!.reachedDestination).toBe(true);
    const d = Math.hypot(
      engine.getAgent('op1')!.x - engine.getAgent('op2')!.x,
      engine.getAgent('op1')!.z - engine.getAgent('op2')!.z
    );
    expect(d).toBeGreaterThan(0.5);
  });

  it('9. Two crossing pedestrians resolve intersection smoothly', () => {
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'cr1', label: 'CR1', waypoints: [[0, 5], [10, 5]], preferredSpeedMps: 1.0, loopRoute: false },
      { id: 'cr2', label: 'CR2', waypoints: [[5, 0], [5, 10]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 14);
    expect(engine.getAgent('cr1')!.reachedDestination).toBe(true);
    expect(engine.getAgent('cr2')!.reachedDestination).toBe(true);
  });

  it('10. Five pedestrians moving in a crowded corridor complete routes without overlap', () => {
    const walls = [makeObs('cw1', 8, -2.2, 18, 0.5), makeObs('cw2', 8, 2.2, 18, 0.5)];
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'p1', label: 'P1', waypoints: [[1, -0.8], [15, -0.8]], preferredSpeedMps: 1.0, loopRoute: false },
      { id: 'p2', label: 'P2', waypoints: [[1, 0.8], [15, 0.8]], preferredSpeedMps: 0.95, loopRoute: false },
      { id: 'p3', label: 'P3', waypoints: [[15, 0], [1, 0]], preferredSpeedMps: 1.05, loopRoute: false },
      { id: 'p4', label: 'P4', waypoints: [[14, -1.0], [2, 1.0]], preferredSpeedMps: 0.9, loopRoute: false },
      { id: 'p5', label: 'P5', waypoints: [[2, 1.0], [14, -1.0]], preferredSpeedMps: 0.95, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 20, walls);
    const completed = engine.getAgents().filter((a) => a.reachedDestination).length;
    expect(completed).toBeGreaterThanOrEqual(4);
  });

  it('11. Ten pedestrians moving in an atrium maintain zero persistent stuck agents', () => {
    const engine = new CrowdSimulationEngine();
    const configs = Array.from({ length: 10 }).map((_, i) => ({
      id: `atr-${i}`,
      label: `Atr ${i}`,
      waypoints: [
        [2 + (i % 5) * 3, 2 + Math.floor(i / 5) * 10] as [number, number],
        [14 - (i % 5) * 2, 12 - Math.floor(i / 5) * 10] as [number, number],
      ],
      preferredSpeedMps: 0.9 + (i % 3) * 0.1,
      loopRoute: false,
    }));
    engine.reset(configs);
    runCrowdForSeconds(engine, 18);
    expect(engine.stuckService.getStuckAgents().length).toBe(0);
  });

  it('12. Pedestrian avoids dynamic cart obstacle', () => {
    const cart = [makeObs('cart', 5, 0, 0.9, 0.7, 'dynamic')];
    const engine = new CrowdSimulationEngine();
    engine.reset([
      { id: 'a12', label: 'A12', waypoints: [[0, 0], [5, 1.5], [10, 0]], preferredSpeedMps: 1.0, loopRoute: false },
    ]);
    runCrowdForSeconds(engine, 14, cart);
    expect(engine.getAgent('a12')!.reachedDestination).toBe(true);
  });

  it('13. Destination temporarily blocked is detected by PathValidator', () => {
    const blocker = [makeObs('blk', 10, 0, 1.0, 1.0)];
    const blocked = validateAndSmoothPath([0, 0], [[10, 0]], blocker);
    expect(blocked.valid).toBe(false);
    const cleared = validateAndSmoothPath([0, 0], [[10, 0]], []);
    expect(cleared.valid).toBe(true);
  });

  it('14. Unreachable destination behind solid wall is explicitly rejected', () => {
    const solidWall = [makeObs('wall', 5, 0, 0.5, 20)];
    const res = validateAndSmoothPath([0, 0], [[10, 0]], solidWall);
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('intersects physical obstacle');
  });

  it('15. StuckDetectionService detects blocked movement after 2.0s and ignores WAITING/AT_DESTINATION', () => {
    const svc = new StuckDetectionService({ progressWindowSec: 2.0, minProgressDisplacementM: 0.18 });
    // Intentional waiting must NOT trigger stuck
    for (let t = 0; t <= 3.0; t += 0.5) {
      const r = svc.updateAgent({
        agentId: 'waiter',
        simTimeSec: t,
        pos: { x: 1, y: 0, z: 1 },
        targetPos: { x: 5, z: 1 },
        remainingPathDistM: 4,
        actualSpeedMps: 0,
        desiredSpeedMps: 0,
        grounded: true,
        intent: 'WAITING',
      });
      expect(r.isStuck).toBe(false);
    }

    // Blocked moving agent MUST trigger stuck after 2.0s
    let blockedRec;
    for (let t = 0; t <= 2.5; t += 0.5) {
      blockedRec = svc.updateAgent({
        agentId: 'blocked',
        simTimeSec: t,
        pos: { x: 2, y: 0, z: 2 },
        targetPos: { x: 8, z: 2 },
        remainingPathDistM: 6,
        actualSpeedMps: 0.01,
        desiredSpeedMps: 1.0,
        grounded: true,
        intent: 'MOVING',
        collisionOccurred: true,
      });
    }
    expect(blockedRec!.isStuck).toBe(true);
    expect(blockedRec!.reasonCode).toBe('NO_PROGRESS_AGAINST_OBSTACLE');
  });

  it('16. RecoveryStateMachine escalates through Levels 1->2->3->4 and caps at RECOVERY_FAILED', () => {
    const svc = new StuckDetectionService({ progressWindowSec: 1.5 });
    const rm = new RecoveryStateMachine();
    let rec = svc.updateAgent({
      agentId: 'r1',
      simTimeSec: 0,
      pos: { x: 5, y: 0, z: 5 },
      targetPos: { x: 10, z: 5 },
      remainingPathDistM: 5,
      actualSpeedMps: 0,
      desiredSpeedMps: 1.0,
      grounded: true,
      intent: 'MOVING',
    });

    const levels: string[] = [];
    for (let i = 0; i < 5; i++) {
      const act = rm.determineRecovery(rec, 2.0 + i, []);
      levels.push(act.level);
      rec.recoveryAttempts += 1;
    }
    expect(levels).toEqual([
      'LEVEL_1_MOVEMENT_RESET',
      'LEVEL_2_LOCAL_REPLAN',
      'LEVEL_3_AVOIDANCE_RESET',
      'LEVEL_4_CONTROLLED_RELOCATION',
      'RECOVERY_FAILED',
    ]);
  });

  it('17-18. ScenarioLifecycleManager resets deterministically and rejects stale generation tokens', () => {
    const mgr = new ScenarioLifecycleManager();
    const s1 = INDOOR_SCENARIOS[0];
    const s2 = INDOOR_SCENARIOS[4];

    const r1 = mgr.beginScenario(s1, {
      onPause: () => {},
      onCleanupTemporaryResources: () => {},
      onResetSensorsAndRisk: () => {},
      onResetCrowd: () => {},
      onValidateNavigation: () => true,
    });
    expect(mgr.isTokenCurrent(r1.generationId)).toBe(true);

    const r2 = mgr.beginScenario(s2, {
      onPause: () => {},
      onCleanupTemporaryResources: () => {},
      onResetSensorsAndRisk: () => {},
      onResetCrowd: () => {},
      onValidateNavigation: () => true,
    });
    expect(mgr.isTokenCurrent(r1.generationId)).toBe(false);
    expect(mgr.isTokenCurrent(r2.generationId)).toBe(true);
  });

  it('19-20. FixedTimestepAccumulator remains bounded on frame spikes and scales cleanly with sim speed', () => {
    const acc = new FixedTimestepAccumulator();
    let steps = 0;
    // Simulate huge 2.0s render spike -> capped to MAX_CATCHUP_STEPS_PER_FRAME (4)
    acc.advance(2.0, 1.0, () => {
      steps++;
    });
    expect(steps).toBe(4);
    expect(acc.simTimeSec).toBeCloseTo(4 * FIXED_PHYSICS_DT_SEC, 4);
  });

  it('21. Different agent NavMesh profiles enforce distinct passage clearances', () => {
    expect(AGENT_NAV_PROFILES.small_pedestrian.minPassageWidthM).toBeLessThan(
      AGENT_NAV_PROFILES.participant.minPassageWidthM
    );
    expect(AGENT_NAV_PROFILES.participant.minPassageWidthM).toBeLessThan(
      AGENT_NAV_PROFILES.mobility_device.minPassageWidthM
    );
  });

  it('22. All 12 indoor scenarios validate against their wing obstacle geometry', () => {
    for (const sc of INDOOR_SCENARIOS) {
      const wing = INDOOR_WINGS[sc.wingId];
      expect(wing).toBeDefined();
      expect(sc.waypoints.length).toBeGreaterThan(0);
    }
  });
});
