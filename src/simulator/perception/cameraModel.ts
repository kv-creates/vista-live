import {
  CameraObservation,
  FaultInjectionState,
  SimulationConfig,
  UserState,
  WorldObstacle,
} from '../../types/simulation';
import { OPTICAL_MATERIAL_VISIBILITY } from '../config';
import { SeededRNG, clamp, degToRad, normalizeAngleDeg, radToDeg, raycastBox } from '../utils/rng';

/**
 * Simulated Edge-AI Camera Perception Model.
 * IMPORTANT: This is a mathematical/synthetic abstraction representing future
 * lightweight edge-AI object detector output (not real YOLO inference).
 */
export function simulateCameraPerception(
  simTimeSec: number,
  frame: number,
  user: UserState,
  obstacles: WorldObstacle[],
  config: SimulationConfig,
  faults: FaultInjectionState,
  rng: SeededRNG
): CameraObservation[] {
  if (faults.cameraOccluded) {
    return [];
  }

  const maxRange = config.cameraMaxRangeM;
  const halfFov = config.cameraFovDeg / 2;
  const observations: CameraObservation[] = [];

  for (const obs of obstacles) {
    // Ground hazards like drop-offs are hard for standard forward monocular bbox detectors
    if (obs.objectClass === 'wall') continue;

    const dx = obs.x - user.x;
    const dy = obs.y - user.y;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRange || dist < 0.25) continue;

    const absBearingDeg = radToDeg(Math.atan2(dy, dx));
    const relBearingDeg = normalizeAngleDeg(absBearingDeg - user.headingDeg);

    if (Math.abs(relBearingDeg) > halfFov) continue;

    // Check line-of-sight occlusion by closer solid obstacles
    const rayAngle = degToRad(absBearingDeg);
    let occluded = false;
    for (const other of obstacles) {
      if (other.id === obs.id || other.category === 'ground_hazard' || other.material === 'glass') {
        continue;
      }
      const hit = raycastBox(
        user.x,
        user.y,
        rayAngle,
        dist - 0.15,
        other.x,
        other.y,
        other.width,
        other.height,
        other.angleRad ?? 0
      );
      if (hit && hit.distance < dist - 0.25) {
        occluded = true;
        break;
      }
    }

    if (occluded) {
      observations.push({
        observationId: `cam-${frame}-${obs.id}`,
        trackingId: `trk-${obs.id}`,
        objectId: obs.id,
        objectClass: obs.objectClass,
        bbox: { x: 0.45, y: 0.4, w: 0.1, h: 0.2 },
        estimatedRelPos: {
          dx: Number(dx.toFixed(2)),
          dy: Number(dy.toFixed(2)),
          distance: Number(dist.toFixed(2)),
          bearingDeg: Number(relBearingDeg.toFixed(1)),
        },
        confidence: 0.15,
        timestamp: simTimeSec,
        visibilityState: 'occluded',
      });
      continue;
    }

    const optVis = OPTICAL_MATERIAL_VISIBILITY[obs.material];
    const lightingFactor = faults.poorLighting ? 0.58 : 1.0;
    const distFactor = clamp(1.05 - (dist / maxRange) * 0.35, 0.45, 0.98);
    const baseConf = optVis * lightingFactor * distFactor;

    // Transparent glass door: very low optical confidence
    if (obs.material === 'glass') {
      const glassConf = clamp(baseConf + rng.gaussian(0, 0.04), 0.1, 0.32);
      observations.push(
        buildObservation(frame, simTimeSec, obs, dx, dy, dist, relBearingDeg, glassConf, 'transparent_uncertain', rng)
      );
      continue;
    }

    // Occasional missed detection in a frame (realistic detector dropout)
    const detectProb = clamp(baseConf, 0.25, 0.97);
    if (rng.next() > detectProb) {
      continue;
    }

    const finalConf = clamp(baseConf + rng.gaussian(0, 0.04), 0.25, 0.98);
    const visState = faults.poorLighting ? 'low_light' : 'visible';
    observations.push(
      buildObservation(frame, simTimeSec, obs, dx, dy, dist, relBearingDeg, finalConf, visState, rng)
    );
  }

  return observations;
}

function buildObservation(
  frame: number,
  simTimeSec: number,
  obs: WorldObstacle,
  dx: number,
  dy: number,
  dist: number,
  relBearingDeg: number,
  confidence: number,
  visibilityState: CameraObservation['visibilityState'],
  rng: SeededRNG
): CameraObservation {
  // Project into normalized camera image coordinates (0..1)
  const normX = clamp(0.5 + relBearingDeg / 78, 0.05, 0.95);
  const apparentW = clamp((obs.width / Math.max(0.8, dist)) * 0.42, 0.05, 0.48);
  const apparentH = clamp(((obs.topElevationM - obs.elevationM) / Math.max(0.8, dist)) * 0.35, 0.08, 0.68);
  const normY = obs.category === 'overhead' ? 0.22 : obs.category === 'ground_hazard' ? 0.72 : 0.48;

  // Monocular visual distance estimation has larger error than ultrasonic/ToF
  const estDist = clamp(dist + rng.gaussian(0, 0.14 * dist * 0.25), 0.2, 8.0);
  const scale = estDist / Math.max(0.1, dist);

  return {
    observationId: `cam-${frame}-${obs.id}`,
    trackingId: `trk-${obs.id}`,
    objectId: obs.id,
    objectClass: obs.objectClass,
    bbox: {
      x: Number(clamp(normX - apparentW / 2, 0.02, 0.9).toFixed(3)),
      y: Number(clamp(normY - apparentH / 2, 0.05, 0.85).toFixed(3)),
      w: Number(apparentW.toFixed(3)),
      h: Number(apparentH.toFixed(3)),
    },
    estimatedRelPos: {
      dx: Number((dx * scale).toFixed(2)),
      dy: Number((dy * scale).toFixed(2)),
      distance: Number(estDist.toFixed(2)),
      bearingDeg: Number(relBearingDeg.toFixed(1)),
    },
    confidence: Number(confidence.toFixed(2)),
    timestamp: simTimeSec,
    visibilityState,
  };
}
