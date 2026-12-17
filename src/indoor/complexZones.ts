import { WorldObstacle } from '../types/simulation';
import { HumanModelVariant } from '../game/character/RiggedHumanGLB';

export type IndoorWingId =
  | 'central_atrium'
  | 'academic_wing'
  | 'library_wing'
  | 'electronics_lab'
  | 'hospital_wing'
  | 'public_concourse'
  | 'hazard_test_area';

export type IndoorPresetId =
  | 'university'
  | 'hospital'
  | 'library'
  | 'shopping_concourse'
  | 'transit_concourse';

export interface IndoorFloorSlab {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  color: string;
}

export interface IndoorRamp {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  slopeRad: number;
}

export interface IndoorPedestrianDef {
  id: string;
  wingId: IndoorWingId;
  variant: HumanModelVariant;
  label: string;
  waypoints: Array<[number, number]>;
  speedMps: number;
  tintColor?: string;
}

export interface IndoorWingDef {
  id: IndoorWingId;
  name: string;
  subtitle: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: { x: number; y: number; z: number; headingDeg: number };
  ceilingHeightM: number;
  hasSkylight?: boolean;
  hasMezzanine?: boolean;
  floors: IndoorFloorSlab[];
  ramps: IndoorRamp[];
  obstacles: WorldObstacle[];
  pedestrians: IndoorPedestrianDef[];
  landmarks: Array<{
    id: string;
    label: string;
    x: number;
    y: number;
    z: number;
    beaconId: string;
    nfcId: string;
    message: string;
  }>;
}

function wall(
  id: string,
  label: string,
  x: number,
  z: number,
  w: number,
  d: number,
  topH = 3.8
): WorldObstacle {
  return {
    id,
    objectClass: 'wall',
    category: 'static',
    label,
    x,
    y: z,
    width: w,
    height: d,
    elevationM: 0,
    topElevationM: topH,
    hazardLevel: 'medium',
    vx: 0,
    vy: 0,
    material: 'concrete',
    detectionDifficulty: 'low',
  };
}

function obs(
  id: string,
  objectClass: WorldObstacle['objectClass'],
  label: string,
  x: number,
  z: number,
  w: number,
  d: number,
  opts: Partial<WorldObstacle> = {}
): WorldObstacle {
  return {
    id,
    objectClass,
    category: opts.category ?? 'static',
    label,
    x,
    y: z,
    width: w,
    height: d,
    elevationM: opts.elevationM ?? 0,
    topElevationM: opts.topElevationM ?? 1.2,
    hazardLevel: opts.hazardLevel ?? 'medium',
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    material: opts.material ?? 'wood',
    detectionDifficulty: opts.detectionDifficulty ?? 'low',
    angleRad: opts.angleRad,
    patrolBounds: opts.patrolBounds,
  };
}

/**
 * 140m (X: 0..140) x 100m (Z: 0..100) Connected 2-Level Indoor Architectural Complex.
 * Every space is strictly indoors with ceilings, interior daylight skylights, balconies, and corridors.
 */
export const INDOOR_WINGS: Record<IndoorWingId, IndoorWingDef> = {
  central_atrium: {
    id: 'central_atrium',
    name: 'A. Central University Atrium',
    subtitle: 'Grand Skylight Hall, Level-2 Interior Balcony, Elevator & Reception',
    bounds: { minX: 0, maxX: 45, minZ: 0, maxZ: 50 },
    spawn: { x: 8, y: 0.15, z: 25, headingDeg: 0 },
    ceilingHeightM: 7.5,
    hasSkylight: true,
    hasMezzanine: true,
    floors: [
      { id: 'atr-gnd', x: 22.5, y: 0, z: 25, w: 45, d: 50, color: '#dad8d0' },
      // Level 2 Mezzanine Balcony along North & West sides (y = 3.6m)
      { id: 'atr-lvl2-n', x: 22.5, y: 3.6, z: 6, w: 45, d: 10, color: '#cfccc4' },
      { id: 'atr-lvl2-s', x: 22.5, y: 3.6, z: 44, w: 45, d: 10, color: '#cfccc4' },
    ],
    ramps: [],
    obstacles: [
      wall('atr-w-ext', 'Main Entrance Wall', 0.4, 25, 0.8, 50, 7.5),
      wall('atr-n-ext', 'Atrium North Wall', 22.5, 0.4, 45, 0.8, 7.5),
      obs('atr-glass-entry', 'glass_door', 'Main Glass Entrance', 3.0, 25, 0.16, 4.2, {
        material: 'glass',
        topElevationM: 2.6,
        detectionDifficulty: 'high',
      }),
      obs('atr-reception', 'table', 'Atrium Reception Desk', 16, 18, 4.2, 1.1, { topElevationM: 1.05 }),
      obs('atr-bench-1', 'table', 'Atrium Bench North', 24, 14, 2.4, 0.7, { topElevationM: 0.48 }),
      obs('atr-bench-2', 'table', 'Atrium Bench South', 24, 36, 2.4, 0.7, { topElevationM: 0.48 }),
      obs('atr-pillar-1', 'pillar', 'Atrium Structural Column', 32, 16, 0.9, 0.9, { topElevationM: 7.5, material: 'concrete' }),
      obs('atr-pillar-2', 'pillar', 'Atrium Structural Column', 32, 34, 0.9, 0.9, { topElevationM: 7.5, material: 'concrete' }),
      obs('atr-elevator', 'cupboard', 'Glass Elevator Core', 38, 10, 2.6, 2.6, { topElevationM: 7.5, material: 'metal' }),
      obs('atr-sign', 'overhead_beam', 'Atrium Directory Signboard', 20, 25, 0.35, 3.6, {
        category: 'overhead',
        elevationM: 2.25,
        topElevationM: 2.75,
        material: 'metal',
      }),
    ],
    pedestrians: [
      { id: 'ped-atr-1', wingId: 'central_atrium', variant: 'soldier', label: 'Atrium Pedestrian 1', waypoints: [[12, 22], [38, 22], [38, 28], [12, 28]], speedMps: 1.0 },
      { id: 'ped-atr-2', wingId: 'central_atrium', variant: 'xbot', label: 'Atrium Pedestrian 2', waypoints: [[28, 12], [28, 38]], speedMps: 0.95, tintColor: '#79C8CE' },
      { id: 'ped-atr-3', wingId: 'central_atrium', variant: 'soldier', label: 'Atrium Visitor', waypoints: [[14, 32], [36, 18]], speedMps: 0.85 },
    ],
    landmarks: [
      { id: 'lm-atr-entry', label: 'Main Atrium Entrance', x: 5, y: 1.1, z: 25, beaconId: 'ble-entrance', nfcId: 'nfc-entrance', message: 'Central University Atrium. Academic Wing East, Hospital Wing South.' },
      { id: 'lm-atr-rec', label: 'Atrium Reception', x: 16, y: 1.1, z: 20, beaconId: 'ble-corridor', nfcId: 'nfc-junction-a', message: 'Atrium Reception Desk confirmed.' },
    ],
  },

  academic_wing: {
    id: 'academic_wing',
    name: 'B. Academic Wing',
    subtitle: 'Long Corridors, Classrooms, Open Cupboards & Furniture',
    bounds: { minX: 45, maxX: 95, minZ: 0, maxZ: 50 },
    spawn: { x: 48, y: 0.15, z: 25, headingDeg: 0 },
    ceilingHeightM: 3.4,
    floors: [{ id: 'acad-fl', x: 70, y: 0, z: 25, w: 50, d: 50, color: '#d5d3cc' }],
    ramps: [],
    obstacles: [
      wall('acad-n-ext', 'Academic North Wall', 70, 0.4, 50, 0.8, 3.4),
      wall('acad-cor-n1', 'Classroom Corridor North', 58, 21.0, 22, 0.35, 3.4),
      wall('acad-cor-n2', 'Classroom Corridor North', 83, 21.0, 20, 0.35, 3.4),
      wall('acad-cor-s1', 'Classroom Corridor South', 58, 29.0, 22, 0.35, 3.4),
      wall('acad-cor-s2', 'Classroom Corridor South', 83, 29.0, 20, 0.35, 3.4),
      obs('acad-chair-1', 'chair', 'Corridor Wooden Chair', 58, 25.0, 0.65, 0.65, { hazardLevel: 'high', topElevationM: 0.95 }),
      obs('acad-protrusion', 'wall_protrusion', 'Wall Column Protrusion', 64, 22.0, 0.85, 1.4, { material: 'concrete', topElevationM: 3.2 }),
      obs('acad-cupboard', 'cupboard', 'Wall Cabinet', 74, 21.7, 1.4, 0.6, { topElevationM: 2.15 }),
      obs('acad-open-cupboard', 'open_cupboard_door', 'Open Cupboard Door (1.55m)', 74, 23.0, 0.8, 0.75, {
        category: 'overhead',
        elevationM: 1.48,
        topElevationM: 2.08,
        hazardLevel: 'high',
      }),
      obs('acad-hanging-sign', 'overhead_beam', 'Overhead Corridor Sign', 82, 25, 0.45, 2.2, {
        category: 'overhead',
        elevationM: 1.68,
        topElevationM: 2.15,
        material: 'metal',
      }),
      obs('acad-classroom-desk', 'table', 'Classroom Table', 70, 12, 1.8, 0.9, { topElevationM: 0.76 }),
    ],
    pedestrians: [
      { id: 'ped-acad-1', wingId: 'academic_wing', variant: 'soldier', label: 'Approaching Student', waypoints: [[90, 25], [50, 25]], speedMps: 1.05 },
      { id: 'ped-acad-2', wingId: 'academic_wing', variant: 'xbot', label: 'Crossing Faculty', waypoints: [[70, 16], [70, 36]], speedMps: 0.85, tintColor: '#E7B76A' },
    ],
    landmarks: [
      { id: 'lm-acad-junc', label: 'Academic Junction A', x: 70, y: 1.1, z: 22, beaconId: 'ble-junction-a', nfcId: 'nfc-junction-a', message: 'Academic Wing Junction A. Library East, Lab 204 North-East.' },
    ],
  },

  library_wing: {
    id: 'library_wing',
    name: 'C. Library Wing',
    subtitle: 'Glass Entrance, Narrow Bookshelf Aisles & Reading Hall',
    bounds: { minX: 95, maxX: 140, minZ: 0, maxZ: 50 },
    spawn: { x: 97, y: 0.15, z: 25, headingDeg: 0 },
    ceilingHeightM: 3.6,
    floors: [{ id: 'lib-fl', x: 117.5, y: 0, z: 25, w: 45, d: 50, color: '#cbc5ba' }],
    ramps: [],
    obstacles: [
      wall('lib-n', 'Library North Wall', 117.5, 0.4, 45, 0.8, 3.6),
      wall('lib-e', 'Library East Wall', 139.6, 25, 0.8, 50, 3.6),
      obs('lib-glass-door', 'glass_door', 'Library Glass Entrance', 100, 25, 0.16, 3.4, {
        material: 'glass',
        topElevationM: 2.45,
        hazardLevel: 'high',
        detectionDifficulty: 'high',
      }),
      // Bookshelves forming 0.45m narrow gap vs 1.40m accessible aisle
      obs('lib-shelf-1', 'cupboard', 'Bookshelf Stack A', 114, 21.0, 5.5, 0.8, { topElevationM: 2.2 }),
      obs('lib-shelf-2', 'cupboard', 'Bookshelf Stack B (0.45m Narrow Gap)', 114, 22.25, 5.5, 0.8, { topElevationM: 2.2 }),
      obs('lib-shelf-3', 'cupboard', 'Bookshelf Stack C (1.40m Accessible Aisle)', 114, 24.45, 5.5, 0.8, { topElevationM: 2.2 }),
      obs('lib-table-1', 'table', 'Reading Table 1', 128, 19, 2.4, 1.1, { topElevationM: 0.78 }),
      obs('lib-chair-1', 'chair', 'Reading Chair', 128, 20.5, 0.6, 0.6, { topElevationM: 0.9 }),
      obs('lib-table-2', 'table', 'Reading Table 2', 128, 30, 2.4, 1.1, { topElevationM: 0.78 }),
    ],
    pedestrians: [
      { id: 'ped-lib-1', wingId: 'library_wing', variant: 'xbot', label: 'Library Reader', waypoints: [[106, 27], [134, 27]], speedMps: 0.8, tintColor: '#8DBA9C' },
    ],
    landmarks: [
      { id: 'lm-lib-desk', label: 'Library Reading Hall', x: 104, y: 1.1, z: 22, beaconId: 'ble-corridor', nfcId: 'nfc-entrance', message: 'University Library Reading Hall.' },
    ],
  },

  electronics_lab: {
    id: 'electronics_lab',
    name: 'D. Electronics Laboratory 204',
    subtitle: 'Workbenches, Electronic Equipment, Hanging Busway & Narrow Passages',
    bounds: { minX: 95, maxX: 140, minZ: 50, maxZ: 75 },
    spawn: { x: 98, y: 0.15, z: 62, headingDeg: 0 },
    ceilingHeightM: 3.4,
    floors: [{ id: 'lab-fl', x: 117.5, y: 0, z: 62.5, w: 45, d: 25, color: '#c4cacd' }],
    ramps: [],
    obstacles: [
      wall('lab-e', 'Lab East Wall', 139.6, 62.5, 0.8, 25, 3.4),
      obs('lab-bench-1', 'table', 'Lab Workbench A', 115, 57, 3.6, 1.1, { material: 'metal', topElevationM: 0.88 }),
      obs('lab-bench-2', 'table', 'Lab Workbench B', 115, 67, 3.6, 1.1, { material: 'metal', topElevationM: 0.88 }),
      obs('lab-chair-1', 'chair', 'Lab Chair', 114, 59, 0.55, 0.55, { topElevationM: 0.88 }),
      obs('lab-busway', 'overhead_beam', 'Overhead Power Busway', 124, 62, 0.7, 3.2, {
        category: 'overhead',
        elevationM: 1.62,
        topElevationM: 2.05,
        material: 'metal',
      }),
    ],
    pedestrians: [
      { id: 'ped-lab-1', wingId: 'electronics_lab', variant: 'soldier', label: 'Lab Technician', waypoints: [[105, 62], [132, 62]], speedMps: 0.85 },
    ],
    landmarks: [
      { id: 'lm-lab-204', label: 'Laboratory 204', x: 110, y: 1.1, z: 60, beaconId: 'ble-elec-204', nfcId: 'nfc-elec-204', message: 'Electronics Laboratory 204 confirmed.' },
    ],
  },

  hospital_wing: {
    id: 'hospital_wing',
    name: 'E. Hospital / Healthcare Wing',
    subtitle: 'Reception Hall, Waiting Benches, Moving Trolley & Clinical Corridor',
    bounds: { minX: 0, maxX: 48, minZ: 50, maxZ: 100 },
    spawn: { x: 6, y: 0.15, z: 75, headingDeg: 0 },
    ceilingHeightM: 3.5,
    floors: [{ id: 'hosp-fl', x: 24, y: 0, z: 75, w: 48, d: 50, color: '#e2e5e3' }],
    ramps: [],
    obstacles: [
      wall('hosp-w', 'Hospital West Wall', 0.4, 75, 0.8, 50, 3.5),
      wall('hosp-s', 'Hospital South Wall', 24, 99.6, 48, 0.8, 3.5),
      wall('hosp-cor-n', 'Clinical Corridor North', 26, 70, 38, 0.35, 3.5),
      wall('hosp-cor-s', 'Clinical Corridor South', 26, 80, 38, 0.35, 3.5),
      obs('hosp-rec', 'table', 'Hospital Reception', 12, 72, 3.2, 1.0, { topElevationM: 1.05 }),
      obs('hosp-bench', 'table', 'Patient Waiting Bench', 22, 78.5, 2.6, 0.7, { topElevationM: 0.48 }),
      obs('hosp-cart', 'moving_cart', 'Medical Supply Trolley', 32, 75, 0.95, 0.7, {
        category: 'dynamic',
        material: 'metal',
        topElevationM: 1.05,
        vx: -0.75,
        vy: 0,
        patrolBounds: { minX: 14, maxX: 42, minY: 72, maxY: 78 },
      }),
    ],
    pedestrians: [
      { id: 'ped-hosp-1', wingId: 'hospital_wing', variant: 'soldier', label: 'Clinical Staff', waypoints: [[42, 73.5], [10, 73.5]], speedMps: 1.05 },
      { id: 'ped-hosp-2', wingId: 'hospital_wing', variant: 'xbot', label: 'Outpatient Visitor', waypoints: [[14, 77], [40, 77]], speedMps: 0.85, tintColor: '#62B8AB' },
      { id: 'ped-hosp-3', wingId: 'hospital_wing', variant: 'xbot', label: 'Nurse Crossing', waypoints: [[28, 71], [28, 79]], speedMps: 0.8, tintColor: '#79C8CE' },
    ],
    landmarks: [
      { id: 'lm-hosp-rec', label: 'Hospital Reception', x: 12, y: 1.1, z: 73, beaconId: 'ble-corridor', nfcId: 'nfc-entrance', message: 'Hospital Wing Reception confirmed.' },
    ],
  },

  public_concourse: {
    id: 'public_concourse',
    name: 'F. Public Indoor Concourse',
    subtitle: 'Indoor Atrium, Glass Shopfronts, Food Court & Multi-Agent Crowd',
    bounds: { minX: 48, maxX: 95, minZ: 50, maxZ: 100 },
    spawn: { x: 52, y: 0.15, z: 75, headingDeg: 0 },
    ceilingHeightM: 6.5,
    hasSkylight: true,
    floors: [{ id: 'conc-fl', x: 71.5, y: 0, z: 75, w: 47, d: 50, color: '#dbd6cd' }],
    ramps: [],
    obstacles: [
      wall('conc-s', 'Concourse South Wall', 71.5, 99.6, 47, 0.8, 6.5),
      obs('conc-glass', 'glass_door', 'Concourse Glass Partition', 66, 62, 0.16, 4.8, {
        material: 'glass',
        topElevationM: 2.6,
        detectionDifficulty: 'high',
      }),
      obs('conc-table-1', 'table', 'Food Court Table 1', 74, 70, 1.5, 1.5, { topElevationM: 0.78 }),
      obs('conc-chair-1', 'chair', 'Food Court Chair', 72.5, 70, 0.6, 0.6, { topElevationM: 0.9 }),
      obs('conc-table-2', 'table', 'Food Court Table 2', 80, 82, 1.5, 1.5, { topElevationM: 0.78 }),
      obs('conc-pillar', 'pillar', 'Concourse Column', 68, 75, 0.9, 0.9, { topElevationM: 6.5, material: 'concrete' }),
    ],
    pedestrians: [
      { id: 'ped-conc-1', wingId: 'public_concourse', variant: 'soldier', label: 'Concourse Pedestrian 1', waypoints: [[56, 68], [88, 84]], speedMps: 1.0 },
      { id: 'ped-conc-2', wingId: 'public_concourse', variant: 'xbot', label: 'Concourse Pedestrian 2', waypoints: [[88, 68], [56, 84]], speedMps: 0.95, tintColor: '#E7B76A' },
      { id: 'ped-conc-3', wingId: 'public_concourse', variant: 'xbot', label: 'Concourse Pedestrian 3', waypoints: [[71, 58], [71, 92]], speedMps: 0.9, tintColor: '#79C8CE' },
    ],
    landmarks: [
      { id: 'lm-conc-hub', label: 'Public Concourse', x: 58, y: 1.1, z: 75, beaconId: 'ble-junction-a', nfcId: 'nfc-junction-a', message: 'Public Indoor Concourse. Hazard Testing Area East.' },
    ],
  },

  hazard_test_area: {
    id: 'hazard_test_area',
    name: 'G. Dedicated Hazard Testing Area',
    subtitle: 'Staircases, Ramps, Floor Openings, Glass Doors, Soft Curtains & Angled Walls',
    bounds: { minX: 95, maxX: 140, minZ: 75, maxZ: 100 },
    spawn: { x: 98, y: 0.15, z: 88, headingDeg: 0 },
    ceilingHeightM: 4.0,
    floors: [
      { id: 'haz-fl-w', x: 101.6, y: 0, z: 87.5, w: 13.2, d: 25, color: '#cccfc9' },
      { id: 'haz-fl-e', x: 125.9, y: 0, z: 87.5, w: 28.2, d: 25, color: '#cccfc9' },
      { id: 'haz-fl-n', x: 110, y: 0, z: 80.75, w: 3.6, d: 11.5, color: '#cccfc9' },
      { id: 'haz-fl-s', x: 110, y: 0, z: 94.75, w: 3.6, d: 10.5, color: '#cccfc9' },
    ],
    ramps: [{ id: 'haz-ramp-1', x: 128, y: 0.3, z: 80, w: 4.2, d: 2.4, slopeRad: 0.15 }],
    obstacles: [
      wall('haz-e', 'Test Area East Wall', 139.6, 87.5, 0.8, 25, 4.0),
      wall('haz-s', 'Test Area South Wall', 117.5, 99.6, 45, 0.8, 4.0),
      obs('haz-stairs-down', 'downward_staircase', 'Descending Test Staircase', 110, 88, 3.6, 3.0, {
        category: 'ground_hazard',
        elevationM: -1.4,
        topElevationM: 0,
        hazardLevel: 'critical',
        material: 'concrete',
      }),
      obs('haz-floor-pit', 'floor_opening', 'Floor Discontinuity Opening', 120, 94, 2.0, 2.0, {
        category: 'ground_hazard',
        elevationM: -1.0,
        topElevationM: 0,
        hazardLevel: 'critical',
        material: 'void',
      }),
      obs('haz-glass-door', 'glass_door', 'Test Transparent Glass Door', 115, 81, 0.16, 3.0, {
        material: 'glass',
        topElevationM: 2.35,
        detectionDifficulty: 'high',
      }),
      obs('haz-curtain', 'soft_curtain', 'Acoustic Soft Curtain', 123, 88, 0.25, 2.4, {
        material: 'fabric',
        topElevationM: 2.4,
        detectionDifficulty: 'high',
      }),
      obs('haz-angled-wall', 'angled_wall', '48° Angled Wall', 129, 93, 2.8, 0.3, {
        material: 'concrete',
        topElevationM: 2.6,
        angleRad: -0.84,
        detectionDifficulty: 'high',
      }),
      obs('haz-cupboard', 'open_cupboard_door', 'Test Open Cupboard (1.55m)', 134, 88, 0.85, 0.8, {
        category: 'overhead',
        elevationM: 1.48,
        topElevationM: 2.05,
        hazardLevel: 'high',
      }),
    ],
    pedestrians: [
      { id: 'ped-haz-1', wingId: 'hazard_test_area', variant: 'xbot', label: 'Safety Observer', waypoints: [[102, 79], [134, 79]], speedMps: 0.8, tintColor: '#8DBA9C' },
    ],
    landmarks: [
      { id: 'lm-haz-entry', label: 'Hazard Testing Bay', x: 100, y: 1.1, z: 85, beaconId: 'ble-staircase-a', nfcId: 'nfc-comp-205', message: 'Dedicated Hazard Testing Area. Proceed with white cane.' },
    ],
  },
};

export const INDOOR_WING_LIST: IndoorWingDef[] = Object.values(INDOOR_WINGS);

export const INDOOR_PRESETS: Array<{ id: IndoorPresetId; label: string; defaultWing: IndoorWingId }> = [
  { id: 'university', label: 'University Complex', defaultWing: 'central_atrium' },
  { id: 'hospital', label: 'Hospital Wing', defaultWing: 'hospital_wing' },
  { id: 'library', label: 'Library Wing', defaultWing: 'library_wing' },
  { id: 'shopping_concourse', label: 'Public Concourse', defaultWing: 'public_concourse' },
  { id: 'transit_concourse', label: 'Hazard & Transit Bay', defaultWing: 'hazard_test_area' },
];

export function findWingAtPosition(x: number, z: number): IndoorWingDef {
  for (const w of INDOOR_WING_LIST) {
    if (x >= w.bounds.minX && x <= w.bounds.maxX && z >= w.bounds.minZ && z <= w.bounds.maxZ) {
      return w;
    }
  }
  return INDOOR_WINGS.central_atrium;
}
