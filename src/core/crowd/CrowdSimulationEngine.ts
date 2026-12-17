import { WorldObstacle } from '../../types/simulation';
import { RecoveryStateMachine } from '../navigation/RecoveryStateMachine';
import { AgentIntentState, StuckDetectionService } from '../navigation/StuckDetectionService';

export type PedestrianBehaviorState =
  | 'IDLE'
  | 'WALKING'
  | 'TURNING'
  | 'YIELDING'
  | 'WAITING'
  | 'REPLANNING'
  | 'STUCK'
  | 'RECOVERING';

export interface CrowdAgentConfig {
  id: string;
  label: string;
  waypoints: Array<[number, number]>;
  bodyRadiusM?: number;
  heightM?: number;
  preferredSpeedMps: number;
  maxAccelMps2?: number;
  maxDecelMps2?: number;
  personalSpaceM?: number;
  avoidancePriority?: number; // higher yields less
  loopRoute?: boolean;
}

export interface CrowdAgentState {
  id: string;
  label: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  desiredVx: number;
  desiredVz: number;
  yawRad: number;
  speedMps: number;
  bodyRadiusM: number;
  heightM: number;
  preferredSpeedMps: number;
  maxAccelMps2: number;
  maxDecelMps2: number;
  personalSpaceM: number;
  avoidancePriority: number;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  loopRoute: boolean;
  behaviorState: PedestrianBehaviorState;
  waitTimerSec: number;
  avoidanceReducedSec: number;
  reachedDestination: boolean;
  collisionCount: number;
  lastCollisionNote: string;
}

const SPATIAL_CELL_M = 2.5;

/**
 * Deterministic Pedestrian Crowd Simulation Engine:
 * - Spatial hash grid for O(N) neighbour queries
 * - RVO-inspired velocity-space local avoidance + narrow-corridor yielding
 * - Explicit 8-state behaviour FSM (IDLE, WALKING, TURNING, YIELDING, WAITING, REPLANNING, STUCK, RECOVERING)
 * - Static wall/furniture collision clamping + StuckDetectionService + 4-level recovery
 */
export class CrowdSimulationEngine {
  private agents = new Map<string, CrowdAgentState>();
  private spatialGrid = new Map<string, CrowdAgentState[]>();
  public readonly stuckService = new StuckDetectionService({
    progressWindowSec: 2.0,
    minProgressDisplacementM: 0.16,
  });
  public readonly recoveryMachine = new RecoveryStateMachine();

  reset(configs: CrowdAgentConfig[] = []): void {
    this.agents.clear();
    this.spatialGrid.clear();
    this.stuckService.reset();
    this.recoveryMachine.reset();

    for (const c of configs) {
      const [sx, sz] = c.waypoints[0] ?? [0, 0];
      const [nx, nz] = c.waypoints[1] ?? [sx + 1, sz];
      const initYaw = Math.atan2(nz - sz, nx - sx);
      this.agents.set(c.id, {
        id: c.id,
        label: c.label,
        x: sx,
        z: sz,
        vx: 0,
        vz: 0,
        desiredVx: 0,
        desiredVz: 0,
        yawRad: initYaw,
        speedMps: 0,
        bodyRadiusM: c.bodyRadiusM ?? 0.26,
        heightM: c.heightM ?? 1.7,
        preferredSpeedMps: c.preferredSpeedMps,
        maxAccelMps2: c.maxAccelMps2 ?? 2.8,
        maxDecelMps2: c.maxDecelMps2 ?? 4.2,
        personalSpaceM: c.personalSpaceM ?? 0.85,
        avoidancePriority: c.avoidancePriority ?? 1,
        waypoints: c.waypoints.map(([wx, wz]) => [wx, wz]),
        wpIdx: c.waypoints.length > 1 ? 1 : 0,
        loopRoute: c.loopRoute ?? true,
        behaviorState: c.waypoints.length > 1 ? 'WALKING' : 'IDLE',
        waitTimerSec: 0,
        avoidanceReducedSec: 0,
        reachedDestination: c.waypoints.length <= 1,
        collisionCount: 0,
        lastCollisionNote: 'None',
      });
    }
  }

  getAgents(): CrowdAgentState[] {
    return Array.from(this.agents.values());
  }

  getAgent(id: string): CrowdAgentState | undefined {
    return this.agents.get(id);
  }

  private rebuildSpatialGrid(): void {
    this.spatialGrid.clear();
    for (const a of this.agents.values()) {
      const cx = Math.floor(a.x / SPATIAL_CELL_M);
      const cz = Math.floor(a.z / SPATIAL_CELL_M);
      const key = `${cx},${cz}`;
      const bucket = this.spatialGrid.get(key);
      if (bucket) bucket.push(a);
      else this.spatialGrid.set(key, [a]);
    }
  }

  private queryNeighbors(agent: CrowdAgentState): CrowdAgentState[] {
    const cx = Math.floor(agent.x / SPATIAL_CELL_M);
    const cz = Math.floor(agent.z / SPATIAL_CELL_M);
    const out: CrowdAgentState[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = this.spatialGrid.get(`${cx + dx},${cz + dz}`);
        if (!bucket) continue;
        for (const other of bucket) {
          if (other.id !== agent.id) out.push(other);
        }
      }
    }
    return out;
  }

  step(
    fixedDt: number,
    simTimeSec: number,
    staticObstacles: WorldObstacle[],
    participant?: { x: number; z: number; vx: number; vz: number; radiusM?: number }
  ): void {
    this.rebuildSpatialGrid();

    for (const agent of this.agents.values()) {
      if (agent.avoidanceReducedSec > 0) {
        agent.avoidanceReducedSec = Math.max(0, agent.avoidanceReducedSec - fixedDt);
      }

      if (agent.reachedDestination || agent.waypoints.length === 0) {
        agent.behaviorState = 'IDLE';
        agent.desiredVx = 0;
        agent.desiredVz = 0;
        this.applyVelocitySmoothing(agent, fixedDt);
        this.stuckService.updateAgent({
          agentId: agent.id,
          simTimeSec,
          pos: { x: agent.x, y: 0, z: agent.z },
          targetPos: { x: agent.x, z: agent.z },
          remainingPathDistM: 0,
          actualSpeedMps: agent.speedMps,
          desiredSpeedMps: 0,
          grounded: true,
          intent: 'AT_DESTINATION',
        });
        continue;
      }

      const [tx, tz] = agent.waypoints[agent.wpIdx];
      const dx = tx - agent.x;
      const dz = tz - agent.z;
      const distToWp = Math.hypot(dx, dz);

      if (distToWp < 0.45) {
        if (agent.loopRoute && agent.waypoints.length > 1) {
          agent.wpIdx = (agent.wpIdx + 1) % agent.waypoints.length;
        } else if (agent.wpIdx < agent.waypoints.length - 1) {
          agent.wpIdx += 1;
        } else {
          agent.reachedDestination = true;
          agent.behaviorState = 'IDLE';
          continue;
        }
      }

      const [curTx, curTz] = agent.waypoints[agent.wpIdx];
      const remDx = curTx - agent.x;
      const remDz = curTz - agent.z;
      const remDist = Math.hypot(remDx, remDz);
      const dirX = remDist > 1e-4 ? remDx / remDist : 0;
      const dirZ = remDist > 1e-4 ? remDz / remDist : 0;

      // Preferred velocity toward waypoint
      let prefVx = dirX * agent.preferredSpeedMps;
      let prefVz = dirZ * agent.preferredSpeedMps;

      // RVO-style velocity-space local avoidance + narrow-corridor yielding
      const neighbors = this.queryNeighbors(agent);
      let yieldFactor = 1.0;
      let intent: AgentIntentState = 'MOVING';

      if (agent.avoidanceReducedSec <= 0) {
        // Yield politely to visually impaired participant
        if (participant) {
          const pdx = participant.x - agent.x;
          const pdz = participant.z - agent.z;
          const pDist = Math.hypot(pdx, pdz);
          const minSep = agent.bodyRadiusM + (participant.radiusM ?? 0.27) + 0.55;
          if (pDist < minSep) {
            yieldFactor = 0.0;
            intent = 'YIELDING';
            agent.behaviorState = 'WAITING';
          } else if (pDist < 2.2) {
            const awayX = -pdx / pDist;
            const awayZ = -pdz / pDist;
            // Lateral sidestep perpendicular to line of sight
            const sideX = -awayZ;
            const sideZ = awayX;
            prefVx = prefVx * 0.65 + (sideX * 0.45 + awayX * 0.25) * agent.preferredSpeedMps;
            prefVz = prefVz * 0.65 + (sideZ * 0.45 + awayZ * 0.25) * agent.preferredSpeedMps;
            agent.behaviorState = 'YIELDING';
            intent = 'YIELDING';
          }
        }

        // Neighbour pedestrian RVO avoidance
        for (const other of neighbors) {
          const odx = other.x - agent.x;
          const odz = other.z - agent.z;
          const oDist = Math.hypot(odx, odz);
          const combinedR = agent.bodyRadiusM + other.bodyRadiusM + 0.35;

          if (oDist < combinedR * 2.2 && oDist > 1e-4) {
            const nx = odx / oDist;
            const nz = odz / oDist;
            // Dot product: are we heading toward this neighbour?
            const closing = prefVx * nx + prefVz * nz;
            if (closing > 0) {
              // Deterministic right-hand rule sidestep prevents symmetric oscillation
              const perpX = -nz;
              const perpZ = nx;
              const strength = Math.min(1.0, (combinedR * 2.2 - oDist) / combinedR);

              if (oDist < combinedR && agent.id < other.id) {
                // Lower-ID agent briefly yields to break narrow-corridor deadlock
                yieldFactor = Math.min(yieldFactor, 0.2);
                agent.behaviorState = 'YIELDING';
                intent = 'YIELDING';
              } else {
                prefVx += (perpX * 0.85 - nx * 0.35) * strength * agent.preferredSpeedMps;
                prefVz += (perpZ * 0.85 - nz * 0.35) * strength * agent.preferredSpeedMps;
                if (agent.behaviorState === 'WALKING') agent.behaviorState = 'TURNING';
              }
            }
          }
        }
      }

      const prefMag = Math.hypot(prefVx, prefVz);
      if (prefMag > agent.preferredSpeedMps) {
        prefVx = (prefVx / prefMag) * agent.preferredSpeedMps;
        prefVz = (prefVz / prefMag) * agent.preferredSpeedMps;
      }

      agent.desiredVx = prefVx * yieldFactor;
      agent.desiredVz = prefVz * yieldFactor;
      if (yieldFactor > 0.5 && agent.behaviorState !== 'TURNING') {
        agent.behaviorState = 'WALKING';
      }

      this.applyVelocitySmoothing(agent, fixedDt);

      // Integrate & resolve static wall/furniture collisions
      const nextX = agent.x + agent.vx * fixedDt;
      const nextZ = agent.z + agent.vz * fixedDt;
      const resolved = this.resolveStaticCollisions(agent, nextX, nextZ, staticObstacles);
      agent.x = resolved.x;
      agent.z = resolved.z;

      // Resolve any hard pedestrian-to-pedestrian physical overlap
      for (const other of neighbors) {
        const odx = agent.x - other.x;
        const odz = agent.z - other.z;
        const d = Math.hypot(odx, odz);
        const minPhys = agent.bodyRadiusM + other.bodyRadiusM;
        if (d < minPhys && d > 1e-5) {
          const push = (minPhys - d) * 0.5;
          agent.x += (odx / d) * push;
          agent.z += (odz / d) * push;
        }
      }

      if (agent.speedMps > 0.08) {
        const targetYaw = Math.atan2(agent.vz, agent.vx);
        let diff = targetYaw - agent.yawRad;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        agent.yawRad += diff * Math.min(1, fixedDt * 8);
      }

      // Stuck Detection & 4-Level Automatic Recovery
      const stuckRec = this.stuckService.updateAgent({
        agentId: agent.id,
        simTimeSec,
        pos: { x: agent.x, y: 0, z: agent.z },
        targetPos: { x: curTx, z: curTz },
        remainingPathDistM: remDist,
        actualSpeedMps: agent.speedMps,
        desiredSpeedMps: Math.hypot(agent.desiredVx, agent.desiredVz),
        grounded: true,
        intent,
        currentSegmentIdx: agent.wpIdx,
        collisionOccurred: resolved.collided,
      });

      if (stuckRec.isStuck) {
        agent.behaviorState = 'STUCK';
        const action = this.recoveryMachine.determineRecovery(
          stuckRec,
          simTimeSec,
          staticObstacles
        );
        agent.behaviorState = 'RECOVERING';
        if (action.clearVelocity) {
          agent.vx = 0;
          agent.vz = 0;
        }
        if (action.reduceAvoidanceSec > 0) {
          agent.avoidanceReducedSec = action.reduceAvoidanceSec;
        }
        if (action.relocateTo) {
          agent.x = action.relocateTo.x;
          agent.z = action.relocateTo.z;
        }
        this.stuckService.recordRecoveryOutcome(
          agent.id,
          action.level,
          action.level !== 'RECOVERY_FAILED',
          action.level,
          simTimeSec
        );
      }
    }
  }

  private applyVelocitySmoothing(agent: CrowdAgentState, dt: number): void {
    const dvx = agent.desiredVx - agent.vx;
    const dvz = agent.desiredVz - agent.vz;
    const dv = Math.hypot(dvx, dvz);
    const maxRate =
      Math.hypot(agent.desiredVx, agent.desiredVz) < agent.speedMps
        ? agent.maxDecelMps2
        : agent.maxAccelMps2;
    const maxStep = maxRate * dt;

    if (dv > maxStep && dv > 1e-5) {
      agent.vx += (dvx / dv) * maxStep;
      agent.vz += (dvz / dv) * maxStep;
    } else {
      agent.vx = agent.desiredVx;
      agent.vz = agent.desiredVz;
    }
    agent.speedMps = Math.hypot(agent.vx, agent.vz);
  }

  private resolveStaticCollisions(
    agent: CrowdAgentState,
    nx: number,
    nz: number,
    obstacles: WorldObstacle[]
  ): { x: number; z: number; collided: boolean } {
    const startX = agent.x;
    const startZ = agent.z;
    let rx = startX;
    let rz = startZ;
    let collided = false;
    let firstBlocker: WorldObstacle | undefined;
    const radius = agent.bodyRadiusM;
    const dx = nx - startX;
    const dz = nz - startZ;
    const distance = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(distance / Math.max(0.05, radius * 0.4)));

    const overlaps = (x: number, z: number, obstacle: WorldObstacle): boolean => {
      if (obstacle.category === 'overhead' || obstacle.width <= 0 || obstacle.height <= 0) {
        return false;
      }
      const closestX = Math.max(obstacle.x - obstacle.width / 2, Math.min(x, obstacle.x + obstacle.width / 2));
      const closestZ = Math.max(obstacle.y - obstacle.height / 2, Math.min(z, obstacle.y + obstacle.height / 2));
      const ox = x - closestX;
      const oz = z - closestZ;
      return ox * ox + oz * oz < radius * radius - 1e-8;
    };

    const isClear = (x: number, z: number): boolean =>
      obstacles.every((obstacle) => !overlaps(x, z, obstacle));

    for (let step = 1; step <= steps; step++) {
      const targetX = startX + (dx * step) / steps;
      const targetZ = startZ + (dz * step) / steps;

      if (isClear(targetX, targetZ)) {
        rx = targetX;
        rz = targetZ;
        continue;
      }

      collided = true;
      firstBlocker ??= obstacles.find((obstacle) => overlaps(targetX, targetZ, obstacle));

      // Resolve on the dominant travel axis first, then try the other axis.
      // This preserves wall/table sliding instead of pinning the agent at corners.
      const tryX = (): void => {
        if (isClear(targetX, rz)) {
          rx = targetX;
        } else {
          agent.vx = 0;
          firstBlocker ??= obstacles.find((obstacle) => overlaps(targetX, rz, obstacle));
        }
      };
      const tryZ = (): void => {
        if (isClear(rx, targetZ)) {
          rz = targetZ;
        } else {
          agent.vz = 0;
          firstBlocker ??= obstacles.find((obstacle) => overlaps(rx, targetZ, obstacle));
        }
      };

      if (Math.abs(dx) >= Math.abs(dz)) {
        tryX();
        tryZ();
      } else {
        tryZ();
        tryX();
      }
    }

    if (collided) {
      agent.collisionCount += 1;
      agent.lastCollisionNote = firstBlocker?.label ?? 'Static obstacle';
    }

    return { x: rx, z: rz, collided };
  }
}
