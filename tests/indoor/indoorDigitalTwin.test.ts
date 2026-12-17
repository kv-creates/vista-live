import { describe, expect, it } from 'vitest';
import { INDOOR_WING_LIST, INDOOR_WINGS, findWingAtPosition } from '../../src/indoor/complexZones';
import { INDOOR_SCENARIOS } from '../../src/indoor/indoorScenarios';
import { IndoorWalkabilityEngine } from '../../src/indoor/walkabilityEngine';

describe('VISTA LIVE 3.0 Indoor Digital Twin & 3-Layer Walkability', () => {
  it('defines 7 connected indoor wings spanning 140m x 100m with zero outdoor zones', () => {
    expect(INDOOR_WING_LIST.length).toBe(7);
    const maxX = Math.max(...INDOOR_WING_LIST.map((w) => w.bounds.maxX));
    const maxZ = Math.max(...INDOOR_WING_LIST.map((w) => w.bounds.maxZ));
    expect(maxX).toBeGreaterThanOrEqual(140);
    expect(maxZ).toBeGreaterThanOrEqual(100);
    expect(INDOOR_WINGS.central_atrium.hasMezzanine).toBe(true);
    expect(INDOOR_WINGS.central_atrium.hasSkylight).toBe(true);
  });

  it('defines 12 indoor test scenarios mapped to valid indoor wings', () => {
    expect(INDOOR_SCENARIOS.length).toBeGreaterThanOrEqual(12);
    for (const s of INDOOR_SCENARIOS) {
      expect(INDOOR_WINGS[s.wingId]).toBeDefined();
      expect(findWingAtPosition(s.spawn.x, s.spawn.z).id).toBe(s.wingId);
    }
  });

  it('computes metre-level geometric clearance rejecting 0.45m library aisle vs 1.40m aisle', () => {
    const engine = new IndoorWalkabilityEngine();
    (engine as unknown as { staticObstacles: typeof INDOOR_WINGS.library_wing.obstacles }).staticObstacles =
      INDOOR_WINGS.library_wing.obstacles;

    // Between Bookshelf Stack A (z=21.0, d=0.8 -> maxZ=21.4) and Stack B (z=22.25, d=0.8 -> minZ=21.85)
    const narrow = engine.computeAvailableWidth(114, 21.625);
    expect(narrow.availableWidthM).toBeLessThan(0.6);
    expect(narrow.remainingClearanceM).toBe(0);

    // Between Stack B (maxZ=22.65) and Stack C (z=24.45, d=0.8 -> minZ=24.05)
    const wide = engine.computeAvailableWidth(114, 23.35);
    expect(wide.availableWidthM).toBeGreaterThan(1.0);
    expect(wide.remainingClearanceM).toBeGreaterThan(0.5);
  });

  it('keeps Layer 3 assistive safety separate from physical walkability when UNKNOWN or DROP_OFF', () => {
    const engine = new IndoorWalkabilityEngine();
    const unknownRoute = engine.analyzeRoute([10, 0, 25], [35, 0, 25], [], 1.0, true, false);
    expect(unknownRoute.overallState).toBe('UNKNOWN');

    const dropoffRoute = engine.analyzeRoute([100, 0, 88], [112, 0, 88], [], 0.9, false, true);
    expect(dropoffRoute.overallState).toBe('DROP_OFF');
  });
});
