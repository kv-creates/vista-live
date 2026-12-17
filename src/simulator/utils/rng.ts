export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  /** Mulberry32 deterministic PRNG returning [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Box-Muller Gaussian noise */
  gaussian(mean = 0, stdDev = 1): number {
    const u1 = Math.max(1e-7, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * stdDev;
  }
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  return a;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface RayHit {
  distance: number;
  hitX: number;
  hitY: number;
  incidenceAngleDeg: number; // 0 = perpendicular to surface
}

/**
 * Cast a 2D ray from (ox, oy) along angleRad up to maxDist against an axis-aligned or rotated box.
 */
export function raycastBox(
  ox: number,
  oy: number,
  angleRad: number,
  maxDist: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
  boxAngleRad = 0
): RayHit | null {
  const cosB = Math.cos(-boxAngleRad);
  const sinB = Math.sin(-boxAngleRad);

  // Transform ray origin & direction into box-local coordinates
  const dx0 = ox - cx;
  const dy0 = oy - cy;
  const lox = dx0 * cosB - dy0 * sinB;
  const loy = dx0 * sinB + dy0 * cosB;

  const rdx = Math.cos(angleRad);
  const rdy = Math.sin(angleRad);
  const ldx = rdx * cosB - rdy * sinB;
  const ldy = rdx * sinB + rdy * cosB;

  const halfW = width / 2;
  const halfH = height / 2;

  let tMin = 0;
  let tMax = maxDist;
  let hitNormalLocal: [number, number] = [0, 0];

  if (Math.abs(ldx) < 1e-8) {
    if (lox < -halfW || lox > halfW) return null;
  } else {
    let t1 = (-halfW - lox) / ldx;
    let t2 = (halfW - lox) / ldx;
    let n1: [number, number] = [-1, 0];
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      n1 = [1, 0];
    }
    if (t1 > tMin) {
      tMin = t1;
      hitNormalLocal = n1;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (Math.abs(ldy) < 1e-8) {
    if (loy < -halfH || loy > halfH) return null;
  } else {
    let t1 = (-halfH - loy) / ldy;
    let t2 = (halfH - loy) / ldy;
    let n1: [number, number] = [0, -1];
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      n1 = [0, 1];
    }
    if (t1 > tMin) {
      tMin = t1;
      hitNormalLocal = n1;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (tMin <= 0 || tMin > maxDist) return null;

  // Angle of incidence between ray (-ldx, -ldy) and surface normal
  const dot = Math.abs(-ldx * hitNormalLocal[0] - ldy * hitNormalLocal[1]);
  const incidenceAngleDeg = radToDeg(Math.acos(clamp(dot, 0, 1)));

  return {
    distance: tMin,
    hitX: ox + rdx * tMin,
    hitY: oy + rdy * tMin,
    incidenceAngleDeg,
  };
}
