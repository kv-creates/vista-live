# Safety & Failure Modes

## 1. Core Safety Invariants
1. **Complement, Never Replace**: VISTA LIVE must always be used alongside a conventional white cane and established orientation-and-mobility (O&M) training.
2. **UNKNOWN != CLEAR**: Unobserved, stale, occluded, or disconnected-sensor zones are classified `UNKNOWN`, never `CLEAR`.
3. **No Unsafe Routing**: The walkable-space estimator never recommends movement into a `DROP_OFF` or `UNKNOWN` corridor and uses conservative phrasing (*"Right-side passage has greater measured clearance"* rather than *"Right side is safe"*).
4. **Strict Priority Preemption**: Priority 1–5 safety warnings always preempt Priority 6 indoor navigation cues.

## 2. Failure Modes & System Responses
- **Ultrasonic / ToF Disconnection**: Sensor health switches to `DISCONNECTED`; zone becomes `UNKNOWN`; `FAULT_REPEATED` haptic pattern and spoken fault notice trigger.
- **Camera Occlusion**: Vision observations drop to 0; ultrasonic + ToF channels maintain obstacle and drop-off coverage.
- **Conflicting Modalities**: E.g., transparent glass (low camera confidence, high ultrasonic return) preserves disagreement and marks the zone `BLOCKED` / `POSSIBLE_HAZARD`.
- **Low Battery (Future Hardware)**: Proposed BMS triggers low-voltage warning and gracefully sheds camera compute first, preserving low-power ESP32-S3 ultrasonic/ToF safety polling.
