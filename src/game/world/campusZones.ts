import { WorldObstacle } from '../../types/simulation';
import { HumanModelVariant } from '../character/RiggedHumanGLB';

export type ZoneId =
  | 'campus_hub'
  | 'academic_building'
  | 'university_library'
  | 'electronics_lab'
  | 'hospital_corridor'
  | 'shopping_mall'
  | 'transit_station'
  | 'test_facility';

export interface ZoneFloorSlab {
  id: string;
  x: number;
  y: number; // elevation
  z: number;
  w: number;
  d: number;
  color: string;
}

export interface ZoneRamp {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  slopeRad: number;
  rotY?: number;
}

export interface CampusNpcDef {
  id: string;
  zoneId: ZoneId;
  variant: HumanModelVariant;
  label: string;
  waypoints: Array<[number, number]>;
  speedMps: number;
  tintColor?: string;
}

export interface CampusZoneDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: { x: number; y: number; z: number; headingDeg: number };
  floorColor: string;
  isOutdoor?: boolean;
  floors: ZoneFloorSlab[];
  ramps: ZoneRamp[];
  obstacles: WorldObstacle[];
  npcs: CampusNpcDef[];
  trees?: Array<[number, number, number]>; // [x, z, scale]
  interactables: Array<{
    id: string;
    type: 'nfc_tag' | 'hinged_door' | 'waypoint';
    label: string;
    x: number;
    y: number;
    z: number;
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
  topH = 3.2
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
 * 8 Connected Zones spanning ~260m (X) x 190m (Z)
 */
export const CAMPUS_ZONES: Record<ZoneId, CampusZoneDef> = {
  campus_hub: {
    id: 'campus_hub',
    name: 'Zone 1 — University Campus Hub',
    subtitle: 'Courtyard, Gardens, Covered Walkway & Building Entrances',
    bounds: { minX: 0, maxX: 70, minZ: 0, maxZ: 60 },
    spawn: { x: 12, y: 0.2, z: 30, headingDeg: 0 },
    floorColor: '#bfc3bd',
    isOutdoor: true,
    floors: [
      { id: 'hub-ground', x: 35, y: 0, z: 30, w: 70, d: 60, color: '#9ba68c' },
      { id: 'hub-walkway-ew', x: 35, y: 0.02, z: 30, w: 70, d: 7, color: '#c8ccc6' },
      { id: 'hub-walkway-ns', x: 35, y: 0.02, z: 30, w: 7, d: 60, color: '#c8ccc6' },
      { id: 'hub-plaza', x: 35, y: 0.03, z: 30, w: 22, d: 22, color: '#d4d6d0' },
    ],
    ramps: [],
    trees: [
      [14, 14, 1.1], [22, 12, 1.3], [48, 14, 1.2], [58, 18, 1.0],
      [14, 46, 1.2], [22, 50, 1.1], [48, 48, 1.3], [58, 44, 1.15],
    ],
    obstacles: [
      wall('hub-n-wall', 'North Campus Gate', 35, 0.5, 70, 1.0, 2.5),
      wall('hub-w-wall', 'West Perimeter', 0.5, 30, 1.0, 60, 2.5),
      obs('hub-bench-1', 'table', 'Courtyard Bench', 28, 24, 2.0, 0.7, { topElevationM: 0.5 }),
      obs('hub-bench-2', 'table', 'Courtyard Bench', 42, 36, 2.0, 0.7, { topElevationM: 0.5 }),
      obs('hub-sign', 'pillar', 'Campus Directory Sign', 26, 30, 0.6, 0.6, { topElevationM: 2.2, material: 'metal' }),
      obs('hub-pillar-1', 'pillar', 'Walkway Column', 55, 26.5, 0.65, 0.65, { topElevationM: 3.0, material: 'concrete' }),
      obs('hub-pillar-2', 'pillar', 'Walkway Column', 55, 33.5, 0.65, 0.65, { topElevationM: 3.0, material: 'concrete' }),
      obs('hub-canopy', 'overhead_beam', 'Covered Walkway Canopy', 60, 30, 10, 7.5, {
        category: 'overhead',
        elevationM: 2.45,
        topElevationM: 2.75,
        material: 'metal',
      }),
    ],
    npcs: [
      { id: 'npc-hub-1', zoneId: 'campus_hub', variant: 'soldier', label: 'Student Walking', waypoints: [[18, 28], [52, 28], [52, 32], [18, 32]], speedMps: 1.05 },
      { id: 'npc-hub-2', zoneId: 'campus_hub', variant: 'xbot', label: 'Campus Visitor', waypoints: [[35, 10], [35, 50]], speedMps: 0.95, tintColor: '#79C8CE' },
    ],
    interactables: [
      { id: 'nfc-hub-gate', type: 'nfc_tag', label: 'Main Campus Entrance NFC', x: 14, y: 1.1, z: 30, message: 'Main Campus Plaza confirmed. Academic Building East, Hospital South.' },
      { id: 'nfc-hub-east', type: 'nfc_tag', label: 'Academic Wing Entry NFC', x: 67, y: 1.1, z: 30, message: 'Entering Zone 2: Academic Building.' },
    ],
  },

  academic_building: {
    id: 'academic_building',
    name: 'Zone 2 — Academic Building',
    subtitle: 'Main Lobby, Lecture Corridors, Open Cupboards & Furniture',
    bounds: { minX: 70, maxX: 135, minZ: 0, maxZ: 60 },
    spawn: { x: 74, y: 0.2, z: 30, headingDeg: 0 },
    floorColor: '#d4d5d0',
    floors: [{ id: 'acad-floor', x: 102.5, y: 0, z: 30, w: 65, d: 60, color: '#d4d5d0' }],
    ramps: [],
    obstacles: [
      // Corridor North & South walls with classroom doorways
      wall('acad-n-ext', 'Academic North Wall', 102.5, 1.0, 65, 0.5, 3.2),
      wall('acad-s-ext', 'Academic South Wall', 102.5, 59.0, 65, 0.5, 3.2),
      wall('acad-cor-n1', 'Corridor North Partition', 86, 25.0, 26, 0.35, 3.0),
      wall('acad-cor-n2', 'Corridor North Partition', 118, 25.0, 28, 0.35, 3.0),
      wall('acad-cor-s1', 'Corridor South Partition', 86, 35.0, 26, 0.35, 3.0),
      wall('acad-cor-s2', 'Corridor South Partition', 118, 35.0, 28, 0.35, 3.0),
      // Furniture & hazards
      obs('acad-chair-1', 'chair', 'Corridor Chair', 88, 30.0, 0.65, 0.65, { hazardLevel: 'high', topElevationM: 0.95 }),
      obs('acad-protrusion', 'wall_protrusion', 'Structural Protrusion', 94, 26.2, 0.9, 1.6, { material: 'concrete', topElevationM: 2.8 }),
      obs('acad-cupboard', 'cupboard', 'Hallway Locker', 106, 25.8, 1.4, 0.6, { topElevationM: 2.1 }),
      obs('acad-open-door', 'open_cupboard_door', 'Open Cupboard Door (1.55m)', 106, 27.1, 0.8, 0.7, {
        category: 'overhead',
        elevationM: 1.45,
        topElevationM: 2.05,
        hazardLevel: 'high',
      }),
      obs('acad-desk-1', 'table', 'Classroom Desk', 98, 16, 1.6, 0.9, { topElevationM: 0.78 }),
      obs('acad-overhead-sign', 'overhead_beam', 'Hanging Exit Sign', 116, 30, 0.5, 1.8, {
        category: 'overhead',
        elevationM: 1.68,
        topElevationM: 2.15,
        material: 'metal',
      }),
    ],
    npcs: [
      { id: 'npc-acad-1', zoneId: 'academic_building', variant: 'soldier', label: 'Approaching Student', waypoints: [[126, 29.5], [78, 29.5]], speedMps: 1.1 },
      { id: 'npc-acad-2', zoneId: 'academic_building', variant: 'xbot', label: 'Crossing Faculty', waypoints: [[101, 18], [101, 44]], speedMps: 0.85, tintColor: '#E7B76A' },
    ],
    interactables: [
      { id: 'nfc-acad-lobby', type: 'nfc_tag', label: 'Academic Lobby NFC', x: 76, y: 1.1, z: 26, message: 'Academic Building Lobby. Library East, Test Facility South.' },
    ],
  },

  university_library: {
    id: 'university_library',
    name: 'Zone 3 — University Library',
    subtitle: 'Glass Entrance, Narrow Bookshelf Aisles & Study Rooms',
    bounds: { minX: 135, maxX: 200, minZ: 0, maxZ: 60 },
    spawn: { x: 139, y: 0.2, z: 30, headingDeg: 0 },
    floorColor: '#c9c4ba',
    floors: [{ id: 'lib-floor', x: 167.5, y: 0, z: 30, w: 65, d: 60, color: '#c9c4ba' }],
    ramps: [],
    obstacles: [
      wall('lib-n', 'Library North Wall', 167.5, 1.0, 65, 0.5, 3.2),
      wall('lib-s', 'Library South Wall', 167.5, 59.0, 65, 0.5, 3.2),
      // Glass Entrance
      obs('lib-glass-door', 'glass_door', 'Library Glass Entrance', 143, 30, 0.16, 3.2, {
        material: 'glass',
        topElevationM: 2.4,
        hazardLevel: 'high',
        detectionDifficulty: 'high',
      }),
      // Bookshelves creating a realistic narrow 0.50m aisle and a wider 1.3m aisle!
      obs('lib-shelf-1', 'cupboard', 'Bookshelf A', 160, 26.0, 6.0, 0.8, { topElevationM: 2.2 }),
      obs('lib-shelf-2', 'cupboard', 'Bookshelf B (Narrow 0.45m Gap)', 160, 27.25, 6.0, 0.8, { topElevationM: 2.2 }),
      obs('lib-shelf-3', 'cupboard', 'Bookshelf C (Accessible 1.4m Aisle)', 160, 29.45, 6.0, 0.8, { topElevationM: 2.2 }),
      obs('lib-table-1', 'table', 'Reading Table 1', 178, 24, 2.4, 1.1, { topElevationM: 0.78 }),
      obs('lib-chair-1', 'chair', 'Study Chair', 178, 25.4, 0.6, 0.6, { topElevationM: 0.9 }),
      obs('lib-table-2', 'table', 'Reading Table 2', 178, 35, 2.4, 1.1, { topElevationM: 0.78 }),
    ],
    npcs: [
      { id: 'npc-lib-1', zoneId: 'university_library', variant: 'soldier', label: 'Library Patron', waypoints: [[152, 32], [186, 32]], speedMps: 0.8 },
    ],
    interactables: [
      { id: 'nfc-lib-desk', type: 'nfc_tag', label: 'Library Helpdesk NFC', x: 148, y: 1.1, z: 26, message: 'University Library confirmed. Glass entrance behind; narrow stacks ahead.' },
    ],
  },

  electronics_lab: {
    id: 'electronics_lab',
    name: 'Zone 4 — Science & Electronics Lab',
    subtitle: 'Laboratory 204, Workbenches, Equipment & Hanging Components',
    bounds: { minX: 200, maxX: 260, minZ: 0, maxZ: 60 },
    spawn: { x: 204, y: 0.2, z: 30, headingDeg: 0 },
    floorColor: '#bfc6c9',
    floors: [{ id: 'lab-floor', x: 230, y: 0, z: 30, w: 60, d: 60, color: '#bfc6c9' }],
    ramps: [],
    obstacles: [
      wall('lab-n', 'Lab North Wall', 230, 1.0, 60, 0.5, 3.2),
      wall('lab-e', 'Lab East Wall', 259.0, 30, 0.5, 60, 3.2),
      obs('lab-bench-1', 'table', 'Electronics Workbench A', 222, 24, 3.5, 1.1, { material: 'metal', topElevationM: 0.85 }),
      obs('lab-bench-2', 'table', 'Electronics Workbench B', 222, 36, 3.5, 1.1, { material: 'metal', topElevationM: 0.85 }),
      obs('lab-chair-1', 'chair', 'Lab Stool', 220, 26, 0.55, 0.55, { topElevationM: 0.85 }),
      obs('lab-hanging-rig', 'overhead_beam', 'Overhead Power Busway', 232, 30, 0.7, 3.2, {
        category: 'overhead',
        elevationM: 1.62,
        topElevationM: 2.05,
        material: 'metal',
      }),
    ],
    npcs: [
      { id: 'npc-lab-1', zoneId: 'electronics_lab', variant: 'xbot', label: 'Lab Researcher', waypoints: [[212, 30], [244, 30]], speedMps: 0.9 },
    ],
    interactables: [
      { id: 'nfc-lab-204', type: 'nfc_tag', label: 'Laboratory 204 NFC', x: 215, y: 1.1, z: 27, message: 'Electronics Laboratory 204 confirmed.' },
    ],
  },

  hospital_corridor: {
    id: 'hospital_corridor',
    name: 'Zone 5 — Hospital / Healthcare Corridor',
    subtitle: 'Reception, Long Clinical Corridor, Moving Carts & Pedestrians',
    bounds: { minX: 0, maxX: 85, minZ: 60, maxZ: 125 },
    spawn: { x: 10, y: 0.2, z: 92, headingDeg: 0 },
    floorColor: '#dfe3e2',
    floors: [{ id: 'hosp-floor', x: 42.5, y: 0, z: 92.5, w: 85, d: 65, color: '#dfe3e2' }],
    ramps: [],
    obstacles: [
      wall('hosp-w', 'Hospital West Wall', 1.0, 92.5, 0.5, 65, 3.2),
      wall('hosp-cor-n', 'Ward North Wall', 45, 86, 68, 0.35, 3.0),
      wall('hosp-cor-s', 'Ward South Wall', 45, 99, 68, 0.35, 3.0),
      obs('hosp-reception', 'table', 'Reception Desk', 18, 88, 3.0, 1.0, { topElevationM: 1.05 }),
      obs('hosp-bench-1', 'table', 'Waiting Bench', 30, 97.5, 2.5, 0.7, { topElevationM: 0.5 }),
      obs('hosp-cart-1', 'moving_cart', 'Medical Supply Cart', 48, 92, 0.95, 0.7, {
        category: 'dynamic',
        material: 'metal',
        topElevationM: 1.05,
        vx: -0.75,
        vy: 0,
        patrolBounds: { minX: 20, maxX: 70, minY: 88, maxY: 96 },
      }),
    ],
    npcs: [
      { id: 'npc-hosp-1', zoneId: 'hospital_corridor', variant: 'soldier', label: 'Hospital Staff', waypoints: [[72, 90], [16, 90]], speedMps: 1.15 },
      { id: 'npc-hosp-2', zoneId: 'hospital_corridor', variant: 'xbot', label: 'Visitor', waypoints: [[24, 94.5], [68, 94.5]], speedMps: 0.9, tintColor: '#8DBA9C' },
      { id: 'npc-hosp-3', zoneId: 'hospital_corridor', variant: 'xbot', label: 'Nurse Crossing', waypoints: [[42, 87.5], [42, 97.5]], speedMps: 0.85 },
    ],
    interactables: [
      { id: 'nfc-hosp-rec', type: 'nfc_tag', label: 'Hospital Reception NFC', x: 16, y: 1.1, z: 90, message: 'Healthcare Wing Reception confirmed.' },
    ],
  },

  shopping_mall: {
    id: 'shopping_mall',
    name: 'Zone 6 — Shopping Mall Atrium',
    subtitle: 'Open Atrium, Glass Shopfronts, Food Court & Multi-Directional Crowd',
    bounds: { minX: 85, maxX: 170, minZ: 60, maxZ: 125 },
    spawn: { x: 92, y: 0.2, z: 92, headingDeg: 0 },
    floorColor: '#d9d5cc',
    floors: [{ id: 'mall-floor', x: 127.5, y: 0, z: 92.5, w: 85, d: 65, color: '#d9d5cc' }],
    ramps: [],
    obstacles: [
      obs('mall-glass-1', 'glass_door', 'Boutique Glass Partition', 115, 76, 0.16, 5.0, {
        material: 'glass',
        topElevationM: 2.6,
        detectionDifficulty: 'high',
      }),
      obs('mall-fc-table-1', 'table', 'Food Court Table 1', 136, 86, 1.4, 1.4, { topElevationM: 0.78 }),
      obs('mall-fc-chair-1', 'chair', 'Food Court Chair', 134.5, 86, 0.6, 0.6, { topElevationM: 0.9 }),
      obs('mall-fc-table-2', 'table', 'Food Court Table 2', 142, 98, 1.4, 1.4, { topElevationM: 0.78 }),
      obs('mall-pillar-1', 'pillar', 'Atrium Column', 124, 92, 0.9, 0.9, { topElevationM: 4.5, material: 'concrete' }),
    ],
    npcs: [
      { id: 'npc-mall-1', zoneId: 'shopping_mall', variant: 'xbot', label: 'Shopper 1', waypoints: [[102, 82], [156, 102]], speedMps: 1.0, tintColor: '#E7B76A' },
      { id: 'npc-mall-2', zoneId: 'shopping_mall', variant: 'soldier', label: 'Shopper 2', waypoints: [[154, 84], [104, 102]], speedMps: 1.05 },
      { id: 'npc-mall-3', zoneId: 'shopping_mall', variant: 'xbot', label: 'Shopper 3', waypoints: [[128, 72], [128, 114]], speedMps: 0.9 },
    ],
    interactables: [
      { id: 'nfc-mall-atrium', type: 'nfc_tag', label: 'Mall Atrium Info NFC', x: 100, y: 1.1, z: 92, message: 'Shopping Mall Central Atrium. Transit Station East.' },
    ],
  },

  transit_station: {
    id: 'transit_station',
    name: 'Zone 7 — Transit Station',
    subtitle: 'Entry Gates, Ticket Counter, Waiting Hall & Platform Access',
    bounds: { minX: 170, maxX: 260, minZ: 60, maxZ: 125 },
    spawn: { x: 176, y: 0.2, z: 92, headingDeg: 0 },
    floorColor: '#c2c7ca',
    floors: [{ id: 'transit-floor', x: 215, y: 0, z: 92.5, w: 90, d: 65, color: '#c2c7ca' }],
    ramps: [],
    obstacles: [
      wall('tr-e', 'Station East Wall', 259.0, 92.5, 0.5, 65, 3.5),
      obs('tr-gate-1', 'wall_protrusion', 'Ticket Gate A', 194, 88, 0.4, 2.2, { material: 'metal', topElevationM: 1.1 }),
      obs('tr-gate-2', 'wall_protrusion', 'Ticket Gate B', 194, 96, 0.4, 2.2, { material: 'metal', topElevationM: 1.1 }),
      obs('tr-counter', 'table', 'Ticket Counter', 184, 78, 4.0, 1.1, { topElevationM: 1.1 }),
      obs('tr-sign', 'overhead_beam', 'Platform Departure Board', 210, 92, 0.5, 3.4, {
        category: 'overhead',
        elevationM: 1.75,
        topElevationM: 2.35,
        material: 'metal',
      }),
      obs('tr-stairs', 'downward_staircase', 'Subway Platform Stairs', 236, 92, 4.2, 3.5, {
        category: 'ground_hazard',
        elevationM: -1.5,
        topElevationM: 0,
        hazardLevel: 'critical',
        material: 'concrete',
      }),
    ],
    npcs: [
      { id: 'npc-tr-1', zoneId: 'transit_station', variant: 'soldier', label: 'Commuter 1', waypoints: [[182, 92], [228, 92]], speedMps: 1.15 },
      { id: 'npc-tr-2', zoneId: 'transit_station', variant: 'xbot', label: 'Commuter 2', waypoints: [[224, 86], [182, 98]], speedMps: 1.0, tintColor: '#79C8CE' },
    ],
    interactables: [
      { id: 'nfc-tr-gates', type: 'nfc_tag', label: 'Transit Gates NFC', x: 190, y: 1.1, z: 92, message: 'Transit Station Concourse. Platform stairs 42m East.' },
    ],
  },

  test_facility: {
    id: 'test_facility',
    name: 'Zone 8 — Staircase & Glass Test Facility',
    subtitle: 'Dedicated Drop-Off, Ramps, Glass Doors, Soft Curtains & Overhangs',
    bounds: { minX: 70, maxX: 170, minZ: 125, maxZ: 190 },
    spawn: { x: 80, y: 0.2, z: 155, headingDeg: 0 },
    floorColor: '#c7cac6',
    floors: [{ id: 'test-floor', x: 120, y: 0, z: 157.5, w: 100, d: 65, color: '#c7cac6' }],
    ramps: [
      { id: 'test-ramp-1', x: 138, y: 0.35, z: 142, w: 4.5, d: 2.5, slopeRad: 0.16 },
    ],
    obstacles: [
      wall('tf-s', 'Test Facility South Wall', 120, 189.0, 100, 0.5, 3.2),
      obs('tf-stairs-down', 'downward_staircase', 'Test Descending Staircase', 102, 155, 3.6, 3.2, {
        category: 'ground_hazard',
        elevationM: -1.4,
        topElevationM: 0,
        hazardLevel: 'critical',
        material: 'concrete',
      }),
      obs('tf-floor-opening', 'floor_opening', 'Test Floor Pit', 118, 168, 2.0, 2.0, {
        category: 'ground_hazard',
        elevationM: -1.0,
        topElevationM: 0,
        hazardLevel: 'critical',
        material: 'void',
      }),
      obs('tf-glass', 'glass_door', 'Test Glass Door', 116, 146, 0.16, 3.0, {
        material: 'glass',
        topElevationM: 2.35,
        detectionDifficulty: 'high',
      }),
      obs('tf-curtain', 'soft_curtain', 'Acoustic Soft Curtain', 128, 155, 0.25, 2.4, {
        material: 'fabric',
        topElevationM: 2.4,
        detectionDifficulty: 'high',
      }),
      obs('tf-angled-wall', 'angled_wall', '48° Specular Angled Wall', 135, 163, 3.0, 0.3, {
        material: 'concrete',
        topElevationM: 2.6,
        angleRad: -0.84,
        detectionDifficulty: 'high',
      }),
      obs('tf-cupboard', 'open_cupboard_door', 'Test Open Cupboard (1.55m)', 146, 155, 0.85, 0.8, {
        category: 'overhead',
        elevationM: 1.48,
        topElevationM: 2.05,
        hazardLevel: 'high',
      }),
    ],
    npcs: [
      { id: 'npc-tf-1', zoneId: 'test_facility', variant: 'xbot', label: 'Safety Observer', waypoints: [[90, 142], [150, 142]], speedMps: 0.85 },
    ],
    interactables: [
      { id: 'nfc-tf-entry', type: 'nfc_tag', label: 'Test Facility Control NFC', x: 84, y: 1.1, z: 152, message: 'Staircase & Glass Test Facility. Proceed with white cane.' },
    ],
  },
};

export const CAMPUS_ZONE_LIST: CampusZoneDef[] = Object.values(CAMPUS_ZONES);

export function findZoneAtPosition(x: number, z: number): CampusZoneDef {
  for (const zone of CAMPUS_ZONE_LIST) {
    if (
      x >= zone.bounds.minX &&
      x <= zone.bounds.maxX &&
      z >= zone.bounds.minZ &&
      z <= zone.bounds.maxZ
    ) {
      return zone;
    }
  }
  return CAMPUS_ZONES.campus_hub;
}
