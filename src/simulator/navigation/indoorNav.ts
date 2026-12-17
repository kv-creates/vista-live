import {
  BleBeacon,
  FaultInjectionState,
  NavWaypoint,
  NavigationState,
  NfcTag,
  UserState,
} from '../../types/simulation';

export const UNIVERSITY_WAYPOINTS: NavWaypoint[] = [
  {
    id: 'main_entrance',
    label: 'Main Entrance',
    x: 1.5,
    y: 5.0,
    floor: 'Ground Floor',
    neighbors: ['main_corridor'],
    hazardMetadata: 'Glass door ahead',
  },
  {
    id: 'main_corridor',
    label: 'Main Corridor',
    x: 4.5,
    y: 5.0,
    floor: 'Ground Floor',
    neighbors: ['main_entrance', 'junction_a', 'washroom'],
  },
  {
    id: 'washroom',
    label: 'Washroom',
    x: 4.5,
    y: 8.0,
    floor: 'Ground Floor',
    neighbors: ['main_corridor'],
    hazardMetadata: 'Narrow corridor',
  },
  {
    id: 'junction_a',
    label: 'Junction A',
    x: 8.0,
    y: 5.0,
    floor: 'Ground Floor',
    neighbors: ['main_corridor', 'staircase_a', 'elevator', 'library'],
  },
  {
    id: 'library',
    label: 'Library',
    x: 8.0,
    y: 2.0,
    floor: 'Ground Floor',
    neighbors: ['junction_a'],
    hazardMetadata: 'Glass door ahead',
  },
  {
    id: 'staircase_a',
    label: 'Staircase A',
    x: 10.5,
    y: 3.0,
    floor: 'Ground -> 2nd Floor',
    neighbors: ['junction_a', 'electronics_lab_204'],
    hazardMetadata: 'Staircase descending',
  },
  {
    id: 'elevator',
    label: 'Elevator',
    x: 10.5,
    y: 7.2,
    floor: 'Ground -> 2nd Floor',
    neighbors: ['junction_a', 'computer_lab_205'],
  },
  {
    id: 'electronics_lab_204',
    label: 'Electronics Laboratory 204',
    x: 13.8,
    y: 3.2,
    floor: '2nd Floor',
    neighbors: ['staircase_a', 'computer_lab_205'],
    hazardMetadata: 'Restricted passage during lab hours',
  },
  {
    id: 'computer_lab_205',
    label: 'Computer Laboratory 205',
    x: 13.8,
    y: 7.0,
    floor: '2nd Floor',
    neighbors: ['elevator', 'electronics_lab_204'],
  },
];

export const INITIAL_BLE_BEACONS: BleBeacon[] = [
  { id: 'ble-entrance', waypointId: 'main_entrance', label: 'BLE-01 Main Entrance', x: 1.5, y: 5.0, rangeM: 3.2, signalConfidence: 0.92, enabled: true, hazardNote: 'Glass door ahead' },
  { id: 'ble-corridor', waypointId: 'main_corridor', label: 'BLE-02 Main Corridor', x: 4.5, y: 5.0, rangeM: 3.5, signalConfidence: 0.88, enabled: true },
  { id: 'ble-junction-a', waypointId: 'junction_a', label: 'BLE-03 Junction A', x: 8.0, y: 5.0, rangeM: 3.8, signalConfidence: 0.86, enabled: true },
  { id: 'ble-staircase-a', waypointId: 'staircase_a', label: 'BLE-04 Staircase A', x: 10.5, y: 3.0, rangeM: 3.0, signalConfidence: 0.9, enabled: true, hazardNote: 'Staircase descending' },
  { id: 'ble-elec-204', waypointId: 'electronics_lab_204', label: 'BLE-05 Elec Lab 204', x: 13.8, y: 3.2, rangeM: 3.2, signalConfidence: 0.91, enabled: true },
];

export const INITIAL_NFC_TAGS: NfcTag[] = [
  { id: 'nfc-entrance', waypointId: 'main_entrance', label: 'NFC Main Entrance', x: 1.5, y: 5.0, floor: 'Ground Floor', confirmedText: 'Main Entrance confirmed.' },
  { id: 'nfc-junction-a', waypointId: 'junction_a', label: 'NFC Junction A', x: 8.0, y: 5.0, floor: 'Ground Floor', confirmedText: 'Junction A confirmed. Turn left for Staircase A.' },
  { id: 'nfc-elec-204', waypointId: 'electronics_lab_204', label: 'NFC Lab 204', x: 13.8, y: 3.2, floor: '2nd Floor', confirmedText: 'Laboratory 204 confirmed.' },
  { id: 'nfc-comp-205', waypointId: 'computer_lab_205', label: 'NFC Lab 205', x: 13.8, y: 7.0, floor: '2nd Floor', confirmedText: 'Computer Laboratory 205 confirmed.' },
];

export function findShortestPath(startId: string, goalId: string): string[] {
  if (startId === goalId) return [startId];
  const queue: string[][] = [[startId]];
  const visited = new Set<string>([startId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const node = UNIVERSITY_WAYPOINTS.find((w) => w.id === current);
    if (!node) continue;

    for (const nextId of node.neighbors) {
      if (nextId === goalId) return [...path, nextId];
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }
  return [startId];
}

export class IndoorNavigationService {
  private targetWaypointId = 'electronics_lab_204';
  private lastNfcConfirmedId: string | null = null;
  private lastNfcTimestamp: number | null = null;

  reset(targetId = 'electronics_lab_204'): void {
    this.targetWaypointId = targetId;
    this.lastNfcConfirmedId = null;
    this.lastNfcTimestamp = null;
  }

  setTarget(targetId: string): void {
    this.targetWaypointId = targetId;
  }

  triggerNfcScan(tagId: string, simTimeSec: number): NfcTag | null {
    const tag = INITIAL_NFC_TAGS.find((t) => t.id === tagId);
    if (!tag) return null;
    this.lastNfcConfirmedId = tag.waypointId;
    this.lastNfcTimestamp = simTimeSec;
    return tag;
  }

  update(
    user: UserState,
    faults: FaultInjectionState
  ): NavigationState {
    const beacons = INITIAL_BLE_BEACONS.map((b) => ({
      ...b,
      enabled: !faults.disabledBeacons.includes(b.id),
    }));

    // Find nearest enabled BLE beacon within range (without claiming RSSI = exact metres)
    let nearestBeacon: BleBeacon | null = null;
    let bestScore = Infinity;

    for (const b of beacons) {
      if (!b.enabled) continue;
      const d = Math.hypot(b.x - user.x, b.y - user.y);
      if (d <= b.rangeM && d < bestScore) {
        bestScore = d;
        nearestBeacon = b;
      }
    }

    const currentWaypointId =
      this.lastNfcConfirmedId ??
      nearestBeacon?.waypointId ??
      'main_corridor';

    const activeRoute = findShortestPath(currentWaypointId, this.targetWaypointId);
    const nextNodeId = activeRoute.length > 1 ? activeRoute[1] : activeRoute[0];
    const nextNode = UNIVERSITY_WAYPOINTS.find((w) => w.id === nextNodeId);
    const targetNode = UNIVERSITY_WAYPOINTS.find((w) => w.id === this.targetWaypointId);

    let nextCue = '';
    if (this.lastNfcConfirmedId === this.targetWaypointId && targetNode) {
      nextCue = `${targetNode.label} confirmed via NFC.`;
    } else if (!nearestBeacon && faults.disabledBeacons.length > 0) {
      nextCue = `BLE beacon unavailable. Proceeding toward ${targetNode?.label ?? 'destination'}.`;
    } else if (nextNode) {
      const hazardSuffix = nextNode.hazardMetadata ? ` Note: ${nextNode.hazardMetadata}.` : '';
      nextCue = `Approaching ${nextNode.label}.${hazardSuffix}`;
    }

    return {
      currentWaypointId,
      targetWaypointId: this.targetWaypointId,
      activeRoute,
      nearestBeaconId: nearestBeacon?.id ?? null,
      beaconConfidence: nearestBeacon ? nearestBeacon.signalConfidence : 0.0,
      lastNfcConfirmedId: this.lastNfcConfirmedId,
      lastNfcTimestamp: this.lastNfcTimestamp,
      nextCue,
      availableBeacons: beacons,
      nfcTags: INITIAL_NFC_TAGS,
    };
  }
}
