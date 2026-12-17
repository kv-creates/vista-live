import {
  CollisionPrediction,
  SimulationConfig,
  TrackedObject,
  UserState,
} from '../../types/simulation';
import { clamp, degToRad, normalizeAngleDeg, radToDeg } from '../utils/rng';

/**
 * Computes 2D Closest Point of Approach (CPA) and Time-to-Collision (TTC)
 * between the user's projected walking trajectory and each tracked object.
 */
export function predictCollisions(
  user: UserState,
  tracks: TrackedObject[],
  config: SimulationConfig
): CollisionPrediction[] {
  const headingRad = degToRad(user.headingDeg);
  const uvx = Math.cos(headingRad) * user.speedMps;
  const uvy = Math.sin(headingRad) * user.speedMps;

  const predictions: CollisionPrediction[] = [];

  for (const trk of tracks) {
    // Ignore expired/lost tracks; stale tracks get penalized confidence
    if (trk.visibilityStatus === 'lost') continue;

    // Relative position (obstacle - user)
    const rx = trk.x - user.x;
    const ry = trk.y - user.y;
    const dist = Math.hypot(rx, ry);

    // Relative velocity (obstacle - user)
    const rvx = trk.vx - uvx;
    const rvy = trk.vy - uvy;
    const relSpeedSq = rvx * rvx + rvy * rvy;

    // Closing speed along line of sight: -dot(r, v_rel) / |r|
    const closingSpeed = dist > 1e-4 ? -(rx * rvx + ry * rvy) / dist : 0;

    // Time to Closest Point of Approach: t_cpa = -dot(r, v_rel) / |v_rel|^2
    let timeToCpaSec = 0;
    if (relSpeedSq > 1e-5) {
      timeToCpaSec = Math.max(0, -(rx * rvx + ry * rvy) / relSpeedSq);
    }

    const cpaX = rx + rvx * timeToCpaSec;
    const cpaY = ry + rvy * timeToCpaSec;
    const cpaDistanceM = Math.hypot(cpaX, cpaY);

    // Effective collision radius combining user corridor half-width and object footprint
    const objRadius = Math.max(trk.width, trk.height) * 0.5;
    const collisionThresholdM = user.corridorHalfWidthM + objRadius;
    const pathOverlap =
      cpaDistanceM <= collisionThresholdM && timeToCpaSec <= user.projectedHorizonSec + 1.5;

    // TTC: only valid when closingSpeed > 0.05 m/s and path overlaps (or direct approach)
    let ttcSec: number | null = null;
    if (closingSpeed > 0.05 && pathOverlap) {
      const effectiveDist = Math.max(0, dist - collisionThresholdM * 0.6);
      ttcSec = Number((effectiveDist / closingSpeed).toFixed(2));
    }

    // Relative bearing to classify direction
    const absBearing = radToDeg(Math.atan2(ry, rx));
    const relBearing = normalizeAngleDeg(absBearing - user.headingDeg);

    let direction: CollisionPrediction['direction'] = 'center';
    if (trk.category === 'ground_hazard') {
      direction = 'floor';
    } else if (trk.category === 'overhead') {
      direction = 'overhead';
    } else if (relBearing < -18) {
      direction = 'left';
    } else if (relBearing > 18) {
      direction = 'right';
    }

    // Compute explainable risk score (0..100)
    const ttcFactor =
      ttcSec !== null ? clamp(1 - ttcSec / 5.0, 0, 1) : pathOverlap && dist < 2.0 ? 0.6 : 0;
    const distFactor = clamp(1 - dist / 5.0, 0, 1);
    const stalePenalty = trk.visibilityStatus === 'stale' ? 0.65 : 1.0;
    const rawScore =
      (ttcFactor * config.riskWeights.ttcWeight +
        distFactor * config.riskWeights.distanceWeight +
        trk.confidence * config.riskWeights.confidenceWeight) *
      100 *
      stalePenalty *
      (trk.category === 'ground_hazard' ? config.riskWeights.dropoffMultiplier : 1.0);

    const riskScore = Number(clamp(rawScore, 0, 100).toFixed(1));

    predictions.push({
      objectId: trk.id,
      objectClass: trk.objectClass,
      label: trk.objectClass.replace(/_/g, ' '),
      distanceM: Number(dist.toFixed(2)),
      closingSpeedMps: Number(closingSpeed.toFixed(2)),
      ttcSec,
      cpaDistanceM: Number(cpaDistanceM.toFixed(2)),
      timeToCpaSec: Number(timeToCpaSec.toFixed(2)),
      pathOverlap,
      riskScore,
      direction,
      confidence: trk.confidence,
    });
  }

  return predictions.sort((a, b) => b.riskScore - a.riskScore);
}
