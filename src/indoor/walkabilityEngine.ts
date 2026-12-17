import * as THREE from 'three';
import { init as initRecast, NavMesh, NavMeshQuery } from 'recast-navigation';
import { threeToSoloNavMesh } from '@recast-navigation/three';
import { INDOOR_WING_LIST, IndoorWingDef } from './complexZones';
import { WorldObstacle } from '../types/simulation';

export type ThreeLayerWalkabilityState =
  | 'PHYSICALLY_TRAVERSABLE'
  | 'DYNAMICALLY_BLOCKED'
  | 'OBSERVED_CLEAR'
  | 'UNKNOWN'
  | 'POSSIBLE_HAZARD'
  | 'DROP_OFF'
  | 'UNREACHABLE';

export interface WalkabilitySample {
  x: number;
  z: number;
  layer1Physical: boolean;
  layer2DynamicBlocked: boolean;
  layer3Safety: ThreeLayerWalkabilityState;
  availableWidthM: number;
  remainingClearanceM: number;
}

export interface IndoorRouteAnalysis {
  reachable: boolean;
  points: Array<[number, number, number]>;
  pathLengthM: number;
  estimatedTimeSec: number;
  narrowestClearanceM: number;
  dynamicBlockers: number;
  unknownSegments: number;
  overallState: ThreeLayerWalkabilityState;
  summary: string;
}

const PARTICIPANT_WIDTH_M = 0.60;

/**
 * 3-Layer Indoor Walkability & Spatial Accessibility Engine:
 * - Layer 1 (Physical Walkability): Recast Navigation WASM NavMesh from indoor floor/ramp geometry
 * - Layer 2 (Dynamic Accessibility): Moving pedestrians, trolleys & furniture footprints
 * - Layer 3 (Assistive Safety): Sensor-verified clearance vs UNKNOWN / DROP_OFF
 */
export class IndoorWalkabilityEngine {
  private ready = false;
  private navMesh: NavMesh | null = null;
  private query: NavMeshQuery | null = null;
  private staticObstacles: WorldObstacle[] = [];

  async initialize(wings: IndoorWingDef[] = INDOOR_WING_LIST): Promise<boolean> {
    if (this.ready && this.navMesh) return true;
    try {
      await initRecast();
      const meshes: THREE.Mesh[] = [];
      this.staticObstacles = [];

      for (const w of wings) {
        this.staticObstacles.push(...w.obstacles);
        for (const f of w.floors) {
          // Only ground-level slabs for primary NavMesh
          if (f.y > 0.5) continue;
          const geo = new THREE.BoxGeometry(f.w, 0.1, f.d);
          const mesh = new THREE.Mesh(geo);
          mesh.position.set(f.x, f.y - 0.05, f.z);
          mesh.updateMatrixWorld(true);
          meshes.push(mesh);
        }
        for (const r of w.ramps) {
          const geo = new THREE.BoxGeometry(r.w, 0.1, r.d);
          const mesh = new THREE.Mesh(geo);
          mesh.position.set(r.x, r.y, r.z);
          mesh.rotation.z = r.slopeRad;
          mesh.updateMatrixWorld(true);
          meshes.push(mesh);
        }
      }

      const res = threeToSoloNavMesh(meshes, {
        cs: 0.35,
        ch: 0.2,
        walkableSlopeAngle: 45,
        walkableHeight: Math.ceil(1.7 / 0.2),
        walkableClimb: Math.ceil(0.32 / 0.2),
        walkableRadius: Math.ceil(0.3 / 0.35),
        maxEdgeLen: 12,
        maxSimplificationError: 1.3,
        minRegionArea: 8,
        mergeRegionArea: 20,
        maxVertsPerPoly: 6,
        detailSampleDist: 6,
        detailSampleMaxError: 1,
      });

      meshes.forEach((m) => m.geometry.dispose());

      if (res.success && res.navMesh) {
        this.navMesh = res.navMesh;
        this.query = new NavMeshQuery(res.navMesh);
        this.ready = true;
        return true;
      }
      return false;
    } catch (err) {
      console.warn('Indoor NavMesh init fallback:', err);
      return false;
    }
  }

  isReady(): boolean {
    return this.ready && this.query !== null;
  }

  /**
   * Computes exact remaining corridor clearance (in metres) perpendicular to travel.
   */
  computeAvailableWidth(
    x: number,
    z: number,
    dynamicObstacles: WorldObstacle[] = []
  ): { availableWidthM: number; remainingClearanceM: number } {
    const all = [...this.staticObstacles, ...dynamicObstacles];
    let leftDist = 4.0;
    let rightDist = 4.0;

    for (const o of all) {
      if (o.category === 'overhead') continue;
      if (Math.abs(o.x - x) > o.width / 2 + 1.2) continue;
      const dz = o.y - z;
      const halfD = o.height / 2;
      if (dz >= 0) {
        rightDist = Math.min(rightDist, Math.max(0, dz - halfD));
      } else {
        leftDist = Math.min(leftDist, Math.max(0, -dz - halfD));
      }
    }

    const availableWidthM = Number((leftDist + rightDist).toFixed(2));
    const remainingClearanceM = Number(Math.max(0, availableWidthM - PARTICIPANT_WIDTH_M).toFixed(2));
    return { availableWidthM, remainingClearanceM };
  }

  sampleLocalGrid(
    centerX: number,
    centerZ: number,
    dynamicObstacles: WorldObstacle[],
    hasUnknown: boolean,
    hasDropoff: boolean
  ): WalkabilitySample[] {
    const samples: WalkabilitySample[] = [];
    for (let dx = -3; dx <= 5; dx += 1.5) {
      for (let dz = -3; dz <= 3; dz += 1.5) {
        const sx = Number((centerX + dx).toFixed(1));
        const sz = Number((centerZ + dz).toFixed(1));
        const { availableWidthM, remainingClearanceM } = this.computeAvailableWidth(
          sx,
          sz,
          dynamicObstacles
        );

        const dynBlocked = dynamicObstacles.some(
          (d) => d.category === 'dynamic' && Math.hypot(d.x - sx, d.y - sz) < 1.1
        );
        const dropoffNear = dynamicObstacles.some(
          (d) => d.category === 'ground_hazard' && Math.hypot(d.x - sx, d.y - sz) < 1.6
        );

        const layer1Physical = availableWidthM >= PARTICIPANT_WIDTH_M;
        let layer3Safety: ThreeLayerWalkabilityState = 'PHYSICALLY_TRAVERSABLE';
        if (!layer1Physical) layer3Safety = 'UNREACHABLE';
        else if (dropoffNear || hasDropoff) layer3Safety = 'DROP_OFF';
        else if (dynBlocked) layer3Safety = 'DYNAMICALLY_BLOCKED';
        else if (hasUnknown) layer3Safety = 'UNKNOWN';
        else if (Math.hypot(dx, dz) <= 3.8) layer3Safety = 'OBSERVED_CLEAR';

        samples.push({
          x: sx,
          z: sz,
          layer1Physical,
          layer2DynamicBlocked: dynBlocked,
          layer3Safety,
          availableWidthM,
          remainingClearanceM,
        });
      }
    }
    return samples;
  }

  analyzeRoute(
    start: [number, number, number],
    goal: [number, number, number],
    dynamicObstacles: WorldObstacle[],
    walkingSpeedMps = 1.0,
    hasUnknown = false,
    hasDropoff = false
  ): IndoorRouteAnalysis {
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
    for (let i = 1; i < points.length; i++) {
      const [x0, , z0] = points[i - 1];
      const [x1, , z1] = points[i];
      pathLengthM += Math.hypot(x1 - x0, z1 - z0);
      const { availableWidthM } = this.computeAvailableWidth((x0 + x1) / 2, (z0 + z1) / 2, dynamicObstacles);
      if (availableWidthM < narrowestClearanceM) narrowestClearanceM = availableWidthM;
    }

    const dynamicBlockers = dynamicObstacles.filter(
      (d) => d.category === 'dynamic' && points.some(([px, , pz]) => Math.hypot(d.x - px, d.y - pz) < 2.0)
    ).length;

    let overallState: ThreeLayerWalkabilityState = 'PHYSICALLY_TRAVERSABLE';
    if (!reachable || narrowestClearanceM < PARTICIPANT_WIDTH_M) overallState = 'UNREACHABLE';
    else if (hasDropoff) overallState = 'DROP_OFF';
    else if (dynamicBlockers > 0) overallState = 'DYNAMICALLY_BLOCKED';
    else if (hasUnknown) overallState = 'UNKNOWN';
    else overallState = 'OBSERVED_CLEAR';

    return {
      reachable,
      points,
      pathLengthM: Number(pathLengthM.toFixed(1)),
      estimatedTimeSec: Number((pathLengthM / Math.max(0.4, walkingSpeedMps)).toFixed(1)),
      narrowestClearanceM,
      dynamicBlockers,
      unknownSegments: hasUnknown ? 1 : 0,
      overallState,
      summary:
        overallState === 'UNREACHABLE'
          ? `Restricted passage (${narrowestClearanceM.toFixed(2)}m < 0.60m participant width)`
          : overallState === 'DROP_OFF'
          ? 'Floor discontinuity detected along route — stop & verify'
          : overallState === 'UNKNOWN'
          ? 'Sensor uncertainty along path (UNKNOWN) — white cane verification required'
          : `${pathLengthM.toFixed(1)}m route · min width ${narrowestClearanceM.toFixed(2)}m`,
    };
  }
}

export const sharedIndoorWalkability = new IndoorWalkabilityEngine();
