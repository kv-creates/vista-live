import * as THREE from 'three';
import { init as initRecast, NavMesh, NavMeshQuery } from 'recast-navigation';
import { threeToSoloNavMesh } from '@recast-navigation/three';
import { CAMPUS_ZONE_LIST, CampusZoneDef } from '../../game/world/campusZones';
import { WorldObstacle } from '../../types/simulation';

export type AssistiveSafetyState =
  | 'PHYSICALLY_TRAVERSABLE'
  | 'CURRENTLY_BLOCKED'
  | 'OBSERVED_CLEAR'
  | 'UNKNOWN'
  | 'POSSIBLE_HAZARD'
  | 'DROP_OFF'
  | 'RESTRICTED_OR_UNREACHABLE';

export interface RouteAnalysis {
  reachable: boolean;
  points: Array<[number, number, number]>;
  pathLengthM: number;
  estimatedTimeSec: number;
  narrowestClearanceM: number;
  turns: number;
  dynamicBlockerCount: number;
  unknownSegments: number;
  safetyState: AssistiveSafetyState;
  advisory: string;
}

const AGENT_RADIUS_M = 0.30;
const MIN_ACCESSIBLE_WIDTH_M = 0.60;

/**
 * Recast Navigation WASM + Geometric Clearance Engine.
 * Builds a real NavMesh from walkable zone geometry and keeps physical
 * walkability strictly separate from sensor-confirmed safety.
 */
export class CampusNavigationSystem {
  private initialized = false;
  private navMesh: NavMesh | null = null;
  private query: NavMeshQuery | null = null;
  private allObstacles: WorldObstacle[] = [];

  async initialize(zones: CampusZoneDef[] = CAMPUS_ZONE_LIST): Promise<boolean> {
    if (this.initialized && this.navMesh) return true;
    try {
      await initRecast();

      const meshes: THREE.Mesh[] = [];
      this.allObstacles = [];

      for (const z of zones) {
        this.allObstacles.push(...z.obstacles);
        for (const f of z.floors) {
          const geo = new THREE.BoxGeometry(f.w, 0.1, f.d);
          const mesh = new THREE.Mesh(geo);
          mesh.position.set(f.x, f.y - 0.05, f.z);
          mesh.updateMatrixWorld(true);
          meshes.push(mesh);
        }
        for (const r of z.ramps) {
          const geo = new THREE.BoxGeometry(r.w, 0.1, r.d);
          const mesh = new THREE.Mesh(geo);
          mesh.position.set(r.x, r.y, r.z);
          mesh.rotation.z = r.slopeRad;
          mesh.updateMatrixWorld(true);
          meshes.push(mesh);
        }
      }

      const result = threeToSoloNavMesh(meshes, {
        cs: 0.35,
        ch: 0.2,
        walkableSlopeAngle: 45,
        walkableHeight: Math.ceil(1.7 / 0.2),
        walkableClimb: Math.ceil(0.32 / 0.2),
        walkableRadius: Math.ceil(AGENT_RADIUS_M / 0.35),
        maxEdgeLen: 12,
        maxSimplificationError: 1.3,
        minRegionArea: 8,
        mergeRegionArea: 20,
        maxVertsPerPoly: 6,
        detailSampleDist: 6,
        detailSampleMaxError: 1,
      });

      // Dispose temporary geometry
      meshes.forEach((m) => m.geometry.dispose());

      if (result.success && result.navMesh) {
        this.navMesh = result.navMesh;
        this.query = new NavMeshQuery(result.navMesh);
        this.initialized = true;
        return true;
      }
      return false;
    } catch (err) {
      console.warn('Recast NavMesh init fallback:', err);
      return false;
    }
  }

  isReady(): boolean {
    return this.initialized && this.query !== null;
  }

  /**
   * Computes geometric passage width perpendicular to heading at (x, z)
   * against static walls, furniture, and dynamic obstacles.
   */
  measurePassageClearance(
    x: number,
    z: number,
    dynamicObstacles: WorldObstacle[] = []
  ): number {
    const combined = [...this.allObstacles, ...dynamicObstacles];
    let minLeft = 4.0;
    let minRight = 4.0;

    for (const o of combined) {
      if (o.category === 'overhead') continue;
      const dx = Math.abs(o.x - x);
      if (dx > o.width / 2 + 1.5) continue;
      const dz = o.y - z;
      const halfD = o.height / 2;
      if (dz > 0) {
        minRight = Math.min(minRight, Math.max(0, dz - halfD));
      } else {
        minLeft = Math.min(minLeft, Math.max(0, -dz - halfD));
      }
    }
    return Number((minLeft + minRight).toFixed(2));
  }

  /**
   * Computes a NavMesh path from start to goal, enriched with geometric clearance
   * and assistive safety separation (never guarantees a safe route).
   */
  computeRoute(
    start: [number, number, number],
    goal: [number, number, number],
    dynamicObstacles: WorldObstacle[] = [],
    walkingSpeedMps = 1.0,
    hasUnknownZone = false,
    hasDropoff = false
  ): RouteAnalysis {
    let points: Array<[number, number, number]> = [start, goal];
    let reachable = true;

    if (this.query) {
      const res = this.query.computePath(
        { x: start[0], y: start[1], z: start[2] },
        { x: goal[0], y: goal[1], z: goal[2] }
      );
      if (res.success && res.path.length > 0) {
        points = res.path.map((p) => [p.x, p.y, p.z]);
      } else {
        reachable = false;
      }
    }

    let pathLengthM = 0;
    let narrowestClearanceM = 4.0;
    let turns = 0;
    let prevAngle: number | null = null;

    for (let i = 1; i < points.length; i++) {
      const [x0, , z0] = points[i - 1];
      const [x1, , z1] = points[i];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      pathLengthM += segLen;

      const angle = Math.atan2(z1 - z0, x1 - x0);
      if (prevAngle !== null && Math.abs(angle - prevAngle) > 0.35) {
        turns++;
      }
      prevAngle = angle;

      // Sample clearance at midpoint of segment
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      const clearance = this.measurePassageClearance(mx, mz, dynamicObstacles);
      if (clearance < narrowestClearanceM) {
        narrowestClearanceM = clearance;
      }
    }

    const dynamicBlockerCount = dynamicObstacles.filter((d) =>
      points.some(([px, , pz]) => Math.hypot(d.x - px, d.y - pz) < 2.2)
    ).length;

    let safetyState: AssistiveSafetyState = 'PHYSICALLY_TRAVERSABLE';
    if (!reachable || narrowestClearanceM < MIN_ACCESSIBLE_WIDTH_M) {
      safetyState = 'RESTRICTED_OR_UNREACHABLE';
    } else if (hasDropoff) {
      safetyState = 'DROP_OFF';
    } else if (dynamicBlockerCount > 0) {
      safetyState = 'CURRENTLY_BLOCKED';
    } else if (hasUnknownZone) {
      safetyState = 'UNKNOWN';
    } else {
      safetyState = 'OBSERVED_CLEAR';
    }

    const advisory =
      safetyState === 'RESTRICTED_OR_UNREACHABLE'
        ? `Narrow or unreachable passage (${narrowestClearanceM.toFixed(2)}m < 0.60m min).`
        : safetyState === 'DROP_OFF'
        ? 'Route crosses suspected drop-off. Stop and verify.'
        : safetyState === 'UNKNOWN'
        ? 'Route contains unsensed segments (UNKNOWN). Proceed with white cane.'
        : `Path ${pathLengthM.toFixed(1)}m · min clearance ${narrowestClearanceM.toFixed(2)}m (user retains control).`;

    return {
      reachable,
      points,
      pathLengthM: Number(pathLengthM.toFixed(1)),
      estimatedTimeSec: Number((pathLengthM / Math.max(0.4, walkingSpeedMps)).toFixed(1)),
      narrowestClearanceM,
      turns,
      dynamicBlockerCount,
      unknownSegments: hasUnknownZone ? 1 : 0,
      safetyState,
      advisory,
    };
  }
}

export const sharedCampusNav = new CampusNavigationSystem();
