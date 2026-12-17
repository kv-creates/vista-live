import { SensorId } from '../types/simulation';
import { IndoorWingId } from './complexZones';

export interface IndoorScenarioDef {
  id: string;
  number: number;
  title: string;
  wingId: IndoorWingId;
  description: string;
  spawn: { x: number; y: number; z: number; headingDeg: number };
  waypoints: Array<[number, number]>;
  defaultWalkingSpeedMps: number;
  initialFailedSensors?: SensorId[];
  initialCameraOccluded?: boolean;
  expectedOutcome: string;
}

export const INDOOR_SCENARIOS: IndoorScenarioDef[] = [
  {
    id: 's01_university_corridor',
    number: 1,
    title: '1. University Corridor',
    wingId: 'academic_wing',
    description: 'Academic corridor with wooden chair and structural wall protrusion.',
    spawn: { x: 48, y: 0.15, z: 25, headingDeg: 0 },
    waypoints: [[54, 25], [60, 26.2], [68, 25]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Detects chair & protrusion; calculates remaining clearance in metres.',
  },
  {
    id: 's02_head_level_cupboard',
    number: 2,
    title: '2. Head-Level Cupboard',
    wingId: 'academic_wing',
    description: 'Open cupboard door (1.48m–2.08m) and hanging corridor signboard.',
    spawn: { x: 67, y: 0.15, z: 23.0, headingDeg: 0 },
    waypoints: [[76, 23.2], [85, 25]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Upper ultrasonic & camera detect overhead hazard above white-cane height.',
  },
  {
    id: 's03_approaching_pedestrian',
    number: 3,
    title: '3. Approaching Pedestrian',
    wingId: 'academic_wing',
    description: 'Pedestrian agent approaches directly along the Academic corridor.',
    spawn: { x: 50, y: 0.15, z: 25, headingDeg: 0 },
    waypoints: [[75, 25]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Kalman tracker estimates negative closing velocity and decreasing TTC.',
  },
  {
    id: 's04_crossing_pedestrian',
    number: 4,
    title: '4. Crossing Pedestrian (CPA)',
    wingId: 'academic_wing',
    description: 'Pedestrian agent crosses laterally across the projected walking trajectory.',
    spawn: { x: 61, y: 0.15, z: 25, headingDeg: 0 },
    waypoints: [[78, 25]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: '2D Closest Point of Approach (CPA) predicts lateral intersection.',
  },
  {
    id: 's05_downward_staircase',
    number: 5,
    title: '5. Downward Staircase',
    wingId: 'hazard_test_area',
    description: 'Descending staircase in Dedicated Hazard Testing Area.',
    spawn: { x: 100, y: 0.15, z: 88, headingDeg: 0 },
    waypoints: [[108.5, 88]],
    defaultWalkingSpeedMps: 0.9,
    expectedOutcome: 'Downward ToF + IMU pitch compensation triggers Priority 1 DROP_OFF.',
  },
  {
    id: 's06_glass_door',
    number: 6,
    title: '6. Transparent Glass Door',
    wingId: 'library_wing',
    description: 'Library glass entrance where camera confidence is low.',
    spawn: { x: 96, y: 0.15, z: 25, headingDeg: 0 },
    waypoints: [[105, 25]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Ultrasonic reflection verifies solid glass barrier despite optical uncertainty.',
  },
  {
    id: 's07_soft_curtain',
    number: 7,
    title: '7. Soft Curtain & Angled Wall',
    wingId: 'hazard_test_area',
    description: 'Acoustic fabric curtain and 48° specular angled wall.',
    spawn: { x: 117, y: 0.15, z: 88, headingDeg: 0 },
    waypoints: [[127, 88], [134, 88]],
    defaultWalkingSpeedMps: 0.9,
    expectedOutcome: 'Weak/missing ultrasonic echoes produce UNKNOWN rather than false CLEAR.',
  },
  {
    id: 's08_library_aisle',
    number: 8,
    title: '8. Library Aisle Clearance',
    wingId: 'library_wing',
    description: '0.45m narrow bookshelf gap vs 1.40m accessible reading aisle.',
    spawn: { x: 106, y: 0.15, z: 24.45, headingDeg: 0 },
    waypoints: [[114, 24.45], [125, 24.45]],
    defaultWalkingSpeedMps: 0.9,
    expectedOutcome: 'Geometric clearance rejects 0.45m gap (<0.60m) and validates 1.40m aisle.',
  },
  {
    id: 's09_hospital_hall',
    number: 9,
    title: '9. Hospital Hall & Moving Trolley',
    wingId: 'hospital_wing',
    description: 'Clinical corridor with multiple pedestrians and moving medical trolley.',
    spawn: { x: 8, y: 0.15, z: 75, headingDeg: 0 },
    waypoints: [[24, 75], [40, 75]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Dynamic accessibility layer updates as trolley and staff pass.',
  },
  {
    id: 's10_atrium_crowd',
    number: 10,
    title: '10. Central Atrium Crowd',
    wingId: 'central_atrium',
    description: 'Grand 2-level indoor atrium with skylight, benches, and interacting pedestrians.',
    spawn: { x: 10, y: 0.15, z: 25, headingDeg: 0 },
    waypoints: [[24, 25], [38, 25]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Multi-pedestrian tracking & risk prioritization in spacious indoor hall.',
  },
  {
    id: 's11_dynamic_doorway',
    number: 11,
    title: '11. Dynamic Concourse Passage',
    wingId: 'public_concourse',
    description: 'Public indoor concourse with crossing pedestrians and food court furniture.',
    spawn: { x: 54, y: 0.15, z: 75, headingDeg: 0 },
    waypoints: [[68, 75], [84, 75]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Dynamic blockage detection and route clearance recalculation.',
  },
  {
    id: 's12_sensor_failure',
    number: 12,
    title: '12. Sensor Failure (Degraded Mode)',
    wingId: 'hazard_test_area',
    description: 'Upper ultrasonic sensor disconnected while approaching overhead cupboard.',
    spawn: { x: 129, y: 0.15, z: 88, headingDeg: 0 },
    waypoints: [[137, 88]],
    defaultWalkingSpeedMps: 0.9,
    initialFailedSensors: ['upper_ultrasonic'],
    expectedOutcome: 'Overhead zone becomes UNKNOWN; hardware fault haptic & audio active.',
  },
  {
    id: 's13_randomized_combination',
    number: 13,
    title: '13. Multi-Obstacle Combination',
    wingId: 'public_concourse',
    description: 'Combined static table, chairs, wall protrusion, and crossing pedestrians resolved via Global NavMesh + DWA.',
    spawn: { x: 52, y: 0.15, z: 72, headingDeg: 0 },
    waypoints: [[68, 75], [82, 73]],
    defaultWalkingSpeedMps: 1.0,
    expectedOutcome: 'Two-level planner navigates around combined static & dynamic hazards without scenario scripts.',
  },
];
