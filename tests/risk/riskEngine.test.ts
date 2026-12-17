import { describe, expect, it } from 'vitest';
import { VistaSimulationEngine } from '../../src/simulator/engine/VistaSimulationEngine';

describe('Risk Priority Engine & Safety Invariants', () => {
  it('prioritizes Priority 1 drop-off over lower priority cues after multi-frame confirmation', () => {
    const engine = new VistaSimulationEngine('staircase_dropoff', { seed: 202705 });
    for (let i = 0; i < 30; i++) {
      engine.step();
    }
    const snap = engine.getSnapshot();
    expect(snap.activeTopAlert?.priority).toBe(1);
    expect(snap.activeTopAlert?.category).toBe('DROP_OFF');
    expect(snap.haptic.pattern).toBe('THREE_LONG_PULSES');
  });

  it('marks overhead zone UNKNOWN when upper_ultrasonic is disconnected', () => {
    const engine = new VistaSimulationEngine('sensor_failure', { seed: 202705 });
    engine.step();
    const snap = engine.getSnapshot();
    expect(snap.zoneStates.overhead).toBe('UNKNOWN');
    expect(snap.alerts.some((a) => a.category === 'SENSOR_FAULT')).toBe(true);
  });
});
