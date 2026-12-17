import { describe, expect, it } from 'vitest';
import { VistaSimulationEngine } from '../../src/simulator/engine/VistaSimulationEngine';

describe('Object Tracker Continuity', () => {
  it('maintains persistent tracking ID and estimates negative vx for approaching pedestrian', () => {
    const engine = new VistaSimulationEngine('moving_pedestrian', { seed: 202705 });
    for (let i = 0; i < 20; i++) {
      engine.step();
    }
    const snap = engine.getSnapshot();
    const pedTrack = snap.trackedObjects.find((t) => t.id === 'ped-approaching');
    expect(pedTrack).toBeDefined();
    expect(pedTrack!.visibilityStatus).toBe('confirmed');
    expect(pedTrack!.vx).toBeLessThan(-0.3);
  });

  it('retains track temporarily during brief camera occlusion', () => {
    const engine = new VistaSimulationEngine('static_corridor', { seed: 202705 });
    for (let i = 0; i < 5; i++) engine.step();
    const before = engine.getSnapshot().trackedObjects.find((t) => t.id === 'chair-center');
    expect(before).toBeDefined();

    engine.setCameraOccluded(true);
    engine.step();
    const during = engine.getSnapshot().trackedObjects.find((t) => t.id === 'chair-center');
    expect(during).toBeDefined();
  });
});
