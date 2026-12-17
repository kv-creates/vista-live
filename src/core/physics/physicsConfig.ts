/**
 * Dedicated physics and collision-group configuration for all VISTA LIVE entities.
 * All units are in metres, seconds, kilograms, and radians.
 */

export const FIXED_PHYSICS_DT_SEC = 1 / 60; // 60 Hz deterministic physics step
export const MAX_CATCHUP_STEPS_PER_FRAME = 4; // Prevents spiral of death on frame spikes
export const MAX_FRAME_DELTA_SEC = 0.1;

export const COLLISION_GROUPS = {
  STATIC_ENV: 0x0001,
  PARTICIPANT: 0x0002,
  PEDESTRIAN: 0x0004,
  DYNAMIC_FURNITURE: 0x0008,
  MOVING_CART: 0x0010,
  SENSOR_ONLY: 0x0020,
} as const;

export interface PhysicsEntityProfile {
  id: string;
  bodyType: 'kinematicPosition' | 'fixed' | 'dynamic';
  radiusM?: number;
  heightM?: number;
  maxSlopeDeg?: number;
  stepHeightM?: number;
  groundSnapM?: number;
  collisionOffsetM?: number;
  maxSpeedMps?: number;
  massKg?: number;
  friction?: number;
  restitution?: number;
  collisionGroup: number;
  collisionMask: number;
}

export const PHYSICS_PROFILES: Record<
  'participant' | 'pedestrian' | 'static_env' | 'dynamic_furniture' | 'moving_cart' | 'sensor_only',
  PhysicsEntityProfile
> = {
  participant: {
    id: 'participant',
    bodyType: 'kinematicPosition',
    radiusM: 0.27,
    heightM: 1.7,
    maxSlopeDeg: 45,
    stepHeightM: 0.32,
    groundSnapM: 0.35,
    collisionOffsetM: 0.02,
    maxSpeedMps: 1.6,
    collisionGroup: COLLISION_GROUPS.PARTICIPANT,
    collisionMask:
      COLLISION_GROUPS.STATIC_ENV |
      COLLISION_GROUPS.PEDESTRIAN |
      COLLISION_GROUPS.DYNAMIC_FURNITURE |
      COLLISION_GROUPS.MOVING_CART,
  },
  pedestrian: {
    id: 'pedestrian',
    bodyType: 'kinematicPosition',
    radiusM: 0.26,
    heightM: 1.7,
    maxSlopeDeg: 40,
    stepHeightM: 0.28,
    groundSnapM: 0.3,
    collisionOffsetM: 0.02,
    maxSpeedMps: 1.4,
    collisionGroup: COLLISION_GROUPS.PEDESTRIAN,
    collisionMask:
      COLLISION_GROUPS.STATIC_ENV |
      COLLISION_GROUPS.PARTICIPANT |
      COLLISION_GROUPS.PEDESTRIAN |
      COLLISION_GROUPS.MOVING_CART,
  },
  static_env: {
    id: 'static_env',
    bodyType: 'fixed',
    friction: 0.75,
    restitution: 0.0,
    collisionGroup: COLLISION_GROUPS.STATIC_ENV,
    collisionMask: 0xffff,
  },
  dynamic_furniture: {
    id: 'dynamic_furniture',
    bodyType: 'dynamic',
    massKg: 14,
    friction: 0.85,
    restitution: 0.05,
    collisionGroup: COLLISION_GROUPS.DYNAMIC_FURNITURE,
    collisionMask:
      COLLISION_GROUPS.STATIC_ENV |
      COLLISION_GROUPS.PARTICIPANT |
      COLLISION_GROUPS.PEDESTRIAN,
  },
  moving_cart: {
    id: 'moving_cart',
    bodyType: 'kinematicPosition',
    radiusM: 0.48,
    heightM: 1.05,
    maxSpeedMps: 1.0,
    collisionGroup: COLLISION_GROUPS.MOVING_CART,
    collisionMask:
      COLLISION_GROUPS.STATIC_ENV |
      COLLISION_GROUPS.PARTICIPANT |
      COLLISION_GROUPS.PEDESTRIAN,
  },
  sensor_only: {
    id: 'sensor_only',
    bodyType: 'fixed',
    collisionGroup: COLLISION_GROUPS.SENSOR_ONLY,
    collisionMask: 0x0000,
  },
};

/**
 * Deterministic accumulator for fixed-timestep simulation loops.
 * Prevents render FPS fluctuations from causing physics tunneling or speed drift.
 */
export class FixedTimestepAccumulator {
  private accumulatorSec = 0;
  public totalFixedSteps = 0;
  public simTimeSec = 0;
  public lastFrameSteps = 0;

  reset(): void {
    this.accumulatorSec = 0;
    this.totalFixedSteps = 0;
    this.simTimeSec = 0;
    this.lastFrameSteps = 0;
  }

  /**
   * Advances accumulator by clamped renderDeltaSec * speedMultiplier,
   * invoking stepFn(FIXED_PHYSICS_DT_SEC) up to MAX_CATCHUP_STEPS_PER_FRAME times.
   * Returns interpolation alpha [0, 1) for smooth visual rendering.
   */
  advance(
    renderDeltaSec: number,
    speedMultiplier: number,
    stepFn: (fixedDt: number) => void
  ): number {
    const clampedDelta = Math.min(Math.max(0, renderDeltaSec), MAX_FRAME_DELTA_SEC);
    this.accumulatorSec += clampedDelta * Math.max(0, speedMultiplier);

    let steps = 0;
    while (
      this.accumulatorSec >= FIXED_PHYSICS_DT_SEC &&
      steps < MAX_CATCHUP_STEPS_PER_FRAME
    ) {
      stepFn(FIXED_PHYSICS_DT_SEC);
      this.accumulatorSec -= FIXED_PHYSICS_DT_SEC;
      this.totalFixedSteps += 1;
      this.simTimeSec = Number((this.totalFixedSteps * FIXED_PHYSICS_DT_SEC).toFixed(4));
      steps += 1;
    }

    // Cap residual accumulator if spiral-of-death limit was hit
    if (steps >= MAX_CATCHUP_STEPS_PER_FRAME && this.accumulatorSec > FIXED_PHYSICS_DT_SEC) {
      this.accumulatorSec = FIXED_PHYSICS_DT_SEC * 0.5;
    }

    this.lastFrameSteps = steps;
    return this.accumulatorSec / FIXED_PHYSICS_DT_SEC;
  }
}
