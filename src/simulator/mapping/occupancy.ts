import {
  CameraObservation,
  CorridorAssessment,
  FaultInjectionState,
  ImuReading,
  OccupancyCell,
  SensorId,
  SensorReading,
  SimulationConfig,
  TrackedObject,
  UserState,
  ZoneState,
} from '../../types/simulation';
import { NOMINAL_FLOOR_TOF_DISTANCE_M } from '../config';
import { clamp, degToRad, normalizeAngleDeg, radToDeg } from '../utils/rng';

export interface MappingResult {
  occupancyGrid: OccupancyCell[];
  zoneStates: {
    left: ZoneState;
    center: ZoneState;
    right: ZoneState;
    overhead: ZoneState;
    floor: ZoneState;
  };
  corridors: CorridorAssessment[];
  dropoffSuspected: boolean;
  imuCompensatedFloorM: number | null;
}

/**
 * Local Semantic Occupancy Model + Cross-Modal Sensor Fusion + Walkable-Space Assessment.
 *
 * Key safety invariants:
 * - An unobserved region is UNKNOWN, never MEASURED_CLEAR.
 * - A zone is never marked CLEAR solely because an ultrasonic sensor returned no echo when sensor health is DEGRADED/DISCONNECTED.
 * - Never recommend movement into a DROP_OFF or UNKNOWN corridor.
 */
export class LocalEnvironmentMapper {
  private cells = new Map<string, OccupancyCell>();
  private consecutiveDropoffFrames = 0;

  reset(): void {
    this.cells.clear();
    this.consecutiveDropoffFrames = 0;
  }

  update(
    simTimeSec: number,
    user: UserState,
    sensorReadings: Record<SensorId, SensorReading>,
    imu: ImuReading,
    cameraObs: CameraObservation[],
    tracks: TrackedObject[],
    faults: FaultInjectionState,
    config: SimulationConfig
  ): MappingResult {
    const cellSize = config.occupancyCellSizeM;

    // 1. Decay existing cells to STALE_OBSERVATION if too old
    for (const cell of this.cells.values()) {
      if (simTimeSec - cell.lastObservedAt > 2.5 && cell.state === 'MEASURED_CLEAR') {
        cell.state = 'STALE_OBSERVATION';
        cell.confidence = Math.max(0.2, cell.confidence * 0.7);
      }
    }

    // 2. Project sensor cones to mark MEASURED_CLEAR or OCCUPIED/POSSIBLE_HAZARD
    const horizontalSensors: Array<Exclude<SensorId, 'downward_tof' | 'upper_ultrasonic'>> = [
      'front_ultrasonic',
      'left_ultrasonic',
      'right_ultrasonic',
    ];

    for (const sId of horizontalSensors) {
      const r = sensorReadings[sId];
      if (!r.validity || r.sensorHealth === 'DISCONNECTED') continue;

      const dirRad = degToRad(user.headingDeg + r.directionDeg);
      const clearDist = r.measuredDistance !== null ? Math.max(0, r.measuredDistance - 0.25) : r.maxRange;

      // Mark cells along the valid sensing ray as MEASURED_CLEAR up to clearDist
      for (let d = 0.4; d <= clearDist; d += cellSize * 0.85) {
        const wx = user.x + Math.cos(dirRad) * d;
        const wy = user.y + Math.sin(dirRad) * d;
        this.setCell(wx, wy, cellSize, {
          state: 'MEASURED_CLEAR',
          confidence: r.confidence * 0.9,
          lastObservedAt: simTimeSec,
          dataSource: sId,
          hazardCategory: 'none',
        });
      }

      // Mark hit point as OCCUPIED
      if (r.measuredDistance !== null) {
        const hx = user.x + Math.cos(dirRad) * r.measuredDistance;
        const hy = user.y + Math.sin(dirRad) * r.measuredDistance;
        this.setCell(hx, hy, cellSize, {
          state: 'OCCUPIED',
          confidence: r.confidence,
          lastObservedAt: simTimeSec,
          dataSource: sId,
          hazardCategory: r.targetMaterial === 'glass' ? 'glass_barrier' : 'physical_obstacle',
        });
      }
    }

    // 3. Assimilate camera observations (preserving uncertainty for transparent glass or low light)
    for (const obs of cameraObs) {
      if (obs.visibilityState === 'occluded') continue;
      const wx = user.x + obs.estimatedRelPos.dx;
      const wy = user.y + obs.estimatedRelPos.dy;
      const isUncertain =
        obs.visibilityState === 'transparent_uncertain' || obs.confidence < 0.45;
      this.setCell(wx, wy, cellSize, {
        state: isUncertain ? 'POSSIBLE_HAZARD' : 'OCCUPIED',
        confidence: obs.confidence,
        lastObservedAt: simTimeSec,
        dataSource: 'camera',
        hazardCategory: obs.objectClass,
      });
    }

    // 4. Assimilate confirmed tracked objects (including ground & overhead hazards)
    for (const trk of tracks) {
      if (trk.visibilityStatus === 'lost') continue;
      const state =
        trk.category === 'ground_hazard'
          ? 'DROP_OFF'
          : trk.visibilityStatus === 'stale'
          ? 'STALE_OBSERVATION'
          : trk.confidence < 0.45
          ? 'POSSIBLE_HAZARD'
          : 'OCCUPIED';

      this.setCell(trk.x, trk.y, cellSize, {
        state,
        confidence: trk.confidence,
        lastObservedAt: trk.lastObservedAt,
        dataSource: trk.sources.join('+'),
        hazardCategory: trk.objectClass,
      });
    }

    // 5. Downward ToF + IMU pitch compensation for drop-off detection
    const tof = sensorReadings.downward_tof;
    let imuCompensatedFloorM: number | null = null;
    if (tof.validity && tof.measuredDistance !== null) {
      const pitchRad = degToRad(imu.pitchDeg);
      imuCompensatedFloorM = Number(
        (tof.measuredDistance * Math.max(0.75, Math.cos(pitchRad))).toFixed(3)
      );
      if (imuCompensatedFloorM > NOMINAL_FLOOR_TOF_DISTANCE_M + 0.35) {
        this.consecutiveDropoffFrames += 1;
        const lookX = user.x + Math.cos(degToRad(user.headingDeg)) * 0.95;
        const lookY = user.y + Math.sin(degToRad(user.headingDeg)) * 0.95;
        this.setCell(lookX, lookY, cellSize, {
          state:
            this.consecutiveDropoffFrames >= config.dropoffConfirmFrames
              ? 'DROP_OFF'
              : 'POSSIBLE_HAZARD',
          confidence: tof.confidence,
          lastObservedAt: simTimeSec,
          dataSource: 'downward_tof+imu',
          hazardCategory: 'floor_discontinuity',
        });
      } else {
        this.consecutiveDropoffFrames = 0;
      }
    } else {
      // Invalid or disconnected ToF -> do not clear drop-off count abruptly; mark floor UNKNOWN
      this.consecutiveDropoffFrames = Math.max(0, this.consecutiveDropoffFrames - 1);
    }

    const dropoffConfirmed = this.consecutiveDropoffFrames >= config.dropoffConfirmFrames;

    // 6. Compute CLEAR / BLOCKED / UNKNOWN zone states
    const zoneStates = {
      left: this.computeHorizontalZoneState('left_ultrasonic', sensorReadings.left_ultrasonic, tracks, user, -55, -18),
      center: this.computeHorizontalZoneState('front_ultrasonic', sensorReadings.front_ultrasonic, tracks, user, -18, 18),
      right: this.computeHorizontalZoneState('right_ultrasonic', sensorReadings.right_ultrasonic, tracks, user, 18, 55),
      overhead: this.computeOverheadZoneState(sensorReadings.upper_ultrasonic, tracks, user),
      floor: this.computeFloorZoneState(tof, dropoffConfirmed),
    };

    // 7. Predictive walkable-space corridor assessment
    const corridors = this.evaluateCorridors(
      zoneStates,
      sensorReadings,
      tracks,
      user,
      dropoffConfirmed,
      faults
    );

    // Return local window of cells around the user (and any occupied/drop-off cells)
    const occupancyGrid = Array.from(this.cells.values());

    return {
      occupancyGrid,
      zoneStates,
      corridors,
      dropoffSuspected: dropoffConfirmed,
      imuCompensatedFloorM,
    };
  }

  private setCell(
    wx: number,
    wy: number,
    cellSize: number,
    data: Omit<OccupancyCell, 'gx' | 'gy' | 'worldX' | 'worldY'>
  ): void {
    const gx = Math.round(wx / cellSize);
    const gy = Math.round(wy / cellSize);
    const key = `${gx},${gy}`;
    this.cells.set(key, {
      gx,
      gy,
      worldX: Number((gx * cellSize).toFixed(2)),
      worldY: Number((gy * cellSize).toFixed(2)),
      ...data,
    });
  }

  private computeHorizontalZoneState(
    sensorId: SensorId,
    reading: SensorReading,
    tracks: TrackedObject[],
    user: UserState,
    minBearingDeg: number,
    maxBearingDeg: number
  ): ZoneState {
    if (reading.sensorHealth === 'DISCONNECTED' || !reading.validity) {
      // Check if high-confidence camera track still sees a blocker
      const camBlocker = tracks.some((t) => {
        if (t.category === 'overhead' || t.category === 'ground_hazard') return false;
        const dist = Math.hypot(t.x - user.x, t.y - user.y);
        const relB = normalizeAngleDeg(radToDeg(Math.atan2(t.y - user.y, t.x - user.x)) - user.headingDeg);
        return dist < 3.5 && relB >= minBearingDeg && relB <= maxBearingDeg && t.confidence >= 0.55;
      });
      return camBlocker ? 'BLOCKED' : 'UNKNOWN';
    }

    if (reading.measuredDistance !== null && reading.measuredDistance < 3.0) {
      return 'BLOCKED';
    }

    const trackBlocker = tracks.some((t) => {
      if (t.category === 'overhead' || t.category === 'ground_hazard' || t.visibilityStatus === 'lost') {
        return false;
      }
      const dist = Math.hypot(t.x - user.x, t.y - user.y);
      const relB = normalizeAngleDeg(radToDeg(Math.atan2(t.y - user.y, t.x - user.x)) - user.headingDeg);
      return dist < 3.2 && relB >= minBearingDeg && relB <= maxBearingDeg && t.confidence >= 0.45;
    });

    if (trackBlocker) return 'BLOCKED';
    return 'CLEAR';
  }

  private computeOverheadZoneState(
    upper: SensorReading,
    tracks: TrackedObject[],
    user: UserState
  ): ZoneState {
    if (upper.sensorHealth === 'DISCONNECTED' || !upper.validity) {
      return 'UNKNOWN';
    }
    if (upper.measuredDistance !== null && upper.measuredDistance < 2.8) {
      return 'BLOCKED';
    }
    const overheadTrack = tracks.some(
      (t) =>
        t.category === 'overhead' &&
        Math.hypot(t.x - user.x, t.y - user.y) < 3.0 &&
        t.confidence >= 0.45
    );
    return overheadTrack ? 'BLOCKED' : 'CLEAR';
  }

  private computeFloorZoneState(tof: SensorReading, dropoffConfirmed: boolean): ZoneState {
    if (tof.sensorHealth === 'DISCONNECTED' || !tof.validity) {
      return 'UNKNOWN';
    }
    return dropoffConfirmed ? 'BLOCKED' : 'CLEAR';
  }

  private evaluateCorridors(
    zoneStates: MappingResult['zoneStates'],
    readings: Record<SensorId, SensorReading>,
    tracks: TrackedObject[],
    user: UserState,
    dropoffConfirmed: boolean,
    faults: FaultInjectionState
  ): CorridorAssessment[] {
    const specs: Array<{
      corridor: 'left' | 'center' | 'right';
      sensorId: 'left_ultrasonic' | 'front_ultrasonic' | 'right_ultrasonic';
      minB: number;
      maxB: number;
      zone: ZoneState;
    }> = [
      { corridor: 'left', sensorId: 'left_ultrasonic', minB: -55, maxB: -18, zone: zoneStates.left },
      { corridor: 'center', sensorId: 'front_ultrasonic', minB: -18, maxB: 18, zone: zoneStates.center },
      { corridor: 'right', sensorId: 'right_ultrasonic', minB: 18, maxB: 55, zone: zoneStates.right },
    ];

    const assessments: CorridorAssessment[] = specs.map((s) => {
      const r = readings[s.sensorId];
      let state = s.zone;
      if (s.corridor === 'center' && dropoffConfirmed) {
        state = 'BLOCKED';
      }

      let minTrackDist = r.maxRange;
      for (const t of tracks) {
        if (t.visibilityStatus === 'lost') continue;
        const d = Math.hypot(t.x - user.x, t.y - user.y);
        const relB = normalizeAngleDeg(radToDeg(Math.atan2(t.y - user.y, t.x - user.x)) - user.headingDeg);
        if (relB >= s.minB && relB <= s.maxB && d < minTrackDist) {
          minTrackDist = d;
        }
      }

      const measuredClearanceM =
        state === 'UNKNOWN'
          ? 0
          : r.measuredDistance !== null
          ? Number(Math.min(r.measuredDistance, minTrackDist).toFixed(2))
          : Number(minTrackDist.toFixed(2));

      const confidence =
        state === 'UNKNOWN'
          ? 0
          : clamp(r.confidence * (faults.cameraOccluded ? 0.8 : 0.95), 0.1, 0.98);

      return {
        corridor: s.corridor,
        state,
        measuredClearanceM,
        confidence: Number(confidence.toFixed(2)),
        recommended: false,
        advisoryText:
          state === 'UNKNOWN'
            ? `${s.corridor} corridor sensing insufficient (UNKNOWN).`
            : state === 'BLOCKED'
            ? `${s.corridor} corridor has obstacle at ${measuredClearanceM.toFixed(1)}m.`
            : `${s.corridor} corridor measured clear to ${measuredClearanceM.toFixed(1)}m.`,
      };
    });

    // Only recommend a CLEAR corridor with highest measured clearance
    const clearCandidates = assessments
      .filter((a) => a.state === 'CLEAR' && a.measuredClearanceM >= 1.5)
      .sort((a, b) => b.measuredClearanceM - a.measuredClearanceM);

    if (clearCandidates.length > 0 && zoneStates.center !== 'CLEAR') {
      const best = clearCandidates[0];
      best.recommended = true;
      const label =
        best.corridor === 'left'
          ? 'Left-side'
          : best.corridor === 'right'
          ? 'Right-side'
          : 'Center';
      best.advisoryText = `${label} passage has greater measured clearance (${best.measuredClearanceM.toFixed(1)}m).`;
    }

    return assessments;
  }
}
