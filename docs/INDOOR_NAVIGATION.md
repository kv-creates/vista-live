# Indoor Navigation Simulation (BLE + NFC)

## 1. Hybrid Approach: BLE Beacons + Passive NFC Tags
- **BLE Beacons** provide coarse, battery-powered *approach detection* along corridors and junctions. Signal strength (RSSI) is used solely to identify the nearest recognized waypoint within range—never falsely treated as precise metre-level distance.
- **Passive NFC Tags** placed at key doorways and junctions allow exact, zero-ambiguity waypoint confirmation on tap.

## 2. Sample University Building Waypoint Graph
`Main Entrance` → `Main Corridor` → `Junction A` → `Staircase A` → `Electronics Laboratory 204`
Additional connected nodes: `Washroom`, `Library`, `Elevator`, `Computer Laboratory 205`.

## 3. Hazard Metadata & Priority Arbitration
Selected landmarks carry static hazard metadata (e.g., `Glass door ahead` at Main Entrance/Library, `Staircase descending` at Staircase A). Navigation cues are Priority 6 and are automatically suppressed whenever a Priority 1–5 safety hazard is active.
