import { TrackedObject, WorldObstacle } from '../../types/simulation';

export interface DwaCandidate {
  vMps: number;
  omegaRadPerSec: number;
  points: Array<[number, number]>;
  valid: boolean;
  score: number;
  minClearanceM: number;
  rejectionReason?: string;
}

export interface DwaPlanResult {
  cmdSpeedMps: number;
  cmdOmegaRadPerSec: number;
  pathBlocked: boolean;
  statusMessage: string;
  chosenCandidate: DwaCandidate | null;
  candidates: DwaCandidate[];
  inflatedObstacles: Array<{
    id: string;
    x: number;
    z: number;
    halfW: number;
    halfD: number;
    isDynamic: boolean;
  }>;
  timelineEvents: string[];
}

export interface DwaConfig {
  participantRadiusM: number;
  safetyMarginM: number;
  maxSpeedMps: number;
  maxAccelMps2: number;
  maxDecelMps2: number;
  maxAngularVelRad: number;
  horizonSec: number;
  simDtSec: number;
}

export const DEFAULT_DWA_CONFIG: DwaConfig = {
  participantRadiusM: 0.28,
  safetyMarginM: 0.14,
  maxSpeedMps: 1.2,
  maxAccelMps2: 2.2,
  maxDecelMps2: 3.5,
  maxAngularVelRad: 2.2,
  horizonSec: 1.0,
  simDtSec: 0.2,
};

/**
 * Dynamic Window Approach (DWA) Local Trajectory Planner.
 * Consumes ONLY:
 * - Current participant pose & velocity
 * - Known building architectural walls (from building floor map)
 * - Perceived & tracked obstacles (from camera + ultrasonic + ToF + tracker)
 */
export class DwaLocalPlanner {
  private config: DwaConfig;
  private lastPreferredTurnSign = 0; // -1 left, +1 right, 0 straight (hysteresis)
  private noProgressStreak = 0;
  private minGoalDistM = Infinity;
  private lastGoal: { x: number; z: number } | null = null;
  private timeline: string[] = [];

  constructor(config: Partial<DwaConfig> = {}) {
    this.config = { ...DEFAULT_DWA_CONFIG, ...config };
  }

  reset(): void {
    this.lastPreferredTurnSign = 0;
    this.noProgressStreak = 0;
    this.minGoalDistM = Infinity;
    this.lastGoal = null;
    this.timeline = [];
  }

  private pushTimeline(msg: string): void {
    if (this.timeline[0] !== msg) {
      this.timeline.unshift(msg);
      if (this.timeline.length > 12) this.timeline.length = 12;
    }
  }

  plan(params: {
    x: number;
    z: number;
    yawRad: number;
    currentSpeedMps: number;
    currentOmegaRad: number;
    targetX: number;
    targetZ: number;
    desiredMaxSpeedMps: number;
    architecturalWalls: WorldObstacle[];
    perceivedTracks: TrackedObject[];
    dropoffBlocked: boolean;
  }): DwaPlanResult {
    const {
      x,
      z,
      yawRad,
      currentSpeedMps,
      currentOmegaRad,
      targetX,
      targetZ,
      desiredMaxSpeedMps,
      architecturalWalls,
      perceivedTracks,
      dropoffBlocked,
    } = params;

    const goalChanged =
      !this.lastGoal ||
      Math.hypot(targetX - this.lastGoal.x, targetZ - this.lastGoal.z) > 0.35;
    if (goalChanged) {
      this.lastGoal = { x: targetX, z: targetZ };
      this.minGoalDistM = Infinity;
      this.noProgressStreak = 0;
    }

    const distToGoal = Math.hypot(targetX - x, targetZ - z);
    if (distToGoal < 0.45) {
      return {
        cmdSpeedMps: 0,
        cmdOmegaRadPerSec: 0,
        pathBlocked: false,
        statusMessage: 'Arrived at waypoint',
        chosenCandidate: null,
        candidates: [],
        inflatedObstacles: [],
        timelineEvents: this.timeline,
      };
    }

    if (dropoffBlocked) {
      this.pushTimeline('Drop-off detected -> Emergency stop');
      return {
        cmdSpeedMps: 0,
        cmdOmegaRadPerSec: 0,
        pathBlocked: true,
        statusMessage: 'Stopped: Floor drop-off ahead',
        chosenCandidate: null,
        candidates: [],
        inflatedObstacles: [],
        timelineEvents: this.timeline,
      };
    }

    const inflate = this.config.participantRadiusM + this.config.safetyMarginM;
    const inflatedObstacles: DwaPlanResult['inflatedObstacles'] = [];

    for (const w of architecturalWalls) {
      if (w.category === 'overhead') continue;
      if (
        !Number.isFinite(w.x) ||
        !Number.isFinite(w.y) ||
        !Number.isFinite(w.width) ||
        !Number.isFinite(w.height) ||
        w.width <= 0 ||
        w.height <= 0
      ) continue;
      if (Math.hypot(w.x - x, w.y - z) > 14) continue;
      inflatedObstacles.push({
        id: w.id,
        x: w.x,
        z: w.y,
        halfW: w.width / 2 + inflate,
        halfD: w.height / 2 + inflate,
        isDynamic: false,
      });
    }

    for (const trk of perceivedTracks) {
      if (trk.visibilityStatus === 'lost' || trk.category === 'overhead') continue;

      // A mapped static chair/table/etc. is already represented by the floor-plan
      // obstacle. Avoid inflating the same object twice when perception also tracks it.
      const alreadyMapped =
        trk.category === 'static' &&
        architecturalWalls.some(
          (o) =>
            o.category === 'static' &&
            o.objectClass === trk.objectClass &&
            Math.hypot(o.x - trk.x, o.y - trk.y) < 0.35
        );
      if (alreadyMapped) continue;

      if (
        !Number.isFinite(trk.x) ||
        !Number.isFinite(trk.y) ||
        !Number.isFinite(trk.width) ||
        !Number.isFinite(trk.height) ||
        trk.width <= 0 ||
        trk.height <= 0
      ) continue;

      const isDyn = trk.category === 'dynamic' && Math.hypot(trk.vx, trk.vy) > 0.18;
      const dynPad = isDyn ? 0.35 : 0;
      inflatedObstacles.push({
        id: trk.id,
        x: trk.x,
        z: trk.y,
        halfW: trk.width / 2 + inflate + dynPad,
        halfD: trk.height / 2 + inflate + dynPad,
        isDynamic: isDyn,
      });
    }

    if (perceivedTracks.length > 0) {
      this.pushTimeline(`Tracking ${perceivedTracks.length} object(s) -> Evaluating trajectories`);
    }

    const maxV = Math.min(desiredMaxSpeedMps, this.config.maxSpeedMps);
    const vSamples = [0.3 * maxV, 0.65 * maxV, maxV];
    const maxOmega = this.config.maxAngularVelRad;
    const omegaSamples = [-1, -0.75, -0.52, -0.32, -0.16, 0, 0.16, 0.32, 0.52, 0.75, 1]
      .map((scale) => Number((scale * maxOmega).toFixed(3)));

    const candidates: DwaCandidate[] = [];
    let bestCandidate: DwaCandidate | null = null;
    const goalHeading = Math.atan2(targetZ - z, targetX - x);

    for (const v of vSamples) {
      for (const omega of omegaSamples) {
        const cand = this.simulateCandidate(
          x,
          z,
          yawRad,
          v,
          omega,
          currentOmegaRad,
          targetX,
          targetZ,
          inflatedObstacles,
          perceivedTracks
        );
        candidates.push(cand);
        if (cand.valid && (!bestCandidate || cand.score > bestCandidate.score)) {
          bestCandidate = cand;
        }
      }
    }

    if (!bestCandidate) {
      // If forward trajectories are blocked but the current footprint is clear,
      // turn in place rather than creeping into a table or wall while searching.
      const currentFootprintClear = inflatedObstacles.every(
        (obs) => signedAabbClearance(x, z, obs.x, obs.z, obs.halfW, obs.halfD) > 0.02
      );
      if (currentFootprintClear) {
        for (const testSign of [this.lastPreferredTurnSign || 1, -(this.lastPreferredTurnSign || 1)]) {
          const testYaw = yawRad + testSign * 0.85;
          if (Math.abs(normalizeAngle(testYaw - goalHeading)) > 1.1) continue;
          this.lastPreferredTurnSign = testSign;
          this.pushTimeline('Forward path blocked -> safe in-place reorientation');
          return {
            cmdSpeedMps: 0,
            cmdOmegaRadPerSec: testSign * Math.min(1.4, maxOmega),
            pathBlocked: false,
            statusMessage: 'Rotating toward clear passage',
            chosenCandidate: null,
            candidates,
            inflatedObstacles,
            timelineEvents: this.timeline,
          };
        }
      }

      this.pushTimeline('Forward trajectories blocked -> Stopping / yielding');
      return {
        cmdSpeedMps: 0,
        cmdOmegaRadPerSec: 0,
        pathBlocked: true,
        statusMessage: 'Path blocked — insufficient clearance',
        chosenCandidate: null,
        candidates,
        inflatedObstacles,
        timelineEvents: this.timeline,
      };
    }

    if (distToGoal < this.minGoalDistM - 0.15) {
      this.minGoalDistM = distToGoal;
      this.noProgressStreak = 0;
    } else {
      this.noProgressStreak += 1;
    }

    if (this.noProgressStreak >= 30 && bestCandidate.vMps < 0.35) {
      this.pushTimeline('Sustained zero net progress toward goal -> Path blocked');
      return {
        cmdSpeedMps: 0,
        cmdOmegaRadPerSec: 0,
        pathBlocked: true,
        statusMessage: 'Path blocked — insufficient clearance',
        chosenCandidate: null,
        candidates,
        inflatedObstacles,
        timelineEvents: this.timeline,
      };
    }

    if (Math.abs(bestCandidate.omegaRadPerSec) > 0.2) {
      this.lastPreferredTurnSign = Math.sign(bestCandidate.omegaRadPerSec);
    } else if (Math.abs(normalizeAngle(goalHeading - yawRad)) < 0.15) {
      this.lastPreferredTurnSign = 0;
    }

    const maxStepV = this.config.maxAccelMps2 * 0.15;
    const cmdSpeedMps =
      bestCandidate.vMps > currentSpeedMps
        ? Math.min(bestCandidate.vMps, currentSpeedMps + maxStepV)
        : bestCandidate.vMps;

    if (Math.abs(bestCandidate.omegaRadPerSec) > 0.25) {
      this.pushTimeline(
        `Selected ${bestCandidate.omegaRadPerSec < 0 ? 'left' : 'right'} avoidance trajectory (clr ${bestCandidate.minClearanceM.toFixed(2)}m)`
      );
    }

    return {
      cmdSpeedMps: Number(cmdSpeedMps.toFixed(2)),
      cmdOmegaRadPerSec: Number(bestCandidate.omegaRadPerSec.toFixed(2)),
      pathBlocked: false,
      statusMessage:
        Math.abs(bestCandidate.omegaRadPerSec) > 0.25
          ? `Avoiding obstacle (clearance ${bestCandidate.minClearanceM.toFixed(2)}m)`
          : 'Following planned trajectory',
      chosenCandidate: bestCandidate,
      candidates,
      inflatedObstacles,
      timelineEvents: this.timeline,
    };
  }

  private simulateCandidate(
    x0: number,
    z0: number,
    yaw0: number,
    v: number,
    omega: number,
    currentOmegaRad: number,
    targetX: number,
    targetZ: number,
    inflatedObstacles: DwaPlanResult['inflatedObstacles'],
    perceivedTracks: TrackedObject[]
  ): DwaCandidate {
    const steps = Math.max(1, Math.ceil(this.config.horizonSec / this.config.simDtSec));
    const stepDt = this.config.horizonSec / steps;
    const points: Array<[number, number]> = [[x0, z0]];

    let px = x0;
    let pz = z0;
    let pyaw = yaw0;
    let minClearanceM = 5.0;
    const previousClearances = inflatedObstacles.map((obs) =>
      signedAabbClearance(x0, z0, obs.x, obs.z, obs.halfW, obs.halfD)
    );

    for (let s = 1; s <= steps; s++) {
      // Sub-step by distance as well as time. This prevents a fast candidate from
      // jumping across a narrow obstacle between two coarse prediction samples.
      const subSteps = Math.max(1, Math.ceil(Math.abs(v) * stepDt / 0.10));
      const subDt = stepDt / subSteps;

      for (let sub = 1; sub <= subSteps; sub++) {
        const t = (s - 1) * stepDt + sub * subDt;
        pyaw = normalizeAngle(pyaw + omega * subDt);
        px += Math.cos(pyaw) * v * subDt;
        pz += Math.sin(pyaw) * v * subDt;
        points.push([px, pz]);

        for (let i = 0; i < inflatedObstacles.length; i++) {
          const obs = inflatedObstacles[i];
          let ox = obs.x;
          let oz = obs.z;

          if (obs.isDynamic) {
            const trk = perceivedTracks.find((tr) => tr.id === obs.id);
            if (trk) {
              ox = trk.x + trk.vx * t;
              oz = trk.y + trk.vy * t;
            }
          }

          const clearance = signedAabbClearance(px, pz, ox, oz, obs.halfW, obs.halfD);
          const previous = previousClearances[i];

          // If a scene starts within the conservative safety margin, allow only
          // motion that holds or increases clearance; never allow deeper penetration.
          if (clearance <= 0 && clearance < previous - 0.005) {
            return {
              vMps: v,
              omegaRadPerSec: omega,
              points,
              valid: false,
              score: -Infinity,
              minClearanceM: 0,
              rejectionReason: `Intersects ${obs.id} at t=${t.toFixed(2)}s`,
            };
          }

          previousClearances[i] = clearance;
          if (clearance > 0 && clearance < minClearanceM) {
            minClearanceM = clearance;
          }
        }
      }
    }

    const startDist = Math.hypot(targetX - x0, targetZ - z0);
    const endDist = Math.hypot(targetX - px, targetZ - pz);
    const progress = startDist - endDist;

    // Reject trajectories that retreat significantly away from the goal
    if (progress < -0.55) {
      return {
        vMps: v,
        omegaRadPerSec: omega,
        points,
        valid: false,
        score: -Infinity,
        minClearanceM: 0,
        rejectionReason: 'Retreating away from goal',
      };
    }

    const endHeadingErr = Math.abs(normalizeAngle(Math.atan2(targetZ - pz, targetX - px) - pyaw));
    const headingScore = 1.0 - endHeadingErr / Math.PI;
    const clearanceScore = Math.min(1.5, Math.max(0, minClearanceM)) * 0.55;
    const speedScore = v * 0.85;
    const turnPenalty = Math.abs(omega) * 0.08;
    const angularChangePenalty = Math.abs(omega - currentOmegaRad) * 0.04;
    const hysteresisBonus =
      this.lastPreferredTurnSign !== 0 && Math.sign(omega) === this.lastPreferredTurnSign
        ? 0.55
        : 0;

    const score =
      progress * 1.4 +
      headingScore * 1.2 +
      clearanceScore +
      speedScore -
      turnPenalty -
      angularChangePenalty +
      hysteresisBonus;

    return {
      vMps: v,
      omegaRadPerSec: omega,
      points,
      valid: true,
      score: Number(score.toFixed(3)),
      minClearanceM: Number(Math.max(0, minClearanceM).toFixed(2)),
    };
  }
}

function signedAabbClearance(
  x: number,
  z: number,
  centerX: number,
  centerZ: number,
  halfW: number,
  halfD: number
): number {
  const dx = Math.abs(x - centerX) - halfW;
  const dz = Math.abs(z - centerZ) - halfD;
  const outsideX = Math.max(0, dx);
  const outsideZ = Math.max(0, dz);
  const outsideDistance = Math.hypot(outsideX, outsideZ);
  const insideDistance = Math.min(Math.max(dx, dz), 0);
  return outsideDistance + insideDistance;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
