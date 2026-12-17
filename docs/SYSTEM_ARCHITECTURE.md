# System Architecture

## 1. 10-Stage Real-Time Pipeline
`ENVIRONMENT CAPTURE -> OBJECT RECOGNITION -> OBJECT TRACKING -> DISTANCE ESTIMATION -> LOCAL ENVIRONMENT MODEL -> TRAJECTORY PREDICTION -> RISK ASSESSMENT -> WALKABLE-SPACE ESTIMATION -> HAPTIC/AUDIO GUIDANCE -> CONTINUOUS UPDATE`

The simulation engine (`src/simulator/engine/VistaSimulationEngine.ts`) executes this entire pipeline deterministically at **10 Hz** (`dt = 0.1 s`).

## 2. Five-Direction Sensing + Camera + IMU
| Channel | Orientation | Elevation Band | Range / FoV | Primary Role |
| :--- | :--- | :--- | :--- | :--- |
| Front Ultrasonic | 0° | 0.35m – 1.45m | 4.0m / 30° | Chest-level corridor & glass detection |
| Left Ultrasonic | -35° | 0.35m – 1.45m | 3.2m / 30° | Left-front obstacle & clearance |
| Right Ultrasonic | +35° | 0.35m – 1.45m | 3.2m / 30° | Right-front obstacle & clearance |
| Upper Ultrasonic | 0° (+25° up) | 1.45m – 2.10m | 3.0m / 35° | Head-level & overhead hazards |
| Downward ToF | 0° (-45° down) | Floor | 2.2m / 25° | Staircase & drop-off discontinuity |
| Wide-Angle Camera | 0° | Full | 6.5m / 78° | Semantic class & bounding-box tracking |
| 6-Axis IMU | Body-mounted | — | Continuous | Pitch/roll ToF compensation & gait phase |

## 3. Proposed Future Hardware Split
- **ESP32-S3 MCU**: Sequential ultrasonic triggering (prevents cross-talk), VL53L1X ToF polling, MPU-6050 IMU reading, dual-motor MOSFET PWM, BLE/NFC handling.
- **Edge AI Compute (Raspberry Pi 5 + NPU or Smartphone Offload)**: Runs lightweight vision detector, Kalman tracker, occupancy mapper, CPA/TTC predictor, and 7-tier risk engine.

## 4. Non-Visual Feedback & Indoor Navigation
- **Haptics**: Independent Left & Right motors (0–100% intensity, configurable pulse duration & frequency).
- **Audio**: Concise spoken alerts queued by priority (Web Speech API optional in browser).
- **Navigation**: BLE beacons for coarse approach recognition + passive NFC tags for exact landmark confirmation.
