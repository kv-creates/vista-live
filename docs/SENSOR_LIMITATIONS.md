# Sensor Limitations & Mitigation Strategies

| Challenge | Physical Cause | Modeled Behavior in VISTA LIVE | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Soft Curtains / Fabric** | Acoustic absorption (reflectivity `0.32`) | Ultrasonic frequently returns `NO ECHO` / `DEGRADED` | Mark zone `UNKNOWN` or `POSSIBLE_HAZARD`; fuse camera if lit |
| **Angled Walls (>35°)** | Specular reflection away from transducer | Sharp drop in return probability above 25° incidence | Cross-check with camera & adjacent angled ultrasonic cones |
| **Transparent Glass** | Optical transmission (`0.18` visibility) | Camera outputs `transparent_uncertain` (`0.10–0.32` conf) | Perpendicular ultrasonic (`0.92` reflectivity) + BLE landmark hazard note |
| **Sunlight / Poor Lighting** | Optical ToF saturation & low camera contrast | ToF noise increases (`0.06m`), 8% invalid samples, camera `0.58x` | Ultrasonic array remains unaffected; IMU + ToF multi-frame filter |
| **Camera Occlusion** | Hand, scarf, or bag covering lens | 0 camera detections | Graceful fallback to 4x ultrasonic + ToF + `Camera Occluded` notice |
| **Sensor Disconnection** | Loose wire or hardware fault | `sensorHealth = DISCONNECTED`, `validity = false` | Affected zone immediately becomes `UNKNOWN` + `FAULT_REPEATED` haptic |
| **Gait Pitch/Roll** | Body tilt alters downward ToF slant distance | IMU pitch/roll modulates raw ToF reading | Real-time $\cos(\theta)$ compensation + 3-frame confirmation window |
