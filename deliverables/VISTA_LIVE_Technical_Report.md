# VISTA LIVE — Technical Report
**OVERCLOCK 2027 | Domain 5: Healthcare & Assistive Technology | PS-02**

> *"Don't just detect obstacles. Understand the environment. Predict the danger. Guide the user."*

## 1. Executive Summary & Project Scope
**VISTA LIVE** (*Vision Intelligence, Spatial Tracking and Assistance*) is an offline-first, uncertainty-aware predictive mobility simulation designed to complement a conventional white cane for visually impaired students, working professionals, and elderly users.

**Round 1 Scope Statement**: This submission is a mathematically modelled software simulation. No physical hardware has been manufactured, the camera layer is a synthetic edge-AI detector abstraction (not real YOLO inference), and real-world trials with visually impaired participants remain unvalidated.

## 2. Five Central Intellectual Contributions
1. **Temporal Scene Intelligence**: Alpha-beta (Kalman-style) constant-velocity tracking preserves object IDs, positions, velocities, and confidence across frames.
2. **Predictive Collision Intelligence**: 2D Closest Point of Approach (CPA) and Time-to-Collision (TTC) evaluate crossing, approaching, and stationary hazards against the user's projected walking corridor.
3. **Cross-Modal Hazard Verification**: Confidence-weighted fusion of synthetic camera, 4x ultrasonic (front, left, right, upper), downward ToF, and 6-axis IMU. Disagreements (e.g., transparent glass) are preserved rather than averaged away.
4. **Predictive Walkable-Space Assessment**: Evaluates Left, Center, and Right corridors with explicit `CLEAR` / `BLOCKED` / `UNKNOWN` states and conservative guidance.
5. **Safety-Prioritized Communication**: 7-tier risk arbitration ensures drop-offs (P1) and imminent collisions (P2/P3) always preempt indoor navigation cues (P6).

## 3. Measured Simulation Benchmark Results (Seed: 202705)
| System | Precision | Recall | FPR | FNR | Drop-Off | Fault Detect | Avg Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline A (Front Distance Only) | 100% | 21.6% | 0% | 78.4% | 0% | 0% | 0.4 ms |
| Baseline B (Multi-Sensor Threshold) | 100% | 42.8% | 0% | 57.2% | 0% | 0% | 0.7 ms |
| **VISTA LIVE (Proposed)** | **97.8%** | **87.1%** | **31.4%** | **12.9%** | **100%** | **100%** | **0.06 ms** |

## 4. Proposed Future Hardware & Cost Model (Indicative INR)
- **Standalone Essential BOM Estimate**: **INR 12,880** (Raspberry Pi 5 + ESP32-S3 + 4x Ultrasonic + VL53L1X ToF + IMU + 120° Camera + Dual Haptics + BLE/NFC + 10,000 mAh Pack).
- **Smartphone-Offload Pathway**: **~INR 5,680** by offloading vision/fusion to the user's existing Android smartphone.
- **Battery Runtime Model**: 28.3 Wh usable energy / 6.5 W avg load = **4.35 hours** (standalone); **20.22 hours** (sensor pod only).

## 5. Limitations & Future Pathway
- Physical prototype fabrication, environmental weatherproofing, and formal Orientation & Mobility (O&M) user studies with visually impaired participants are planned for subsequent rounds.
