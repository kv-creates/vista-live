import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_CONFIG } from '../../src/simulator/config';
import { simulateSensorSuite } from '../../src/simulator/sensors/sensorSuite';
import { SeededRNG } from '../../src/simulator/utils/rng';
import { UserState, WorldObstacle } from '../../src/types/simulation';

const baseUser: UserState = {
  x: 2.0,
  y: 5.0,
  headingDeg: 0,
  speedMps: 1.0,
  corridorHalfWidthM: 0.45,
  projectedHorizonSec: 3.5,
  trail: [],
};

describe('Sensor Suite Model', () => {
  it('detects a wooden chair ahead with front ultrasonic within expected distance', () => {
    const chair: WorldObstacle = {
      id: 'chair-1',
      objectClass: 'chair',
      category: 'static',
      label: 'Chair',
      x: 4.5,
      y: 5.0,
      width: 0.6,
      height: 0.6,
      elevationM: 0,
      topElevationM: 0.95,
      hazardLevel: 'high',
      vx: 0,
      vy: 0,
      material: 'wood',
      detectionDifficulty: 'low',
    };

    const { readings } = simulateSensorSuite(
      0.5,
      baseUser,
      [chair],
      DEFAULT_SIM_CONFIG,
      { failedSensors: [], cameraOccluded: false, poorLighting: false, disabledBeacons: [] },
      new SeededRNG(101)
    );

    expect(readings.front_ultrasonic.validity).toBe(true);
    expect(readings.front_ultrasonic.measuredDistance).not.toBeNull();
    expect(readings.front_ultrasonic.measuredDistance!).toBeCloseTo(2.2, 0);
  });

  it('marks disconnected sensor as DISCONNECTED and invalid', () => {
    const { readings } = simulateSensorSuite(
      0.5,
      baseUser,
      [],
      DEFAULT_SIM_CONFIG,
      {
        failedSensors: ['upper_ultrasonic'],
        cameraOccluded: false,
        poorLighting: false,
        disabledBeacons: [],
      },
      new SeededRNG(101)
    );

    expect(readings.upper_ultrasonic.sensorHealth).toBe('DISCONNECTED');
    expect(readings.upper_ultrasonic.validity).toBe(false);
    expect(readings.upper_ultrasonic.measuredDistance).toBeNull();
  });

  it('detects floor discontinuity with downward ToF over a staircase', () => {
    const stairs: WorldObstacle = {
      id: 'stairs-1',
      objectClass: 'downward_staircase',
      category: 'ground_hazard',
      label: 'Stairs',
      x: 3.0,
      y: 5.0,
      width: 1.5,
      height: 2.0,
      elevationM: -1.2,
      topElevationM: 0,
      hazardLevel: 'critical',
      vx: 0,
      vy: 0,
      material: 'concrete',
      detectionDifficulty: 'medium',
    };

    const { readings } = simulateSensorSuite(
      0.2,
      baseUser,
      [stairs],
      DEFAULT_SIM_CONFIG,
      { failedSensors: [], cameraOccluded: false, poorLighting: false, disabledBeacons: [] },
      new SeededRNG(42)
    );

    expect(readings.downward_tof.validity).toBe(true);
    expect(readings.downward_tof.measuredDistance!).toBeGreaterThan(1.8);
  });
});
