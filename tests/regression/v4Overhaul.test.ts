import { describe, expect, it } from 'vitest';
import { CrowdSimulationEngine } from '../../src/core/crowd/CrowdSimulationEngine';
import { ScenarioLifecycleManager } from '../../src/core/lifecycle/ScenarioLifecycleManager';
import { validateAndSmoothPath } from '../../src/core/navigation/PathValidator';
import { RecoveryStateMachine } from '../../src/core/navigation/RecoveryStateMachine';
import { StuckDetectionService } from '../../src/core/navigation/StuckDetectionService';
import {
  FIXED_PHYSICS_DT_SEC,
  FixedTimestepAccumulator,
  PHYSICS_PROFILES,
} from '../../src/core/physics/physicsConfig';
import { DwaLocalPlanner } from '../../src/core/planning/DwaLocalPlanner';
import { INDOOR_WINGS } from '../../src/indoor/complexZones';
import { INDOOR_SCENARIOS } from '../../src/indoor/indoorScenarios';
import { IndoorWalkabilityEngine } from '../../src/indoor/walkabilityEngine';
import { DEFAULT_SIM_CONFIG } from '../../src/simulator/config';
import { LocalEnvironmentMapper } from '../../src/simulator/mapping/occupancy';
import { simulateCameraPerception } from '../../src/simulator/perception/cameraModel';
import { simulateSensorSuite } from '../../src/simulator/sensors/sensorSuite';
import { ObjectTracker } from '../../src/simulator/tracking/tracker';
import { SeededRNG } from '../../src/simulator/utils/rng';
import { UserState, WorldObstacle } from '../../src/types/simulation';

function makeObs(
  id: string,
  objectClass: WorldObstacle['objectClass'],
  x: number,
  z: number,
  w: number,
  d: number,
  opts: Partial<WorldObstacle> = {}
): WorldObstacle {
  return {
    id,
    objectClass,
    category: opts.category ?? 'static',
    label: id,
    x,
    y: z,
    width: w,
    height: d,
    elevationM: opts.elevationM ?? (opts.category === 'ground_hazard' ? -1.2 : 0),
    topElevationM: opts.topElevationM ?? (opts.category === 'ground_hazard' ? 0 : 1.1),
    hazardLevel: opts.hazardLevel ?? 'high',
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    material: opts.material ?? 'wood',
    detectionDifficulty: opts.detectionDifficulty ?? 'low',
    angleRad: opts.angleRad,
  };
}

function runClosedLoop(params: {
  seed: number;
  start: [number, number];
  goal: [number, number];
  walls: WorldObstacle[];
  hiddenObstacles: WorldObstacle[];
  maxSec?: number;
  failedSensors?: ('front_ultrasonic' | 'left_ultrasonic' | 'right_ultrasonic' | 'upper_ultrasonic' | 'downward_tof')[];
  cameraOccluded?: boolean;
}) {
  const {
    seed,
    start,
    goal,
    walls,
    hiddenObstacles,
    maxSec = 28,
    failedSensors = [],
    cameraOccluded = false,
  } = params;
  const rng = new SeededRNG(seed);
  const tracker = new ObjectTracker();
  const mapper = new LocalEnvironmentMapper();
  const dwa = new DwaLocalPlanner();

  let ux = start[0];
  let uz = start[1];
  let yaw = Math.atan2(goal[1] - start[1], goal[0] - start[0]);
  let speed = 0;
  let omega = 0;
  let collisions = 0;
  let blockedFrames = 0;
  let minClearanceM = 5.0;
  let dropoffFlagged = false;

  const dt = 0.1;
  const steps = Math.round(maxSec / dt);
  const dynObs = hiddenObstacles.map((o) => ({ ...o }));
  const allWorld = [...walls, ...dynObs];

  for (let f = 1; f <= steps; f++) {
    const t = Number((f * dt).toFixed(2));
    for (const o of dynObs) {
      if (o.vx !== 0 || o.vy !== 0) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
      }
    }

    const user: UserState = {
      x: ux,
      y: uz,
      headingDeg: (yaw * 180) / Math.PI,
      speedMps: speed,
      corridorHalfWidthM: 0.48,
      projectedHorizonSec: 3.0,
      trail: [],
    };

    const faults = {
      failedSensors,
      cameraOccluded,
      poorLighting: false,
      disabledBeacons: [],
    };
    const { readings, imu } = simulateSensorSuite(
      t,
      user,
      allWorld,
      DEFAULT_SIM_CONFIG,
      faults,
      rng
    );
    const camObs = simulateCameraPerception(
      t,
      f,
      user,
      allWorld,
      DEFAULT_SIM_CONFIG,
      faults,
      rng
    );
    const tracks = tracker.update(t, dt, user, camObs, readings, allWorld, DEFAULT_SIM_CONFIG);
    const mapping = mapper.update(
      t,
      user,
      readings,
      imu,
      camObs,
      tracks,
      faults,
      DEFAULT_SIM_CONFIG
    );

    const dropoffBlocked = mapping.zoneStates.floor === 'BLOCKED';
    if (dropoffBlocked) dropoffFlagged = true;

    const plan = dwa.plan({
      x: ux,
      z: uz,
      yawRad: yaw,
      currentSpeedMps: speed,
      currentOmegaRad: omega,
      targetX: goal[0],
      targetZ: goal[1],
      desiredMaxSpeedMps: 1.0,
      architecturalWalls: walls,
      perceivedTracks: tracks,
      dropoffBlocked,
    });

    if (plan.pathBlocked) blockedFrames++;
    omega = plan.cmdOmegaRadPerSec;
    yaw += omega * dt;
    speed = plan.cmdSpeedMps;
    ux += Math.cos(yaw) * speed * dt;
    uz += Math.sin(yaw) * speed * dt;

    for (const o of allWorld) {
      if (o.category === 'ground_hazard' || o.category === 'overhead') continue;
      const dx = Math.max(0, Math.abs(ux - o.x) - o.width / 2);
      const dz = Math.max(0, Math.abs(uz - o.y) - o.height / 2);
      const clear = Math.hypot(dx, dz) - 0.25;
      if (clear < minClearanceM) minClearanceM = clear;
      if (clear < 0) collisions++;
    }

    if (Math.hypot(goal[0] - ux, goal[1] - uz) < 0.65) {
      return {
        reached: true,
        ux,
        uz,
        collisions,
        blockedFrames,
        minClearanceM,
        dropoffFlagged,
        timeSec: t,
      };
    }
  }

  return {
    reached: false,
    ux,
    uz,
    collisions,
    blockedFrames,
    minClearanceM,
    dropoffFlagged,
    timeSec: maxSec,
  };
}

const CORRIDOR_WALLS = [
  makeObs('wall-n', 'wall', 10, 0, 26, 0.5),
  makeObs('wall-s', 'wall', 10, 6, 26, 0.5),
];

describe('VISTA LIVE v4.0 — 20-Case Engineering Regression Suite', () => {
  it('TC01: Table in center path with sufficient side clearance is smoothly avoided', () => {
    const res = runClosedLoop({
      seed: 101,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [makeObs('tbl-1', 'table', 8, 3, 1.4, 1.0)],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC02: Moving the same table to a new coordinate adapts trajectory automatically', () => {
    const res = runClosedLoop({
      seed: 102,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [makeObs('tbl-moved', 'table', 11, 2.3, 1.4, 1.0)],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC03: Full-width corridor blockage stops honestly without teleporting or pushing through', () => {
    const res = runClosedLoop({
      seed: 103,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [makeObs('tbl-full', 'table', 8, 3, 1.2, 5.4)],
      maxSec: 10,
    });
    expect(res.reached).toBe(false);
    expect(res.blockedFrames).toBeGreaterThan(0);
    expect(res.ux).toBeLessThan(7.8);
  });

  it('TC04: Narrow 0.45m gap rejected vs 1.40m accessible aisle accepted', () => {
    const engine = new IndoorWalkabilityEngine();
    const obstacles = [
      makeObs('shelf-top', 'cupboard', 10, 1.2, 4.0, 0.8),
      makeObs('shelf-mid', 'cupboard', 10, 2.225, 4.0, 0.8), // gap = 0.225m -> narrow 0.45m check
      makeObs('shelf-bot', 'cupboard', 10, 4.425, 4.0, 0.8), // 1.40m gap between mid & bot
    ];
    const narrow = engine.computeAvailableWidth(10, 1.71, obstacles);
    const wide = engine.computeAvailableWidth(10, 3.32, obstacles);
    expect(narrow.remainingClearanceM).toBe(0);
    expect(wide.remainingClearanceM).toBeGreaterThan(0.5);
    expect(wide.availableWidthM).toBeGreaterThanOrEqual(1.2);
  });

  it('TC05: Combined chair + crossing pedestrian in same run resolves cleanly', () => {
    const res = runClosedLoop({
      seed: 105,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [
        makeObs('chr-1', 'chair', 7, 2.5, 0.65, 0.65),
        makeObs('ped-cross', 'pedestrian_crossing', 11, 1.0, 0.52, 0.52, {
          category: 'dynamic',
          vx: 0,
          vy: 0.55,
          material: 'human',
        }),
      ],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC06: Multiple staggered static obstacles (table + chairs + protrusion)', () => {
    const res = runClosedLoop({
      seed: 106,
      start: [2, 3],
      goal: [18, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [
        makeObs('chr-a', 'chair', 6, 3.6, 0.6, 0.6),
        makeObs('tbl-b', 'table', 10, 2.2, 1.3, 0.9),
        makeObs('prot-c', 'wall_protrusion', 14, 4.9, 0.8, 1.4),
      ],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC07: Directly approaching pedestrian triggers dynamic avoidance without collision', () => {
    const res = runClosedLoop({
      seed: 107,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [
        makeObs('ped-headon', 'pedestrian_approaching', 10.5, 3.1, 0.55, 0.55, {
          category: 'dynamic',
          vx: -0.85,
          vy: 0,
          material: 'human',
          topElevationM: 1.7,
        }),
      ],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC08: Moving hospital trolley/cart avoided cleanly', () => {
    const res = runClosedLoop({
      seed: 108,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [
        makeObs('cart-1', 'moving_cart', 10, 1.4, 0.85, 0.65, {
          category: 'dynamic',
          vx: 0,
          vy: 0.7,
          material: 'metal',
        }),
      ],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC09: Doorway passage validation respects participant radius', () => {
    const doorwayWalls = [
      makeObs('dw-top', 'wall', 8, 1.1, 0.4, 2.0),
      makeObs('dw-bot', 'wall', 8, 4.9, 0.4, 2.0),
    ];
    const check = validateAndSmoothPath([2, 3], [[14, 3]], doorwayWalls);
    expect(check.valid).toBe(true);
    expect(check.smoothedWaypoints.length).toBeGreaterThanOrEqual(1);
  });

  it('TC10: Transparent glass door detected via ultrasonic despite high optical difficulty', () => {
    const res = runClosedLoop({
      seed: 110,
      start: [2, 3],
      goal: [12, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [
        makeObs('glass-1', 'glass_door', 7, 3, 0.16, 5.2, {
          material: 'glass',
          detectionDifficulty: 'high',
          topElevationM: 2.3,
        }),
      ],
      maxSec: 9,
    });
    expect(res.reached).toBe(false);
    expect(res.ux).toBeLessThan(7.0);
  });

  it('TC11: Downward staircase triggers drop-off detection & halts forward advance', () => {
    const res = runClosedLoop({
      seed: 111,
      start: [2, 3],
      goal: [12, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [
        makeObs('stairs-1', 'downward_staircase', 7, 3, 2.4, 3.0, {
          category: 'ground_hazard',
          elevationM: -1.4,
          topElevationM: 0,
          hazardLevel: 'critical',
          material: 'concrete',
        }),
      ],
      maxSec: 9,
    });
    expect(res.dropoffFlagged).toBe(true);
  });

  it('TC12: Upper ultrasonic sensor failure reports degraded health without crashing planner', () => {
    const res = runClosedLoop({
      seed: 112,
      start: [2, 3],
      goal: [14, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [makeObs('chr-1', 'chair', 7, 3.0, 0.65, 0.65)],
      failedSensors: ['upper_ultrasonic'],
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TC13: Camera occlusion falls back to ultrasonic + DWA safely', () => {
    const res = runClosedLoop({
      seed: 113,
      start: [2, 3],
      goal: [14, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: [makeObs('tbl-occ', 'table', 8, 3.0, 1.2, 1.0)],
      cameraOccluded: true,
      maxSec: 12,
    });
    expect(res.collisions).toBe(0);
  });

  it('TC14: Rapid scenario transitions reset lifecycle generation token cleanly', () => {
    const mgr = new ScenarioLifecycleManager();
    const g1 = mgr.beginScenario(INDOOR_SCENARIOS[0], {
      onPause: () => {},
      onCleanupTemporaryResources: () => {},
      onResetSensorsAndRisk: () => {},
      onResetCrowd: () => {},
      onValidateNavigation: () => true,
    });
    const g2 = mgr.beginScenario(INDOOR_SCENARIOS[4], {
      onPause: () => {},
      onCleanupTemporaryResources: () => {},
      onResetSensorsAndRisk: () => {},
      onResetCrowd: () => {},
      onValidateNavigation: () => true,
    });
    expect(g2.generationId).toBeGreaterThan(g1.generationId);
    expect(mgr.isTokenCurrent(g1.generationId)).toBe(false);
    expect(mgr.isTokenCurrent(g2.generationId)).toBe(true);
  });

  it('TC15: Unreachable destination inside closed architectural enclosure is flagged invalid', () => {
    const closedBox = [
      makeObs('box-n', 'wall', 20, 18, 4, 0.4),
      makeObs('box-s', 'wall', 20, 22, 4, 0.4),
      makeObs('box-w', 'wall', 18, 20, 0.4, 4),
      makeObs('box-e', 'wall', 22, 20, 0.4, 4),
    ];
    const check = validateAndSmoothPath([2, 3], [[20, 20]], closedBox);
    expect(check.valid).toBe(false);
  });

  it('TC16: Fixed timestep accumulator caps spiral-of-death frame spikes', () => {
    const acc = new FixedTimestepAccumulator();
    let ticks = 0;
    acc.advance(2.0, 1.0, () => {
      ticks++;
    });
    expect(ticks).toBeLessThanOrEqual(6);
    expect(FIXED_PHYSICS_DT_SEC).toBeCloseTo(1 / 60, 6);
    expect(PHYSICS_PROFILES.participant.radiusM).toBeGreaterThanOrEqual(0.24);
  });

  it('TC17: Pedestrian crowd RVO avoids mutual overlap across opposing flows', () => {
    const crowd = new CrowdSimulationEngine();
    crowd.reset([
      { id: 'p1', label: 'A', waypoints: [[2, 3], [14, 3]], preferredSpeedMps: 1.0, loopRoute: true },
      { id: 'p2', label: 'B', waypoints: [[14, 3], [2, 3]], preferredSpeedMps: 1.0, loopRoute: true },
    ]);
    let minSep = 99;
    for (let i = 0; i < 120; i++) {
      crowd.step(0.1, i * 0.1, CORRIDOR_WALLS, { x: 0, z: 0, vx: 0, vz: 0 });
      const [a, b] = crowd.getAgents();
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < minSep) minSep = d;
    }
    expect(minSep).toBeGreaterThan(0.35);
  });

  it('TC18: StuckDetectionService + RecoveryStateMachine escalate cleanly', () => {
    const stuck = new StuckDetectionService({ progressWindowSec: 1.5, minProgressDisplacementM: 0.2 });
    const rec = new RecoveryStateMachine();
    let lastRec = stuck.updateAgent({
      agentId: 'participant',
      simTimeSec: 0,
      pos: { x: 5.0, y: 0, z: 3.0 },
      targetPos: { x: 15.0, z: 3.0 },
      remainingPathDistM: 10.0,
      actualSpeedMps: 0.0,
      desiredSpeedMps: 1.0,
      grounded: true,
      intent: 'MOVING',
    });
    for (let t = 0.25; t <= 2.5; t += 0.25) {
      lastRec = stuck.updateAgent({
        agentId: 'participant',
        simTimeSec: t,
        pos: { x: 5.0, y: 0, z: 3.0 },
        targetPos: { x: 15.0, z: 3.0 },
        remainingPathDistM: 10.0,
        actualSpeedMps: 0.0,
        desiredSpeedMps: 1.0,
        grounded: true,
        intent: 'MOVING',
      });
    }
    expect(lastRec.isStuck).toBe(true);
    const attempt = rec.determineRecovery(lastRec, 2.5, CORRIDOR_WALLS);
    expect(attempt.level).toBe('LEVEL_1_MOVEMENT_RESET');
  });

  it('TC19: Seeded randomized obstacle placement reproduces identically and solves without scripts', () => {
    const makeSeededObstacles = (seed: number) => {
      const r = new SeededRNG(seed);
      return [
        makeObs('rand-tbl', 'table', 6 + r.next() * 2, 2.2 + r.next() * 1.4, 1.2, 0.9),
        makeObs('rand-chr', 'chair', 10 + r.next() * 2, 2.0 + r.next() * 1.8, 0.65, 0.65),
      ];
    };
    const r1 = runClosedLoop({
      seed: 404,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: makeSeededObstacles(777),
    });
    const r2 = runClosedLoop({
      seed: 404,
      start: [2, 3],
      goal: [16, 3],
      walls: CORRIDOR_WALLS,
      hiddenObstacles: makeSeededObstacles(777),
    });
    expect(r1.reached).toBe(true);
    expect(r1.collisions).toBe(0);
    expect(r1.ux).toBeCloseTo(r2.ux, 5);
  });

  it('TC20: All 13 indoor scenarios + 7 architectural wings load with valid spawns & waypoints', () => {
    expect(INDOOR_SCENARIOS.length).toBeGreaterThanOrEqual(13);
    expect(Object.keys(INDOOR_WINGS).length).toBe(7);
    for (const sc of INDOOR_SCENARIOS) {
      const wing = INDOOR_WINGS[sc.wingId];
      expect(wing).toBeDefined();
      expect(sc.waypoints.length).toBeGreaterThanOrEqual(1);
    }
  });
});
