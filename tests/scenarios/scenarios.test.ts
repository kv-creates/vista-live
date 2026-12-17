import { describe, expect, it } from 'vitest';
import { VistaSimulationEngine } from '../../src/simulator/engine/VistaSimulationEngine';
import { SCENARIO_LIST } from '../../src/simulator/world/scenarios';

describe('All 10 Scenarios Deterministic Execution', () => {
  it('runs all 10 scenarios cleanly and produces reproducible snapshots for identical seeds', () => {
    expect(SCENARIO_LIST.length).toBeGreaterThanOrEqual(10);

    for (const s of SCENARIO_LIST) {
      const e1 = new VistaSimulationEngine(s.id, { seed: 202705 });
      const e2 = new VistaSimulationEngine(s.id, { seed: 202705 });

      for (let f = 0; f < 25; f++) {
        e1.step();
        e2.step();
      }

      const snap1 = e1.getSnapshot();
      const snap2 = e2.getSnapshot();

      expect(snap1.user.x).toBe(snap2.user.x);
      expect(snap1.sensorReadings.front_ultrasonic.measuredDistance).toBe(
        snap2.sensorReadings.front_ultrasonic.measuredDistance
      );
      expect(snap1.activeTopAlert?.category).toBe(snap2.activeTopAlert?.category);
    }
  });
});
