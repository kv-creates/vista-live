import { MaterialType, SensorId, SimulationConfig } from '../types/simulation';

export const DEFAULT_SIM_CONFIG: SimulationConfig = {
  dtSec: 0.1, // 10 Hz update cycle
  seed: 202705,
  worldWidthM: 16,
  worldHeightM: 10,
  occupancyCellSizeM: 0.5,
  sensorRanges: {
    front_ultrasonic: 4.0,
    left_ultrasonic: 3.2,
    right_ultrasonic: 3.2,
    upper_ultrasonic: 3.0,
    downward_tof: 2.2,
  },
  sensorFovDeg: {
    front_ultrasonic: 30,
    left_ultrasonic: 30,
    right_ultrasonic: 30,
    upper_ultrasonic: 35,
    downward_tof: 25,
  },
  cameraMaxRangeM: 6.5,
  cameraFovDeg: 78,
  dropoffConfirmFrames: 3, // Require repeated observations before classifying drop-off
  staleTrackAgeSec: 1.5,
  riskWeights: {
    ttcWeight: 0.45,
    distanceWeight: 0.35,
    confidenceWeight: 0.2,
    dropoffMultiplier: 1.5,
  },
};

export const SENSOR_DIRECTIONS_DEG: Record<SensorId, number> = {
  front_ultrasonic: 0,
  left_ultrasonic: -35,
  right_ultrasonic: 35,
  upper_ultrasonic: 0,
  downward_tof: 0,
};

export const SENSOR_LABELS: Record<SensorId, string> = {
  front_ultrasonic: 'Front Ultrasonic (0°)',
  left_ultrasonic: 'Left Ultrasonic (-35°)',
  right_ultrasonic: 'Right Ultrasonic (+35°)',
  upper_ultrasonic: 'Upper Ultrasonic (Overhead)',
  downward_tof: 'Downward ToF (Floor)',
};

// Material reflectivity for ultrasonic echo quality (0..1)
export const ULTRASONIC_MATERIAL_REFLECTIVITY: Record<MaterialType, number> = {
  concrete: 0.96,
  metal: 0.95,
  wood: 0.9,
  plastic: 0.88,
  glass: 0.92, // Glass reflects ultrasound well when perpendicular, but degrades at steep angles
  human: 0.78,
  fabric: 0.32, // Soft curtains absorb acoustic energy
  void: 0.0,
};

// Optical visibility for camera / ToF (0..1)
export const OPTICAL_MATERIAL_VISIBILITY: Record<MaterialType, number> = {
  concrete: 0.95,
  metal: 0.88,
  wood: 0.94,
  plastic: 0.9,
  glass: 0.18, // Transparent glass is very hard for camera & optical ToF
  human: 0.93,
  fabric: 0.85,
  void: 0.25,
};

export const NOMINAL_FLOOR_TOF_DISTANCE_M = 1.15; // Waist/chest mounted sensor looking down ~45 deg to floor
