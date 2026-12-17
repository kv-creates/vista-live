import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_CONFIG } from '../../src/simulator/config';
import { predictCollisions } from '../../src/simulator/prediction/collision';
import { TrackedObject, UserState } from '../../src/types/simulation';

const user: UserState = {
  x: 2.0,
  y: 5.0,
  headingDeg: 0,
  speedMps: 1.0,
  corridorHalfWidthM: 0.45,
  projectedHorizonSec: 3.5,
  trail: [],
};

describe('2D Collision & CPA Prediction', () => {
  it('computes finite TTC for directly approaching object', () => {
    const trk: TrackedObject = {
      id: 'ped-1',
      objectClass: 'pedestrian_approaching',
      category: 'dynamic',
      x: 6.0,
      y: 5.0,
      vx: -1.0,
      vy: 0,
      ax: 0,
      ay: 0,
      width: 0.5,
      height: 0.5,
      elevationM: 0,
      topElevationM: 1.7,
      confidence: 0.9,
      lastObservedAt: 1.0,
      trackAgeSec: 1.0,
      missedFrames: 0,
      visibilityStatus: 'confirmed',
      sources: ['camera'],
    };

    const preds = predictCollisions(user, [trk], DEFAULT_SIM_CONFIG);
    expect(preds[0].closingSpeedMps).toBeCloseTo(2.0, 1);
    expect(preds[0].pathOverlap).toBe(true);
    expect(preds[0].ttcSec).not.toBeNull();
    expect(preds[0].ttcSec!).toBeLessThan(2.5);
  });

  it('returns null TTC when object is moving away faster than user', () => {
    const trk: TrackedObject = {
      id: 'ped-away',
      objectClass: 'pedestrian_away',
      category: 'dynamic',
      x: 5.0,
      y: 5.0,
      vx: 1.8,
      vy: 0,
      ax: 0,
      ay: 0,
      width: 0.5,
      height: 0.5,
      elevationM: 0,
      topElevationM: 1.7,
      confidence: 0.9,
      lastObservedAt: 1.0,
      trackAgeSec: 1.0,
      missedFrames: 0,
      visibilityStatus: 'confirmed',
      sources: ['camera'],
    };

    const preds = predictCollisions(user, [trk], DEFAULT_SIM_CONFIG);
    expect(preds[0].closingSpeedMps).toBeLessThan(0);
    expect(preds[0].ttcSec).toBeNull();
  });
});
