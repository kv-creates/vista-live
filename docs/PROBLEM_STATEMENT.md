# Problem Statement — OVERCLOCK 2027 Domain 5 (PS-02)

## 1. Exact PS-02 Context
Design an affordable, reliable, offline-first assistive mobility system that helps visually impaired individuals navigate dynamic indoor and semi-structured environments safely.

## 2. Why Conventional White Canes & Basic Distance Alerts Leave a Gap
A conventional white cane is an irreplaceable primary tactile tool for ground-level surface texture and immediate curb/step detection, but it has inherent physical limits:
- **No head-level or overhead coverage**: Open cupboard doors, low signage, and overhanging branches above waist height go undetected until impact.
- **No trajectory prediction**: A cane cannot estimate the closing speed or Closest Point of Approach (CPA) of an approaching or crossing pedestrian.
- **Single-point ground sampling**: Sudden floor openings or descending staircases outside the current sweep arc require continuous forward awareness.
- **No indoor landmark identity**: Unfamiliar university corridors, labs, and junctions offer no non-visual semantic confirmation.

Basic ultrasonic obstacle beepers also fall short: they treat every missing echo as "safe", spam the user with unprioritized beeps, cannot distinguish a stationary wall from an approaching cart, and fail silently when a sensor is occluded or disconnected.

## 3. Target Users
- **Visually impaired students** navigating multi-building university campuses, laboratories, and crowded corridors.
- **Visually impaired working professionals** commuting through office hallways, elevators, and glass-partitioned lobbies.
- **Elderly individuals with vision-related mobility difficulties** requiring clear, low-cognitive-load haptic/audio warnings.

## 4. Engineering Objectives
1. Complement (never replace) the white cane with an offline-first perception-to-prediction pipeline.
2. Detect head-level, chest-level, dynamic lateral, and floor-level hazards simultaneously.
3. Explicitly model uncertainty (`UNKNOWN` state) instead of assuming missing echoes mean `CLEAR`.
4. Prioritize critical safety alerts (drop-offs, imminent collisions) over routine navigation cues.
5. Maintain an affordable future hardware pathway (~INR 12,980 standalone / ~INR 5,780 smartphone-offload).
