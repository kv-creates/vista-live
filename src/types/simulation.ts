export type SensorId =
  | 'front_ultrasonic'
  | 'left_ultrasonic'
  | 'right_ultrasonic'
  | 'upper_ultrasonic'
  | 'downward_tof';

export type SensorHealth = 'HEALTHY' | 'DEGRADED' | 'DISCONNECTED';

export interface SensorReading {
  sensorId: SensorId;
  label: string;
  timestamp: number; // seconds
  measuredDistance: number | null; // metres, null when no echo / invalid
  maxRange: number; // metres
  fovDeg: number; // degrees
  validity: boolean;
  confidence: number; // 0..1
  directionDeg: number; // relative to user heading
  sensorHealth: SensorHealth;
  targetMaterial?: MaterialType;
  hitObjectId?: string;
  note?: string;
}

export interface ImuReading {
  timestamp: number;
  pitchDeg: number;
  rollDeg: number;
  yawDeg: number;
  caneMotionPhase: number;
  validity: boolean;
  sensorHealth: SensorHealth;
}

export type MaterialType =
  | 'wood'
  | 'metal'
  | 'fabric'
  | 'glass'
  | 'concrete'
  | 'human'
  | 'plastic'
  | 'void';

export type ObstacleCategory = 'static' | 'dynamic' | 'ground_hazard' | 'overhead';

export type ObjectClass =
  | 'chair'
  | 'table'
  | 'cupboard'
  | 'open_cupboard_door'
  | 'wall'
  | 'wall_protrusion'
  | 'pillar'
  | 'stationary_person'
  | 'glass_door'
  | 'pedestrian_approaching'
  | 'pedestrian_away'
  | 'pedestrian_crossing'
  | 'pedestrian_lateral'
  | 'moving_cart'
  | 'downward_staircase'
  | 'staircase_landing'
  | 'floor_opening'
  | 'sudden_dropoff'
  | 'uneven_floor'
  | 'soft_curtain'
  | 'angled_wall'
  | 'overhead_beam';

export interface WorldObstacle {
  id: string;
  objectClass: ObjectClass;
  category: ObstacleCategory;
  label: string;
  x: number; // centre x in metres
  y: number; // centre y in metres
  width: number; // metres
  height: number; // metres (2D footprint depth)
  elevationM: number; // base height from floor in metres (negative = drop-off)
  topElevationM: number; // top height in metres
  hazardLevel: 'low' | 'medium' | 'high' | 'critical';
  vx: number; // m/s
  vy: number; // m/s
  material: MaterialType;
  detectionDifficulty: 'low' | 'medium' | 'high';
  angleRad?: number;
  patrolBounds?: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface CameraObservation {
  observationId: string;
  trackingId: string;
  objectId: string;
  objectClass: ObjectClass;
  bbox: { x: number; y: number; w: number; h: number }; // normalized 0..1 image coords
  estimatedRelPos: { dx: number; dy: number; distance: number; bearingDeg: number };
  confidence: number;
  timestamp: number;
  visibilityState: 'visible' | 'occluded' | 'missed' | 'low_light' | 'transparent_uncertain';
}

export type TrackVisibility = 'confirmed' | 'occluded' | 'stale' | 'lost';

export interface TrackedObject {
  id: string;
  objectClass: ObjectClass;
  category: ObstacleCategory;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  width: number;
  height: number;
  elevationM: number;
  topElevationM: number;
  confidence: number;
  lastObservedAt: number;
  trackAgeSec: number;
  missedFrames: number;
  visibilityStatus: TrackVisibility;
  sources: string[];
}

export type ZoneState = 'CLEAR' | 'BLOCKED' | 'UNKNOWN';

export type OccupancyState =
  | 'OCCUPIED'
  | 'MEASURED_CLEAR'
  | 'UNKNOWN'
  | 'POSSIBLE_HAZARD'
  | 'DROP_OFF'
  | 'STALE_OBSERVATION';

export interface OccupancyCell {
  gx: number;
  gy: number;
  worldX: number;
  worldY: number;
  state: OccupancyState;
  confidence: number;
  lastObservedAt: number;
  dataSource: string;
  hazardCategory: string;
}

export interface CollisionPrediction {
  objectId: string;
  objectClass: ObjectClass;
  label: string;
  distanceM: number;
  closingSpeedMps: number;
  ttcSec: number | null; // null when not approaching
  cpaDistanceM: number;
  timeToCpaSec: number;
  pathOverlap: boolean;
  riskScore: number; // 0..100
  direction: 'left' | 'center' | 'right' | 'overhead' | 'floor';
  confidence: number;
}

export interface CorridorAssessment {
  corridor: 'left' | 'center' | 'right';
  state: ZoneState;
  measuredClearanceM: number;
  confidence: number;
  recommended: boolean;
  advisoryText: string;
}

export type RiskPriorityLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface RiskAlert {
  id: string;
  priority: RiskPriorityLevel;
  category:
    | 'DROP_OFF'
    | 'IMMINENT_FRONTAL'
    | 'IMMINENT_MOVING'
    | 'HEAD_CHEST_HAZARD'
    | 'SIDE_OBSTACLE'
    | 'SENSOR_FAULT'
    | 'ROUTE_INFO'
    | 'SCENE_INFO';
  title: string;
  message: string;
  confidence: number;
  ttcSec: number | null;
  direction: 'left' | 'center' | 'right' | 'overhead' | 'floor' | 'system';
  timestamp: number;
}

export type HapticPattern =
  | 'NONE'
  | 'LEFT_PULSE'
  | 'RIGHT_PULSE'
  | 'BOTH_SLOW_PULSE'
  | 'BOTH_RAPID_PULSE'
  | 'THREE_LONG_PULSES'
  | 'ALTERNATING_UNCERTAIN'
  | 'STARTUP_OK'
  | 'FAULT_REPEATED';

export interface HapticState {
  leftMotorIntensity: number; // 0..100
  rightMotorIntensity: number; // 0..100
  pattern: HapticPattern;
  pulseDurationMs: number;
  pulseFrequencyHz: number;
  priority: RiskPriorityLevel;
  message: string;
}

export interface FeedbackEvent {
  id: string;
  timestamp: number;
  priority: RiskPriorityLevel;
  hapticPattern: HapticPattern;
  leftIntensity: number;
  rightIntensity: number;
  audioMessage: string;
  source: 'safety' | 'sensor_health' | 'navigation';
}

export interface BleBeacon {
  id: string;
  waypointId: string;
  label: string;
  x: number;
  y: number;
  rangeM: number;
  signalConfidence: number; // 0..1
  enabled: boolean;
  hazardNote?: string;
}

export interface NfcTag {
  id: string;
  waypointId: string;
  label: string;
  x: number;
  y: number;
  floor: string;
  confirmedText: string;
}

export interface NavWaypoint {
  id: string;
  label: string;
  x: number;
  y: number;
  floor: string;
  neighbors: string[];
  hazardMetadata?: string;
}

export interface NavigationState {
  currentWaypointId: string | null;
  targetWaypointId: string;
  activeRoute: string[];
  nearestBeaconId: string | null;
  beaconConfidence: number;
  lastNfcConfirmedId: string | null;
  lastNfcTimestamp: number | null;
  nextCue: string;
  availableBeacons: BleBeacon[];
  nfcTags: NfcTag[];
}

export interface UserState {
  x: number;
  y: number;
  headingDeg: number; // 0 = +X (east/right), -90 = north/up
  speedMps: number; // default 1.0
  corridorHalfWidthM: number; // default 0.45
  projectedHorizonSec: number; // default 3.5
  trail: Array<{ x: number; y: number }>;
}

export interface FaultInjectionState {
  failedSensors: SensorId[];
  cameraOccluded: boolean;
  poorLighting: boolean;
  disabledBeacons: string[];
}

export interface SimulationConfig {
  dtSec: number; // e.g., 0.1s (10 Hz)
  seed: number;
  worldWidthM: number;
  worldHeightM: number;
  occupancyCellSizeM: number;
  sensorRanges: Record<SensorId, number>;
  sensorFovDeg: Record<SensorId, number>;
  cameraMaxRangeM: number;
  cameraFovDeg: number;
  dropoffConfirmFrames: number;
  staleTrackAgeSec: number;
  riskWeights: {
    ttcWeight: number;
    distanceWeight: number;
    confidenceWeight: number;
    dropoffMultiplier: number;
  };
}

export type ScenarioId =
  | 'static_corridor'
  | 'head_level_obstacle'
  | 'moving_pedestrian'
  | 'crossing_pedestrian'
  | 'staircase_dropoff'
  | 'transparent_glass'
  | 'soft_curtain_angled_wall'
  | 'multiple_hazards'
  | 'sensor_failure'
  | 'ble_occlusion';

export interface ScenarioDefinition {
  id: ScenarioId;
  number: number;
  name: string;
  shortTitle: string;
  description: string;
  demonstratedCapabilities: string[];
  expectedOutcome: string;
  worldWidthM: number;
  worldHeightM: number;
  initialUser: Omit<UserState, 'trail'>;
  obstacles: WorldObstacle[];
  initialFaults?: Partial<FaultInjectionState>;
}

export interface SimulationSnapshot {
  frame: number;
  simTimeSec: number;
  scenarioId: ScenarioId;
  seed: number;
  user: UserState;
  obstacles: WorldObstacle[];
  sensorReadings: Record<SensorId, SensorReading>;
  imu: ImuReading;
  cameraObservations: CameraObservation[];
  trackedObjects: TrackedObject[];
  occupancyGrid: OccupancyCell[];
  zoneStates: {
    left: ZoneState;
    center: ZoneState;
    right: ZoneState;
    overhead: ZoneState;
    floor: ZoneState;
  };
  corridors: CorridorAssessment[];
  predictions: CollisionPrediction[];
  alerts: RiskAlert[];
  activeTopAlert: RiskAlert | null;
  haptic: HapticState;
  feedbackLog: FeedbackEvent[];
  navigation: NavigationState;
  faults: FaultInjectionState;
  computeTimeMs: number;
}
