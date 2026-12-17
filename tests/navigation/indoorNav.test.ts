import { describe, expect, it } from 'vitest';
import { findShortestPath } from '../../src/simulator/navigation/indoorNav';
import { VistaSimulationEngine } from '../../src/simulator/engine/VistaSimulationEngine';

describe('Indoor Navigation (BLE + NFC)', () => {
  it('computes shortest path from Main Entrance to Electronics Lab 204', () => {
    const path = findShortestPath('main_entrance', 'electronics_lab_204');
    expect(path).toEqual([
      'main_entrance',
      'main_corridor',
      'junction_a',
      'staircase_a',
      'electronics_lab_204',
    ]);
  });

  it('confirms exact waypoint when NFC tag is scanned', () => {
    const engine = new VistaSimulationEngine('static_corridor');
    engine.triggerNfcScan('nfc-elec-204');
    const snap = engine.getSnapshot();
    expect(snap.navigation.lastNfcConfirmedId).toBe('electronics_lab_204');
    expect(snap.navigation.nextCue).toContain('confirmed');
  });
});
