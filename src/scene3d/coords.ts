import { degToRad } from '../simulator/utils/rng';

export type ViewMode3D = 'world' | 'perception' | 'top_down';

export interface LayerVisibility3D {
  cameraFov: boolean;
  ultrasonicCones: boolean;
  tofCoverage: boolean;
  objectTracking: boolean;
  predictedTrajectories: boolean;
  riskZones: boolean;
  occupancyMap: boolean;
}

export const DEFAULT_LAYERS_WORLD: LayerVisibility3D = {
  cameraFov: false,
  ultrasonicCones: false,
  tofCoverage: true,
  objectTracking: true,
  predictedTrajectories: true,
  riskZones: true,
  occupancyMap: false,
};

export const DEFAULT_LAYERS_PERCEPTION: LayerVisibility3D = {
  cameraFov: true,
  ultrasonicCones: true,
  tofCoverage: true,
  objectTracking: true,
  predictedTrajectories: true,
  riskZones: true,
  occupancyMap: true,
};

/** Map 2D simulation coordinates (x, y) in metres to Three.js (X, Y, Z). */
export function simToWorld(simX: number, simY: number, elevationM = 0): [number, number, number] {
  return [simX, elevationM, simY];
}

/**
 * In 2D sim, headingDeg=0 points along +X, headingDeg=90 points along +Y (+Z in 3D).
 * Around Three.js Y-axis, rotating +X toward +Z is a negative Y rotation.
 */
export function simHeadingToThreeRotY(headingDeg: number): number {
  return -degToRad(headingDeg);
}

export const PALETTE_3D = {
  cyan: '#79C8CE',
  teal: '#62B8AB',
  amber: '#E7B76A',
  red: '#E47771',
  green: '#8DBA9C',
  warmWhite: '#F1F1EC',
  muted: '#A7B0B2',
};
