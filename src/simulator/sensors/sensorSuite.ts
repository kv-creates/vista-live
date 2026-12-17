import {
  FaultInjectionState,
  ImuReading,
  SensorId,
  SensorReading,
  SimulationConfig,
  UserState,
  WorldObstacle,
} from '../../types/simulation';
import {
  NOMINAL_FLOOR_TOF_DISTANCE_M,
  SENSOR_DIRECTIONS_DEG,
  SENSOR_LABELS,
  ULTRASONIC_MATERIAL_REFLECTIVITY,
} from '../config';
import { SeededRNG, clamp, degToRad, raycastBox } from '../utils/rng';

export function simulateImu(
  simTimeSec: number,
  user: UserState,
  rng: SeededRNG
): ImuReading {
  // Subtle gait + cane sweep oscillation
  const gaitPhase = simTimeSec * 2.4;
  const pitchDeg = Math.sin(gaitPhase) * 2.2 + rng.gaussian(0, 0.35);
  const rollDeg = Math.cos(gaitPhase * 0.5) * 1.6 + rng.gaussian(0, 0.3);
  const yawDeg = user.headingDeg + rng.gaussian(0, 0.4);

  return {
    timestamp: simTimeSec,
    pitchDeg: Number(pitchDeg.toFixed(2)),
    rollDeg: Number(rollDeg.toFixed(2)),
    yawDeg: Number(yawDeg.toFixed(2)),
    caneMotionPhase: Number((gaitPhase % (Math.PI * 2)).toFixed(2)),
    validity: true,
    sensorHealth: 'HEALTHY',
  };
}

function isObstacleInSensorElevationBand(sensorId: SensorId, obs: WorldObstacle): boolean {
  if (obs.category === 'ground_hazard') return false;
  if (sensorId === 'upper_ultrasonic') {
    // Head-level / overhead band: 1.4m to 2.15m
    return obs.topElevationM >= 1.45 && obs.elevationM <= 2.1;
  }
  // Front/left/right chest-level band: 0.35m to 1.45m
  return obs.topElevationM >= 0.45 && obs.elevationM <= 1.45;
}

function simulateSingleUltrasonic(
  sensorId: Exclude<SensorId, 'downward_tof'>,
  simTimeSec: number,
  user: UserState,
  obstacles: WorldObstacle[],
  config: SimulationConfig,
  faults: FaultInjectionState,
  rng: SeededRNG
): SensorReading {
  const dirDeg = SENSOR_DIRECTIONS_DEG[sensorId];
  const maxRange = config.sensorRanges[sensorId];
  const fovDeg = config.sensorFovDeg[sensorId];

  if (faults.failedSensors.includes(sensorId)) {
    return {
      sensorId,
      label: SENSOR_LABELS[sensorId],
      timestamp: simTimeSec,
      measuredDistance: null,
      maxRange,
      fovDeg,
      validity: false,
      confidence: 0,
      directionDeg: dirDeg,
      sensorHealth: 'DISCONNECTED',
      note: 'Sensor disconnected / fault injected',
    };
  }

  const centerAngleRad = degToRad(user.headingDeg + dirDeg);
  const rayOffsetsDeg = [-fovDeg * 0.4, -fovDeg * 0.2, 0, fovDeg * 0.2, fovDeg * 0.4];

  let bestHit: {
    distance: number;
    incidenceDeg: number;
    obs: WorldObstacle;
  } | null = null;

  for (const offsetDeg of rayOffsetsDeg) {
    const rayAngle = centerAngleRad + degToRad(offsetDeg);
    for (const obs of obstacles) {
      if (!isObstacleInSensorElevationBand(sensorId, obs)) continue;
      const hit = raycastBox(
        user.x,
        user.y,
        rayAngle,
        maxRange,
        obs.x,
        obs.y,
        obs.width,
        obs.height,
        obs.angleRad ?? 0
      );
      if (hit && (!bestHit || hit.distance < bestHit.distance)) {
        bestHit = {
          distance: hit.distance,
          incidenceDeg: hit.incidenceAngleDeg,
          obs,
        };
      }
    }
  }

  if (!bestHit) {
    // No obstacle hit within range -> valid measurement of clear cone
    return {
      sensorId,
      label: SENSOR_LABELS[sensorId],
      timestamp: simTimeSec,
      measuredDistance: null,
      maxRange,
      fovDeg,
      validity: true,
      confidence: 0.9,
      directionDeg: dirDeg,
      sensorHealth: 'HEALTHY',
      note: 'No echo within range',
    };
  }

  // Material + angle-dependent echo return probability
  const matReflectivity = ULTRASONIC_MATERIAL_REFLECTIVITY[bestHit.obs.material];
  const angleFactor =
    bestHit.incidenceDeg <= 25
      ? 1.0
      : clamp(1.0 - (bestHit.incidenceDeg - 25) / 48, 0.12, 1.0);
  const distFactor = clamp(1.0 - (bestHit.distance / maxRange) * 0.2, 0.7, 1.0);
  const returnProb = clamp(matReflectivity * angleFactor * distFactor, 0.08, 0.99);

  if (rng.next() > returnProb) {
    // Missed echo due to soft surface or steep incidence angle
    return {
      sensorId,
      label: SENSOR_LABELS[sensorId],
      timestamp: simTimeSec,
      measuredDistance: null,
      maxRange,
      fovDeg,
      validity: false,
      confidence: 0.25,
      directionDeg: dirDeg,
      sensorHealth: 'DEGRADED',
      targetMaterial: bestHit.obs.material,
      note: `Missed echo (${bestHit.obs.material}, ${bestHit.incidenceDeg.toFixed(0)}° incidence)`,
    };
  }

  const noiseStd = 0.02 + bestHit.distance * 0.012;
  const noisyDist = clamp(bestHit.distance + rng.gaussian(0, noiseStd), 0.08, maxRange);
  const confidence = clamp(returnProb * 0.95, 0.35, 0.98);

  return {
    sensorId,
    label: SENSOR_LABELS[sensorId],
    timestamp: simTimeSec,
    measuredDistance: Number(noisyDist.toFixed(3)),
    maxRange,
    fovDeg,
    validity: true,
    confidence: Number(confidence.toFixed(2)),
    directionDeg: dirDeg,
    sensorHealth: 'HEALTHY',
    targetMaterial: bestHit.obs.material,
    hitObjectId: bestHit.obs.id,
    note: `${bestHit.obs.label} (${bestHit.incidenceDeg.toFixed(0)}°)`,
  };
}

function simulateDownwardTof(
  simTimeSec: number,
  user: UserState,
  obstacles: WorldObstacle[],
  imu: ImuReading,
  config: SimulationConfig,
  faults: FaultInjectionState,
  rng: SeededRNG
): SensorReading {
  const sensorId: SensorId = 'downward_tof';
  const maxRange = config.sensorRanges[sensorId];
  const fovDeg = config.sensorFovDeg[sensorId];

  if (faults.failedSensors.includes(sensorId)) {
    return {
      sensorId,
      label: SENSOR_LABELS[sensorId],
      timestamp: simTimeSec,
      measuredDistance: null,
      maxRange,
      fovDeg,
      validity: false,
      confidence: 0,
      directionDeg: 0,
      sensorHealth: 'DISCONNECTED',
      note: 'ToF sensor disconnected',
    };
  }

  // Look at floor ~0.95m ahead of user
  const headingRad = degToRad(user.headingDeg);
  const lookAheadM = 0.95;
  const sampleX = user.x + Math.cos(headingRad) * lookAheadM;
  const sampleY = user.y + Math.sin(headingRad) * lookAheadM;

  let floorDropM = 0;
  let hitHazard: WorldObstacle | null = null;

  for (const obs of obstacles) {
    if (obs.category !== 'ground_hazard') continue;
    const halfW = obs.width / 2;
    const halfH = obs.height / 2;
    if (
      sampleX >= obs.x - halfW &&
      sampleX <= obs.x + halfW &&
      sampleY >= obs.y - halfH &&
      sampleY <= obs.y + halfH
    ) {
      floorDropM = Math.abs(obs.elevationM);
      hitHazard = obs;
      break;
    }
  }

  // Pitch shifts apparent slant distance; compensate using IMU in fusion/risk, raw sensor sees pitch effect
  const pitchRad = degToRad(imu.pitchDeg);
  const rawSlant = (NOMINAL_FLOOR_TOF_DISTANCE_M + floorDropM) / Math.max(0.75, Math.cos(pitchRad));
  const noise = rng.gaussian(0, faults.poorLighting ? 0.06 : 0.02);
  const measured = clamp(rawSlant + noise, 0.2, maxRange);

  // Occasional invalid optical reading in poor lighting
  if (faults.poorLighting && rng.next() < 0.08) {
    return {
      sensorId,
      label: SENSOR_LABELS[sensorId],
      timestamp: simTimeSec,
      measuredDistance: null,
      maxRange,
      fovDeg,
      validity: false,
      confidence: 0.2,
      directionDeg: 0,
      sensorHealth: 'DEGRADED',
      note: 'Optical ToF invalid sample',
    };
  }

  return {
    sensorId,
    label: SENSOR_LABELS[sensorId],
    timestamp: simTimeSec,
    measuredDistance: Number(measured.toFixed(3)),
    maxRange,
    fovDeg,
    validity: true,
    confidence: faults.poorLighting ? 0.72 : 0.92,
    directionDeg: 0,
    sensorHealth: 'HEALTHY',
    hitObjectId: hitHazard?.id,
    note: hitHazard ? `Discontinuity over ${hitHazard.label}` : 'Nominal floor profile',
  };
}

export function simulateSensorSuite(
  simTimeSec: number,
  user: UserState,
  obstacles: WorldObstacle[],
  config: SimulationConfig,
  faults: FaultInjectionState,
  rng: SeededRNG
): { readings: Record<SensorId, SensorReading>; imu: ImuReading } {
  const imu = simulateImu(simTimeSec, user, rng);

  const readings: Record<SensorId, SensorReading> = {
    front_ultrasonic: simulateSingleUltrasonic(
      'front_ultrasonic',
      simTimeSec,
      user,
      obstacles,
      config,
      faults,
      rng
    ),
    left_ultrasonic: simulateSingleUltrasonic(
      'left_ultrasonic',
      simTimeSec,
      user,
      obstacles,
      config,
      faults,
      rng
    ),
    right_ultrasonic: simulateSingleUltrasonic(
      'right_ultrasonic',
      simTimeSec,
      user,
      obstacles,
      config,
      faults,
      rng
    ),
    upper_ultrasonic: simulateSingleUltrasonic(
      'upper_ultrasonic',
      simTimeSec,
      user,
      obstacles,
      config,
      faults,
      rng
    ),
    downward_tof: simulateDownwardTof(
      simTimeSec,
      user,
      obstacles,
      imu,
      config,
      faults,
      rng
    ),
  };

  return { readings, imu };
}
