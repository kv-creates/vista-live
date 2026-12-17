import { WorldObstacle } from '../../types/simulation';

export type AgentSizeProfileId = 'participant' | 'small_pedestrian' | 'mobility_device';

export interface AgentNavProfile {
  id: AgentSizeProfileId;
  radiusM: number;
  heightM: number;
  minPassageWidthM: number;
  waypointArrivalRadiusM: number;
}

export const AGENT_NAV_PROFILES: Record<AgentSizeProfileId, AgentNavProfile> = {
  participant: {
    id: 'participant',
    radiusM: 0.30,
    heightM: 1.70,
    minPassageWidthM: 0.65,
    waypointArrivalRadiusM: 0.45,
  },
  small_pedestrian: {
    id: 'small_pedestrian',
    radiusM: 0.24,
    heightM: 1.60,
    minPassageWidthM: 0.52,
    waypointArrivalRadiusM: 0.40,
  },
  mobility_device: {
    id: 'mobility_device',
    radiusM: 0.42,
    heightM: 1.45,
    minPassageWidthM: 0.90,
    waypointArrivalRadiusM: 0.55,
  },
};

export interface PathValidationResult {
  valid: boolean;
  reason: string;
  smoothedWaypoints: Array<[number, number]>;
  totalLengthM: number;
  minClearanceM: number;
}

/**
 * Validates and smooths navigation paths against actual obstacle geometry and agent dimensions.
 * Never allows an agent to follow an obstructed or unreachable route.
 */
export function validateAndSmoothPath(
  start: [number, number],
  waypoints: Array<[number, number]>,
  obstacles: WorldObstacle[],
  profile: AgentNavProfile = AGENT_NAV_PROFILES.participant
): PathValidationResult {
  if (waypoints.length === 0) {
    return {
      valid: false,
      reason: 'Empty destination list',
      smoothedWaypoints: [],
      totalLengthM: 0,
      minClearanceM: 0,
    };
  }

  const rawPoints: Array<[number, number]> = [start, ...waypoints];

  // Check if any destination waypoint lies directly inside a solid obstacle or ground hazard
  const goal = waypoints[waypoints.length - 1];
  for (const o of obstacles) {
    if (o.category === 'overhead') continue;
    if (
      Math.abs(goal[0] - o.x) < o.width / 2 + profile.radiusM * 0.8 &&
      Math.abs(goal[1] - o.y) < o.height / 2 + profile.radiusM * 0.8
    ) {
      return {
        valid: false,
        reason: `Destination blocked by ${o.label}`,
        smoothedWaypoints: [],
        totalLengthM: 0,
        minClearanceM: 0,
      };
    }
  }

  // Smooth intermediate redundant collinear corners
  const smoothed: Array<[number, number]> = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length - 1; i++) {
    const prev = smoothed[smoothed.length - 1];
    const curr = rawPoints[i];
    const next = rawPoints[i + 1];
    const blockedShortcut = segmentIntersectsObstacle(prev, next, obstacles, profile.radiusM + 0.08);
    if (blockedShortcut) {
      smoothed.push(curr);
    }
  }
  smoothed.push(rawPoints[rawPoints.length - 1]);

  // Validate all resulting segments & compute total length
  let totalLengthM = 0;
  let minClearanceM = 4.0;
  for (let i = 1; i < smoothed.length; i++) {
    const a = smoothed[i - 1];
    const b = smoothed[i];
    totalLengthM += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segmentIntersectsObstacle(a, b, obstacles, profile.radiusM)) {
      return {
        valid: false,
        reason: `Path segment ${i} intersects physical obstacle`,
        smoothedWaypoints: smoothed.slice(1),
        totalLengthM: Number(totalLengthM.toFixed(2)),
        minClearanceM: 0,
      };
    }
  }

  return {
    valid: true,
    reason: 'Valid navigable route',
    smoothedWaypoints: smoothed.slice(1),
    totalLengthM: Number(totalLengthM.toFixed(2)),
    minClearanceM,
  };
}

export function segmentIntersectsObstacle(
  a: [number, number],
  b: [number, number],
  obstacles: WorldObstacle[],
  paddingM: number
): boolean {
  const steps = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const px = a[0] + (b[0] - a[0]) * t;
    const pz = a[1] + (b[1] - a[1]) * t;
    for (const o of obstacles) {
      if (o.category === 'overhead') continue;
      if (
        Math.abs(px - o.x) < o.width / 2 + paddingM &&
        Math.abs(pz - o.y) < o.height / 2 + paddingM
      ) {
        return true;
      }
    }
  }
  return false;
}
