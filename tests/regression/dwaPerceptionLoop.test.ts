import { describe, expect, it } from 'vitest';
import { ScenarioLifecycleManager } from '../../src/core/lifecycle/ScenarioLifecycleManager';
import { DwaLocalPlanner } from '../../src/core/planning/DwaLocalPlanner';
import { INDOOR_SCENARIOS } from '../../src/indoor/indoorScenarios';
import { IndoorWalkabilityEngine } from '../../src/indoor/walkabilityEngine';
import { DEFAULT_SIM_CONFIG } from '../../src/simulator/config';
import { LocalEnvironmentMapper } from '../../src/simulator/mapping/occupancy';
import { simulateCameraPerception } from '../../src/simulator/perception/cameraModel';
import { simulateSensorSuite } from '../../src/simulator/sensors/sensorSuite';
import { ObjectTracker } from '../../src/simulator/tracking/tracker';
import { SeededRNG } from '../../src/simulator/utils/rng';
import { UserState, WorldObstacle } from '../../src/types/simulation';

function makeStaticObs(
  id: string,
  objectClass: WorldObstacle['objectClass'],
  x: number,
  z: number,
  w: number,
  d: number,
  material: WorldObstacle['material'] = 'wood',
  category: WorldObstacle['category'] = 'static'
): WorldObstacle {
  return {
    id,
    objectClass,
    category,
    label: id,
    x,
    y: z,
    width: w,
    height: d,
    elevationM: category === 'ground_hazard' ? -1.2 : 0,
    topElevationM: category === 'ground_hazard' ? 0 : 1.1,
    hazardLevel: category === 'ground_hazard' ? 'critical' : 'high',
    vx: 0,
    vy: 0,
    material,
    detectionDifficulty: material === 'glass' ? 'high' : 'low',
  };
}

/**
 * Closed-loop perception -> tracking -> DWA planning -> kinematic step simulator
 * (Perception never receives hidden obstacle positions directly; it only receives
 * architectural walls + camera/ultrasonic/ToF observations).
 */
function runClosedLoopTrial(params: {
  seed: number;
  start: [number, number];
  goal: [number, number];
  walls: WorldObstacle[];
  hiddenObstacles: WorldObstacle[];
  maxSec?: number;
}) {
  const { seed, start, goal, walls, hiddenObstacles, maxSec = 16 } = params;
  const rng = new SeededRNG(seed);
  const tracker = new ObjectTracker();
  const mapper = new LocalEnvironmentMapper();
  const dwa = new DwaLocalPlanner();

  let ux = start[0];
  let uz = start[1];
  let yaw = Math.atan2(goal[1] - start[1], goal[0] - start[0]);
  let speed = 0;
  let omega = 0;
  let minClearanceM = 5.0;
  let collisions = 0;
  let blockedCount = 0;
  let distTravelled = 0;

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
      corridorHalfWidthM: 0.45,
      projectedHorizonSec: 3.5,
      trail: [],
    };

    const { readings, imu } = simulateSensorSuite(
      t,
      user,
      allWorld,
      DEFAULT_SIM_CONFIG,
      { failedSensors: [], cameraOccluded: false, poorLighting: false, disabledBeacons: [] },
      rng
    );
    const camObs = simulateCameraPerception(
      t,
      f,
      user,
      allWorld,
      DEFAULT_SIM_CONFIG,
      { failedSensors: [], cameraOccluded: false, poorLighting: false, disabledBeacons: [] },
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
      { failedSensors: [], cameraOccluded: false, poorLighting: false, disabledBeacons: [] },
      DEFAULT_SIM_CONFIG
    );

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
      dropoffBlocked: mapping.zoneStates.floor === 'BLOCKED',
    });

    if (plan.pathBlocked) blockedCount++;
    if (plan.chosenCandidate && plan.chosenCandidate.minClearanceM < minClearanceM) {
      minClearanceM = plan.chosenCandidate.minClearanceM;
    }

    speed = plan.cmdSpeedMps;
    omega = plan.cmdOmegaRadPerSec;
    yaw += omega * dt;
    const nx = ux + Math.cos(yaw) * speed * dt;
    const nz = uz + Math.sin(yaw) * speed * dt;
    distTravelled += Math.hypot(nx - ux, nz - uz);
    ux = nx;
    uz = nz;

    for (const o of allWorld) {
      if (o.category === 'overhead' || o.category === 'ground_hazard') continue;
      if (Math.abs(ux - o.x) < o.width / 2 + 0.25 && Math.abs(uz - o.y) < o.height / 2 + 0.25) {
        collisions++;
      }
    }

    if (Math.hypot(goal[0] - ux, goal[1] - uz) < 0.6) {
      return {
        reached: true,
        travelTimeSec: t,
        distTravelled: Number(distTravelled.toFixed(2)),
        collisions,
        minClearanceM,
        blockedCount,
        finalDist: Number(Math.hypot(goal[0] - ux, goal[1] - uz).toFixed(2)),
      };
    }
  }

  return {
    reached: false,
    travelTimeSec: maxSec,
    distTravelled: Number(distTravelled.toFixed(2)),
    collisions,
    minClearanceM,
    blockedCount,
    finalDist: Number(Math.hypot(goal[0] - ux, goal[1] - uz).toFixed(2)),
  };
}

describe('Closed-Loop Perception -> DWA Trajectory Regression (Tests A–J)', () => {
  const corridorWalls = [
    makeStaticObs('wall-n', 'wall', 6, -2.5, 16, 0.4, 'concrete'),
    makeStaticObs('wall-s', 'wall', 6, 2.5, 16, 0.4, 'concrete'),
  ];

  it('TEST A — Static Table: perceives table in path and navigates around it without colliding', () => {
    for (const seed of [101, 202, 303]) {
      const table = makeStaticObs('table-1', 'table', 5.0, 0.0, 1.4, 0.9);
      const res = runClosedLoopTrial({
        seed,
        start: [1.0, 0.0],
        goal: [10.0, 0.0],
        walls: corridorWalls,
        hiddenObstacles: [table],
        maxSec: 18,
      });
      expect(res.collisions).toBe(0);
      expect(res.reached).toBe(true);
    }
  });

  it('TEST B — Table in Narrow Corridor: selects traversable side when one exists, stops when both blocked', () => {
    // Table leaves wide gap on +Z side (z > 0.5) and narrow gap on -Z side
    const offsetTable = makeStaticObs('table-narrow', 'table', 5.0, -1.2, 1.2, 1.8);
    const passable = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [9.5, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [offsetTable],
      maxSec: 22,
    });
    expect(passable.reached).toBe(true);

    // Wide table completely spanning corridor -> must stop and report blocked
    const fullBlocker = makeStaticObs('table-full', 'table', 5.0, 0.0, 1.2, 4.4);
    const blocked = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [9.5, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [fullBlocker],
      maxSec: 8,
    });
    expect(blocked.reached).toBe(false);
    expect(blocked.blockedCount).toBeGreaterThan(0);
  });

  it('TEST C — Pedestrian Approach: anticipates approaching pedestrian and passes without collision', () => {
    const ped: WorldObstacle = {
      ...makeStaticObs('ped-1', 'pedestrian_approaching', 9.0, 0.0, 0.55, 0.55, 'human', 'dynamic'),
      topElevationM: 1.7,
      vx: -0.9,
      vy: 0,
    };
    const res = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [10.0, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [ped],
      maxSec: 18,
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TEST D — Pedestrian Plus Table: avoids both static table and moving pedestrian simultaneously', () => {
    const table = makeStaticObs('table-d', 'table', 4.8, -0.7, 1.2, 0.8);
    const ped: WorldObstacle = {
      ...makeStaticObs('ped-d', 'pedestrian_approaching', 9.5, 0.6, 0.55, 0.55, 'human', 'dynamic'),
      topElevationM: 1.7,
      vx: -0.8,
      vy: 0,
    };
    const res = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [10.5, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [table, ped],
      maxSec: 20,
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TEST E — Multiple Static Obstacles: chair, table, and protrusion navigated cleanly', () => {
    const chair = makeStaticObs('chair-e', 'chair', 3.5, 0.6, 0.6, 0.6);
    const table = makeStaticObs('table-e', 'table', 6.5, -0.6, 1.2, 0.8);
    const prot = makeStaticObs('prot-e', 'wall_protrusion', 8.5, 1.5, 0.7, 1.2, 'concrete');
    const res = runClosedLoopTrial({
      seed: 42,
      start: [1.0, 0.0],
      goal: [11.0, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [chair, table, prot],
      maxSec: 20,
    });
    expect(res.reached).toBe(true);
    expect(res.collisions).toBe(0);
  });

  it('TEST F — Moving Cart: crossing cart trajectory triggers predictive avoidance', () => {
    const cart: WorldObstacle = {
      ...makeStaticObs('cart-f', 'moving_cart', 5.5, -1.8, 0.9, 0.7, 'metal', 'dynamic'),
      vx: 0,
      vy: 0.75,
    };
    const res = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [10.0, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [cart],
      maxSec: 18,
    });
    expect(res.reached).toBe(true);
  });

  it('TEST G — Glass Door: physical ultrasonic detects transparent barrier and prevents walkthrough', () => {
    const glass = makeStaticObs('glass-g', 'glass_door', 5.5, 0.0, 0.16, 4.4, 'glass');
    const res = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [9.0, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [glass],
      maxSec: 10,
    });
    expect(res.collisions).toBe(0);
    expect(res.blockedCount).toBeGreaterThan(0);
  });

  it('TEST H — Drop-Off: downward staircase triggers ToF floor discontinuity stop before pit', () => {
    const stairs = makeStaticObs('stairs-h', 'downward_staircase', 5.5, 0.0, 2.4, 3.0, 'concrete', 'ground_hazard');
    const res = runClosedLoopTrial({
      seed: 202705,
      start: [1.0, 0.0],
      goal: [9.0, 0.0],
      walls: corridorWalls,
      hiddenObstacles: [stairs],
      maxSec: 10,
    });
    expect(res.blockedCount).toBeGreaterThan(0);
    expect(res.reached).toBe(false);
  });

  it('TEST I — Narrow Doorway: measures clearance and rejects passage narrower than 0.60m', () => {
    const engine = new IndoorWalkabilityEngine();
    const narrowDoorWalls = [
      makeStaticObs('door-n', 'wall', 5, -1.25, 0.4, 2.0, 'concrete'),
      makeStaticObs('door-s', 'wall', 5, 1.25, 0.4, 2.0, 'concrete'),
    ];
    (engine as unknown as { staticObstacles: WorldObstacle[] }).staticObstacles = narrowDoorWalls;
    // Gap between -0.25 and +0.25 is 0.50m (< 0.60m participant width)
    const clr = engine.computeAvailableWidth(5, 0);
    expect(clr.availableWidthM).toBeCloseTo(0.5, 1);
    expect(clr.remainingClearanceM).toBe(0);
  });

  it('TEST J — Scenario Reset: lifecycle manager invalidates stale tokens and resets cleanly', () => {
    const mgr = new ScenarioLifecycleManager();
    const r1 = mgr.beginScenario(INDOOR_SCENARIOS[0], {
      onPause: () => {},
      onCleanupTemporaryResources: () => {},
      onResetSensorsAndRisk: () => {},
      onResetCrowd: () => {},
      onValidateNavigation: () => true,
    });
    const r2 = mgr.beginScenario(INDOOR_SCENARIOS[4], {
      onPause: () => {},
      onCleanupTemporaryResources: () => {},
      onResetSensorsAndRisk: () => {},
      onResetCrowd: () => {},
      onValidateNavigation: () => true,
    });
    expect(mgr.isTokenCurrent(r1.generationId)).toBe(false);
    expect(mgr.isTokenCurrent(r2.generationId)).toBe(true);
  });
});
