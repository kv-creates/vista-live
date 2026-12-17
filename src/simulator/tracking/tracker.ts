import {
  CameraObservation,
  ObstacleCategory,
  SensorId,
  SensorReading,
  SimulationConfig,
  TrackedObject,
  UserState,
  WorldObstacle,
} from '../../types/simulation';
import { clamp, degToRad } from '../utils/rng';

/**
 * Constant-velocity Kalman-style 2D Object Tracker.
 * Maintains object identities, positions, velocities, confidence decay,
 * temporary occlusion handling, reacquisition, and track expiration.
 */
export class ObjectTracker {
  private tracks = new Map<string, TrackedObject>();

  reset(): void {
    this.tracks.clear();
  }

  getTracks(): TrackedObject[] {
    return Array.from(this.tracks.values());
  }

  update(
    simTimeSec: number,
    dtSec: number,
    user: UserState,
    cameraObs: CameraObservation[],
    sensorReadings: Record<SensorId, SensorReading>,
    worldObstacles: WorldObstacle[],
    config: SimulationConfig
  ): TrackedObject[] {
    // 1. Predict step for all existing tracks (constant-velocity motion model)
    for (const track of this.tracks.values()) {
      track.x += track.vx * dtSec;
      track.y += track.vy * dtSec;
      track.trackAgeSec = Number((track.trackAgeSec + dtSec).toFixed(2));
      track.missedFrames += 1;
      // Confidence decays when not actively observed
      track.confidence = clamp(track.confidence * 0.94, 0.05, 0.99);
    }

    const observedIds = new Set<string>();

    // 2. Measurement update from camera observations
    for (const obs of cameraObs) {
      if (obs.visibilityState === 'occluded') {
        const existing = this.tracks.get(obs.objectId);
        if (existing) {
          existing.visibilityStatus = 'occluded';
        }
        continue;
      }

      const measX = user.x + obs.estimatedRelPos.dx;
      const measY = user.y + obs.estimatedRelPos.dy;
      const meta = worldObstacles.find((o) => o.id === obs.objectId);

      // Check if an ultrasonic sensor also hit this exact object to refine distance!
      let fusedX = measX;
      let fusedY = measY;
      let fusedConf = obs.confidence;
      const sources = ['camera'];

      const matchingSensor = Object.values(sensorReadings).find(
        (r) => r.validity && r.measuredDistance !== null && r.hitObjectId === obs.objectId
      );
      if (matchingSensor && matchingSensor.measuredDistance !== null) {
        // High-confidence physical distance measurement corrects uncertain monocular estimate
        const angleRad = degToRad(user.headingDeg + matchingSensor.directionDeg);
        const physX = user.x + Math.cos(angleRad) * matchingSensor.measuredDistance;
        const physY = user.y + Math.sin(angleRad) * matchingSensor.measuredDistance;
        const wPhys = matchingSensor.confidence / (matchingSensor.confidence + obs.confidence + 0.01);
        fusedX = measX * (1 - wPhys) + physX * wPhys;
        fusedY = measY * (1 - wPhys) + physY * wPhys;
        fusedConf = clamp(Math.max(obs.confidence, matchingSensor.confidence) * 0.98, 0.1, 0.99);
        sources.push(matchingSensor.sensorId);
      }

      this.assimilateMeasurement(
        obs.objectId,
        obs.objectClass,
        meta?.category ?? 'static',
        fusedX,
        fusedY,
        meta?.width ?? 0.6,
        meta?.height ?? 0.6,
        meta?.elevationM ?? 0,
        meta?.topElevationM ?? 1.5,
        fusedConf,
        simTimeSec,
        dtSec,
        sources
      );
      observedIds.add(obs.objectId);
    }

    // 3. Measurement update from ultrasonic/ToF sensors for objects missed by camera (e.g., glass or occluded camera)
    for (const reading of Object.values(sensorReadings)) {
      if (!reading.validity || reading.measuredDistance === null || !reading.hitObjectId) {
        continue;
      }
      if (observedIds.has(reading.hitObjectId)) continue;

      const meta = worldObstacles.find((o) => o.id === reading.hitObjectId);
      const angleRad = degToRad(user.headingDeg + reading.directionDeg);
      const centerOffset = meta ? Math.min(meta.width, meta.height) * 0.45 : 0.25;
      const measX = user.x + Math.cos(angleRad) * (reading.measuredDistance + centerOffset);
      const measY = user.y + Math.sin(angleRad) * (reading.measuredDistance + centerOffset);

      this.assimilateMeasurement(
        reading.hitObjectId,
        meta?.objectClass ?? 'chair',
        meta?.category ?? 'static',
        measX,
        measY,
        meta?.width ?? 0.6,
        meta?.height ?? 0.6,
        meta?.elevationM ?? 0,
        meta?.topElevationM ?? 1.5,
        reading.confidence,
        simTimeSec,
        dtSec,
        [reading.sensorId]
      );
      observedIds.add(reading.hitObjectId);
    }

    // 4. Lifecycle management: stale / lost / expiration
    for (const [id, track] of this.tracks.entries()) {
      const ageSinceObs = simTimeSec - track.lastObservedAt;
      if (observedIds.has(id)) {
        track.visibilityStatus = 'confirmed';
      } else if (ageSinceObs > config.staleTrackAgeSec * 2.2) {
        track.visibilityStatus = 'lost';
        this.tracks.delete(id);
      } else if (ageSinceObs > config.staleTrackAgeSec) {
        track.visibilityStatus = 'stale';
      } else if (track.missedFrames >= 2 && track.visibilityStatus !== 'occluded') {
        track.visibilityStatus = 'occluded';
      }
    }

    return this.getTracks();
  }

  private assimilateMeasurement(
    id: string,
    objectClass: TrackedObject['objectClass'],
    category: ObstacleCategory,
    measX: number,
    measY: number,
    width: number,
    height: number,
    elevationM: number,
    topElevationM: number,
    confidence: number,
    simTimeSec: number,
    dtSec: number,
    sources: string[]
  ): void {
    const existing = this.tracks.get(id);
    if (!existing) {
      this.tracks.set(id, {
        id,
        objectClass,
        category,
        x: Number(measX.toFixed(3)),
        y: Number(measY.toFixed(3)),
        vx: 0,
        vy: 0,
        ax: 0,
        ay: 0,
        width,
        height,
        elevationM,
        topElevationM,
        confidence: Number(confidence.toFixed(2)),
        lastObservedAt: simTimeSec,
        trackAgeSec: 0,
        missedFrames: 0,
        visibilityStatus: 'confirmed',
        sources,
      });
      return;
    }

    // Alpha-beta (steady-state Kalman) filter update
    const effectiveDt = Math.max(dtSec, simTimeSec - existing.lastObservedAt, 0.05);
    const alpha = 0.55;
    const beta = 0.35;

    const rx = measX - existing.x;
    const ry = measY - existing.y;

    const newX = existing.x + alpha * rx;
    const newY = existing.y + alpha * ry;

    const instVx = clamp(existing.vx + (beta * rx) / effectiveDt, -3.0, 3.0);
    const instVy = clamp(existing.vy + (beta * ry) / effectiveDt, -3.0, 3.0);

    // Smooth acceleration estimate
    const ax = (instVx - existing.vx) / effectiveDt;
    const ay = (instVy - existing.vy) / effectiveDt;

    existing.x = Number(newX.toFixed(3));
    existing.y = Number(newY.toFixed(3));
    existing.vx = Number((existing.vx * 0.4 + instVx * 0.6).toFixed(3));
    existing.vy = Number((existing.vy * 0.4 + instVy * 0.6).toFixed(3));
    existing.ax = Number(clamp(ax, -5, 5).toFixed(2));
    existing.ay = Number(clamp(ay, -5, 5).toFixed(2));
    existing.confidence = Number(clamp(existing.confidence * 0.3 + confidence * 0.7, 0.1, 0.99).toFixed(2));
    existing.lastObservedAt = simTimeSec;
    existing.missedFrames = 0;
    existing.visibilityStatus = 'confirmed';
    existing.sources = Array.from(new Set([...existing.sources, ...sources]));
  }
}
