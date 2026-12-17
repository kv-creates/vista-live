# Competitor & Existing Solutions Analysis

| Solution Category | Examples | Capabilities | Documented Limitations | What VISTA LIVE Adds |
| :--- | :--- | :--- | :--- | :--- |
| **Conventional White Cane** | Standard folding/rigid cane | Reliable ground texture, curb & step tactile feedback; zero battery | No head-level coverage; no trajectory prediction; 1–1.2m reach | Complements cane with 4m look-ahead, head-level & CPA prediction |
| **Ultrasonic Smart Canes** | WeWALK, SmartCane (IIT-D) | Vibrates on chest/upper obstacle proximity | No semantic class tracking; no 2D CPA/TTC; missing echo often treated as clear | Temporal Kalman tracking, 2D CPA/TTC, explicit `UNKNOWN` state |
| **Cloud / Smartphone AI Apps** | Seeing AI, Be My Eyes, Envision | Rich scene description & OCR via cloud or phone camera | Requires holding phone or internet; high latency; no dedicated ToF drop-off | Offline-first 10 Hz safety loop + dedicated downward ToF + haptics |
| **Standalone Wearable Vision** | OrCam MyEye | Text/face recognition via glasses-mounted camera | High cost (>USD 3,500); optical failure on glass/darkness; no floor ToF | Affordable INR 5.8k–13k BOM + cross-modal ultrasonic/ToF verification |
| **Indoor Wayfinding Beacons** | NavCog (CMU) | Turn-by-turn indoor BLE wayfinding | Requires dense beacon deployment; does not detect dynamic obstacles | Combines coarse BLE + exact NFC with real-time dynamic hazard avoidance |
