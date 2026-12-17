import { describe, expect, it } from 'vitest';
import { GAME_MISSIONS } from '../../src/game/missions/missions';
import { CAMPUS_ZONE_LIST, CAMPUS_ZONES, findZoneAtPosition } from '../../src/game/world/campusZones';
import { CampusNavigationSystem } from '../../src/navigation/navmesh/campusNav';

describe('VISTA LIVE 2.0 Campus World, Missions & Geometric Clearance', () => {
  it('defines 8 distinct campus zones spanning ~260m x 190m', () => {
    expect(CAMPUS_ZONE_LIST.length).toBe(8);
    const maxX = Math.max(...CAMPUS_ZONE_LIST.map((z) => z.bounds.maxX));
    const maxZ = Math.max(...CAMPUS_ZONE_LIST.map((z) => z.bounds.maxZ));
    expect(maxX).toBeGreaterThanOrEqual(250);
    expect(maxZ).toBeGreaterThanOrEqual(180);
  });

  it('defines at least 12 playable scenario missions across zones', () => {
    expect(GAME_MISSIONS.length).toBeGreaterThanOrEqual(14);
    for (const m of GAME_MISSIONS) {
      expect(CAMPUS_ZONES[m.zoneId]).toBeDefined();
      expect(findZoneAtPosition(m.spawn.x, m.spawn.z).id).toBe(m.zoneId);
    }
  });

  it('rejects narrow 0.45m library aisle vs 1.4m accessible aisle via geometric clearance', () => {
    const nav = new CampusNavigationSystem();
    // Inject library obstacles manually for pure clearance unit test
    (nav as unknown as { allObstacles: typeof CAMPUS_ZONES.university_library.obstacles }).allObstacles =
      CAMPUS_ZONES.university_library.obstacles;

    // Between Bookshelf A (z=26.0, d=0.8 -> maxZ=26.4) and Bookshelf B (z=27.25, d=0.8 -> minZ=26.85)
    // Gap is 0.45m (< 0.60m required)
    const narrowClearance = nav.measurePassageClearance(160, 26.625);
    expect(narrowClearance).toBeLessThan(0.6);

    // Between Bookshelf B (maxZ=27.65) and Bookshelf C (z=29.45, d=0.8 -> minZ=29.05)
    // Gap is 1.40m (> 0.60m required)
    const wideClearance = nav.measurePassageClearance(160, 28.35);
    expect(wideClearance).toBeGreaterThan(1.0);
  });

  it('marks route containing unknown sensor zones as UNKNOWN rather than OBSERVED_CLEAR', () => {
    const nav = new CampusNavigationSystem();
    const res = nav.computeRoute([10, 0, 30], [50, 0, 30], [], 1.0, true, false);
    expect(res.safetyState).toBe('UNKNOWN');
  });
});
