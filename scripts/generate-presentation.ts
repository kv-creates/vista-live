import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';
import puppeteer from 'puppeteer-core';
import { BATTERY_MODEL, VISTA_HARDWARE_BOM } from '../src/data/hardwareModel';
import { runDeterministicBenchmarks } from '../src/simulator/benchmarks/evaluator';

const outDir = path.resolve('deliverables');
const shotsDir = path.resolve('assets/screenshots');
fs.mkdirSync(outDir, { recursive: true });

const browserPath = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const results = runDeterministicBenchmarks(202705, 60);
const [baseA, baseB, vista] = results.systems;
const totalEssentialInr = VISTA_HARDWARE_BOM.filter((b) => b.status === 'Essential').reduce(
  (sum, b) => sum + b.totalCostInr,
  0
);

const C = {
  bg: '060B16',
  card: '0F172A',
  border: '1E3A5F',
  cyan: '22D3EE',
  teal: '2DD4BF',
  amber: 'F59E0B',
  red: 'EF4444',
  green: '10B981',
  text: 'F1F5F9',
  muted: '94A3B8',
};

function addSlideHeader(slide: PptxGenJS.Slide, num: number, title: string, subtitle: string) {
  slide.background = { color: C.bg };
  slide.addShape('rect', { x: 0.4, y: 0.25, w: 0.08, h: 0.55, fill: { color: C.cyan } });
  slide.addText(title, {
    x: 0.58,
    y: 0.22,
    w: 11.2,
    h: 0.36,
    fontSize: 22,
    bold: true,
    color: C.text,
    fontFace: 'Segoe UI',
  });
  slide.addText(subtitle, {
    x: 0.58,
    y: 0.56,
    w: 11.5,
    h: 0.24,
    fontSize: 11,
    color: C.muted,
    fontFace: 'Segoe UI',
  });
  slide.addText(`VISTA LIVE | OVERCLOCK 2027 Domain 5 PS-02 | Slide ${num}`, {
    x: 0.58,
    y: 7.12,
    w: 12.1,
    h: 0.22,
    fontSize: 9,
    color: C.muted,
    align: 'right',
    fontFace: 'Consolas',
  });
}

function addCard(
  slide: PptxGenJS.Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  body: string,
  accent = C.cyan
) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    fill: { color: C.card },
    line: { color: accent, width: 1.2 },
    rectRadius: 0.08,
  });
  slide.addText(title, {
    x: x + 0.16,
    y: y + 0.12,
    w: w - 0.32,
    h: 0.28,
    fontSize: 13,
    bold: true,
    color: accent,
    fontFace: 'Segoe UI',
  });
  slide.addText(body, {
    x: x + 0.16,
    y: y + 0.42,
    w: w - 0.32,
    h: h - 0.52,
    fontSize: 11,
    color: C.text,
    valign: 'top',
    fontFace: 'Segoe UI',
  });
}

async function main() {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.title = 'VISTA LIVE — OVERCLOCK 2027 Round 1';

  // SLIDE 1 — TITLE
  {
    const s = pptx.addSlide();
    s.background = { color: C.bg };
    s.addShape('rect', { x: 0.8, y: 1.3, w: 0.12, h: 3.4, fill: { color: C.cyan } });
    s.addText('OVERCLOCK 2027 · DOMAIN 5: HEALTHCARE & ASSISTIVE TECHNOLOGY · PS-02', {
      x: 1.1,
      y: 1.35,
      w: 11.2,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: C.cyan,
      fontFace: 'Consolas',
    });
    s.addText('VISTA LIVE', {
      x: 1.1,
      y: 1.75,
      w: 11.2,
      h: 0.9,
      fontSize: 48,
      bold: true,
      color: C.text,
      fontFace: 'Segoe UI',
    });
    s.addText('Vision Intelligence, Spatial Tracking and Assistance', {
      x: 1.1,
      y: 2.65,
      w: 11.2,
      h: 0.45,
      fontSize: 20,
      color: C.teal,
      fontFace: 'Segoe UI',
    });
    s.addText(
      'A real-time, offline-first predictive mobility simulation complementing the conventional white cane.\n"Don\'t just detect obstacles. Understand the environment. Predict the danger. Guide the user."',
      {
        x: 1.1,
        y: 3.25,
        w: 10.8,
        h: 0.95,
        fontSize: 14,
        color: C.muted,
        fontFace: 'Segoe UI',
      }
    );
    addCard(
      s,
      1.1,
      5.0,
      11.1,
      1.25,
      'ROUND 1 IDEATION & SIMULATION SCOPE',
      'All hardware sensors, camera perception, and BLE/NFC events in this submission are mathematically modelled in a deterministic 10 Hz TypeScript simulation engine. Physical prototype fabrication and user trials with visually impaired participants are planned for subsequent rounds.',
      C.amber
    );
  }

  // SLIDE 2 — THE PROBLEM
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 2, 'The Problem: Why White Canes & Basic Beepers Leave a Gap', 'WHO estimates 2.2B people globally have vision impairment (WHO Fact Sheet, Aug 2023)');
    addCard(s, 0.58, 1.15, 5.9, 2.6, 'White Cane Physical Limits', '• Primary ground-level tactile tool—must NEVER be replaced.\n• Zero head-level or overhead detection (open cupboards, signage).\n• ~1.1m reach; cannot predict approaching or crossing pedestrians.\n• No semantic indoor landmark identification.', C.cyan);
    addCard(s, 6.8, 1.15, 5.9, 2.6, 'Basic Ultrasonic Alert Limits', '• Treats missing echoes (curtains, angled walls) as "safe/clear".\n• No object tracking or 2D Closest Point of Approach (CPA).\n• Unprioritized beeping causes cognitive overload.\n• Silent failure when a sensor is occluded or disconnected.', C.red);
    addCard(s, 0.58, 4.05, 12.12, 2.75, 'High-Risk Real-World Mobility Scenarios', '1. Sudden descending staircases & floor openings outside cane sweep.\n2. Transparent glass doors invisible to monocular cameras.\n3. Fast-closing pedestrians & service carts in busy university/office corridors.\n4. Unfamiliar indoor buildings without non-visual waypoint confirmation.', C.amber);
  }

  // SLIDE 3 — EXISTING SOLUTIONS AND THE GAP
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 3, 'Existing Solutions & The Engineering Gap', 'Evidence-based comparison — differentiating integrated predictive intelligence');
    const rawRows = [
      ['Conventional White Cane', 'Ground texture, immediate curb/step tactile feel', 'No overhead sensing; no velocity/TTC prediction', '4m look-ahead, overhead US & CPA prediction'],
      ['Ultrasonic Smart Canes\n(WeWALK, SmartCane)', 'Proximity vibration for front/upper obstacles', 'No object tracking; missing echo treated as clear', 'Kalman tracking, explicit UNKNOWN state'],
      ['Cloud / Phone AI Apps\n(Seeing AI, Envision)', 'Rich scene OCR & object description', 'Internet/phone-holding; no floor ToF drop-off', 'Offline 10 Hz safety loop + downward ToF'],
      ['Wearable Vision\n(OrCam MyEye)', 'Glasses-mounted text & face recognition', 'High cost (>USD 3,500); glass/darkness limits', 'INR 5.8k–13k BOM + ultrasonic glass check'],
      ['BLE Wayfinding\n(NavCog, CMU)', 'Turn-by-turn indoor BLE guidance', 'Dense beacons; no dynamic obstacle prediction', 'BLE + passive NFC + real-time hazard fusion'],
    ];
    const rows: PptxGenJS.TableRow[] = [
      [
        { text: 'Solution Category', options: { bold: true, fill: { color: C.border }, color: C.text } },
        { text: 'Capabilities', options: { bold: true, fill: { color: C.border }, color: C.text } },
        { text: 'Documented Limitations', options: { bold: true, fill: { color: C.border }, color: C.text } },
        { text: 'What VISTA LIVE Adds', options: { bold: true, fill: { color: C.border }, color: C.cyan } },
      ],
      ...rawRows.map((r) => r.map((cell) => ({ text: cell }))),
    ];
    s.addTable(rows, {
      x: 0.58,
      y: 1.15,
      w: 12.15,
      h: 5.5,
      fontSize: 11,
      color: C.text,
      fill: { color: C.card },
      border: { pt: 1, color: C.border },
      valign: 'middle',
    });
  }

  // SLIDE 4 — OUR SOLUTION
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 4, 'Our Solution: 10-Stage Perception-to-Prediction Pipeline', 'Autonomous-mobility-inspired architecture adapted for offline assistive safety');
    const stages = [
      '1. Environment Capture',
      '2. Object Recognition',
      '3. Object Tracking',
      '4. Distance Estimation',
      '5. Local Env. Model',
      '6. Trajectory Prediction',
      '7. Risk Assessment',
      '8. Walkable Space',
      '9. Haptic / Audio',
      '10. Continuous Update',
    ];
    stages.forEach((st, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      addCard(s, 0.58 + col * 2.48, 1.3 + row * 1.65, 2.28, 1.3, st, idx < 5 ? 'Perception & Mapping' : 'Prediction & Guidance', idx === 6 ? C.red : C.cyan);
    });
    addCard(s, 0.58, 4.8, 12.12, 1.9, 'Design Philosophy', '• Offline-First: Zero cloud latency or API dependency.\n• Uncertainty-Aware: Never marks unobserved or disconnected zones as CLEAR.\n• White-Cane Complement: Enhances situational awareness above ground and ahead.', C.green);
  }

  // SLIDE 5 — SYSTEM ARCHITECTURE
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 5, 'System Architecture', 'Decoupled sensing, deterministic MCU polling, edge compute & non-visual feedback');
    addCard(s, 0.58, 1.15, 3.6, 5.5, 'Sensing & Context Layer', '• Wide-Angle Camera (120°)\n• 4x Ultrasonic (Front/L/R/Upper)\n• Downward ToF (VL53L1X)\n• 6-Axis IMU (Pitch/Roll/Gait)\n• BLE Receiver & NFC Reader', C.cyan);
    addCard(s, 4.5, 1.15, 4.3, 2.6, 'ESP32-S3 Real-Time MCU', 'Sequential ultrasonic triggering, ToF & IMU polling, MOSFET haptic PWM, BLE/NFC handling.', C.teal);
    addCard(s, 4.5, 4.05, 4.3, 2.6, 'Edge AI Compute (RPi 5 / Phone)', 'Kalman tracker, 0.5m occupancy grid, 2D CPA/TTC, 7-tier risk arbitration at 10 Hz.', C.amber);
    addCard(s, 9.12, 1.15, 3.6, 5.5, 'Non-Visual Feedback & Power', '• Dual Vibration Motors (L/R 0–100%)\n• Bone-Conduction Audio Cues\n• Tactile Control Buttons\n• 10,000 mAh Protected Li-Ion + 5V BMS', C.green);
  }

  // SLIDE 6 — SENSOR PLACEMENT
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 6, 'Five-Direction Sensor Placement & Coverage', 'Adjustable mounting assumptions covering floor, chest, lateral, and head-level bands');
    addCard(s, 0.58, 1.15, 3.85, 2.6, 'Front Ultrasonic (0°)', 'Range: 4.0m | FoV: 30°\nDetects chest-level barriers & perpendicular glass doors.', C.cyan);
    addCard(s, 4.73, 1.15, 3.85, 2.6, 'Left (-35°) & Right (+35°) US', 'Range: 3.2m | FoV: 30°\nMonitors lateral corridors & approaching side pedestrians.', C.teal);
    addCard(s, 8.88, 1.15, 3.85, 2.6, 'Upper Ultrasonic (+25° Up)', 'Range: 3.0m | FoV: 35°\nDetects open cupboard doors & overhead ducts (1.45–2.1m).', C.amber);
    addCard(s, 0.58, 4.05, 5.9, 2.6, 'Downward ToF (-45° Down) + IMU', 'Range: 2.2m | Nominal floor: 1.15m.\nIMU cos(pitch) compensation + 3-frame confirmation prevents false drop-off alarms.', C.red);
    addCard(s, 6.8, 4.05, 5.9, 2.6, 'Wide-Angle Camera (78° Effective FoV)', 'Range: 6.5m.\nSimulated edge-AI detector abstraction providing class, bbox & tracking ID.', C.cyan);
  }

  // SLIDE 7 — REAL-TIME INTELLIGENCE
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 7, 'Real-Time Intelligence Engine', 'Tracking, 2D CPA/TTC, local occupancy grid, and 7-tier risk arbitration');
    addCard(s, 0.58, 1.15, 5.9, 2.6, 'Kalman-Style Tracking & 2D CPA/TTC', '• Persistent track IDs with velocity (vx, vy) & confidence decay.\n• 2D CPA: t_cpa = -dot(r, v_rel) / |v_rel|².\n• Handles crossing, approaching, and diverging objects accurately.', C.cyan);
    addCard(s, 6.8, 1.15, 5.9, 2.6, 'CLEAR / BLOCKED / UNKNOWN Model', '• 0.5m × 0.5m semantic occupancy cells.\n• Missing echoes or failed sensors yield UNKNOWN—never CLEAR.\n• Never routes into DROP_OFF or UNKNOWN corridors.', C.green);
    addCard(s, 0.58, 4.05, 12.12, 2.6, '7-Tier Safety Priority Order', 'P1: Confirmed/Suspected Drop-Off  >  P2: Imminent Frontal Collision  >  P3: Imminent Moving Object  >  P4: Head/Chest Hazard & Sensor Fault  >  P5: Side Obstacle  >  P6: Indoor Route Cue  >  P7: Scene Info', C.red);
  }

  // SLIDE 8 — FIVE DIFFERENTIATING USPs
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 8, 'Five Differentiating Intellectual Contributions', 'Integrated uncertainty-aware predictive decision-making architecture');
    const usps = [
      ['1. Temporal Scene Intelligence', 'Persists object IDs, velocities, timestamps & confidence across frames with occlusion handling.'],
      ['2. Predictive Collision Intelligence', '2D CPA & TTC evaluate whether moving/static hazards intersect the projected walking corridor.'],
      ['3. Cross-Modal Hazard Verification', 'Fuses synthetic camera, 4x ultrasonic, downward ToF & IMU while preserving disagreements (e.g., glass).'],
      ['4. Predictive Walkable-Space Assessment', 'Ranks Left/Center/Right corridors using conservative phrasing ("greater measured clearance").'],
      ['5. Safety-Prioritized Communication', 'Drop-offs & imminent collisions strictly preempt navigation cues via dual-motor haptics & audio.'],
    ];
    usps.forEach(([t, b], i) => {
      addCard(s, 0.58, 1.12 + i * 1.14, 12.12, 0.98, t, b, i === 4 ? C.red : C.cyan);
    });
  }

  // SLIDE 9 — SIMULATION (WITH GENUINE SCREENSHOTS)
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 9, 'VISTA LIVE 3.0: 140m × 100m Indoor Digital Twin', 'Genuine screenshots captured from the running indoor architectural simulation');
    s.addImage({ path: path.join(shotsDir, '02_indoor_central_atrium.png'), x: 0.58, y: 1.15, w: 6.0, h: 3.75 });
    s.addImage({ path: path.join(shotsDir, '03_indoor_downward_staircase.png'), x: 6.75, y: 1.15, w: 6.0, h: 3.75 });
    addCard(s, 0.58, 5.1, 12.17, 1.75, '7 Connected Indoor Wings & 12 Test Scenarios', 'Central Atrium (2-Level Skylight) · Academic Wing · Library Wing · Electronics Lab 204 · Hospital Wing · Public Concourse · Dedicated Hazard Testing Area. Powered by Rapier KinematicCharacterController, Recast NavMesh WASM & rigged GLB humanoids.', C.cyan);
  }

  // SLIDE 10 — RESULTS AND PERFORMANCE
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 10, 'Simulation Benchmark Results (Seed: 202705)', 'Measured deterministic simulation metrics across all 10 scenarios (60 frames each @ 10 Hz)');
    s.addChart(
      'bar',
      [
        { name: 'Baseline A (Front)', labels: ['Precision', 'Recall', 'Drop-Off', 'Fault Detect'], values: [baseA.precision, baseA.recall, baseA.dropoffDetectionSuccess, baseA.sensorFailureDetection] },
        { name: 'Baseline B (Multi)', labels: ['Precision', 'Recall', 'Drop-Off', 'Fault Detect'], values: [baseB.precision, baseB.recall, baseB.dropoffDetectionSuccess, baseB.sensorFailureDetection] },
        { name: 'VISTA LIVE', labels: ['Precision', 'Recall', 'Drop-Off', 'Fault Detect'], values: [vista.precision, vista.recall, vista.dropoffDetectionSuccess, vista.sensorFailureDetection] },
      ],
      {
        x: 0.58,
        y: 1.15,
        w: 6.5,
        h: 4.3,
        barDir: 'col',
        chartColors: ['64748B', 'F59E0B', '22D3EE'],
        showLegend: true,
        legendPos: 'b',
        valAxisMaxVal: 100,
        catAxisLabelColor: C.text,
        valAxisLabelColor: C.muted,
        legendColor: C.text,
      }
    );
    addCard(
      s,
      7.3,
      1.15,
      5.4,
      4.3,
      'Key Measured Findings (Simulation)',
      `• Recall: ${vista.recall}% (vs ${baseA.recall}% Base A, ${baseB.recall}% Base B)\n• Precision: ${vista.precision}% (TP=${vista.tp}, FP=${vista.fp}, FN=${vista.fn}, TN=${vista.tn})\n• Detection Lead Time: ${vista.detectionLeadTimeSec}s\n• Drop-Off & Fault Detection: ${vista.dropoffDetectionSuccess}% / ${vista.sensorFailureDetection}%\n• Avg Compute Latency: ${vista.alertLatencyMs} ms (10 Hz)\n\nHonest Note: 11 predictive FPs occur when hazards trigger warnings just before entering the 4.0m ground-truth radius. Real-world hardware performance remains unvalidated.`,
      C.teal
    );
    addCard(s, 0.58, 5.65, 12.12, 1.1, 'Reproducibility', 'Exported to deliverables/VISTA_LIVE_Simulation_Results.csv & deliverables/VISTA_LIVE_Scenario_Comparison.csv via `npm run benchmarks`.', C.border);
  }

  // SLIDE 11 — SENSOR LIMITATIONS AND SAFETY
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 11, 'Sensor Limitations, Failure Modes & Safety Invariants', 'Honest modelling of physical sensing challenges and graceful degradation');
    addCard(s, 0.58, 1.15, 5.9, 2.6, 'Physical Sensing Challenges Modeled', '• Soft Curtains (0.32 acoustic reflectivity) -> weak/missed echoes.\n• Angled Walls (>25° incidence) -> specular beam deflection.\n• Transparent Glass (0.18 optical vis) -> low camera conf, ultrasonic verifies.\n• Sunlight / Low Light -> degraded ToF & camera contrast.', C.amber);
    addCard(s, 6.8, 1.15, 5.9, 2.6, 'Safety & Uncertainty Invariants', '• Disconnected sensor immediately marks zone UNKNOWN + FAULT_REPEATED.\n• Camera occlusion falls back seamlessly to 4x ultrasonic + ToF.\n• Never recommends UNKNOWN or DROP_OFF corridors.', C.red);
    s.addImage({ path: path.join(shotsDir, '04_indoor_library_glass.png'), x: 0.58, y: 4.0, w: 6.1, h: 2.95 });
    s.addImage({ path: path.join(shotsDir, '05_indoor_hospital_wing.png'), x: 6.85, y: 4.0, w: 5.88, h: 2.95 });
  }

  // SLIDE 12 — INDOOR NAVIGATION
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 12, 'Indoor Navigation: Hybrid BLE + Passive NFC', 'University floor plan guidance that remains strictly secondary to safety');
    s.addImage({ path: path.join(shotsDir, '06_walkability_analysis.png'), x: 0.58, y: 1.15, w: 7.4, h: 4.7 });
    addCard(s, 8.2, 1.15, 4.5, 2.2, 'BLE Approach + NFC Confirmation', '• BLE identifies nearest waypoint without treating RSSI as exact metre distance.\n• Passive NFC tags confirm exact doorways (e.g., Lab 204).', C.cyan);
    addCard(s, 8.2, 3.6, 4.5, 2.25, 'Hazard-Aware Waypoints', '• Landmarks carry metadata (Glass door ahead, Staircase descending).\n• P6 navigation cues wait if P1–P5 hazards are active.', C.amber);
  }

  // SLIDE 13 — FEASIBILITY AND AFFORDABILITY
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 13, 'Feasibility, Indicative BOM & Battery Model', 'All costs are indicative INR estimates (not verified supplier quotes)');
    addCard(
      s,
      0.58,
      1.15,
      6.0,
      2.7,
      'Two-Tier Affordability Pathway',
      `• Standalone Essential BOM: ~INR ${totalEssentialInr.toLocaleString('en-IN')}\n  (RPi 5 + ESP32-S3 + 4x US + ToF + IMU + Cam + Haptics + BLE/NFC + 10Ah Battery)\n• Smartphone-Offload Variant: ~INR ${(totalEssentialInr - 7200).toLocaleString('en-IN')}\n  (Uses user's Android smartphone for vision/fusion, eliminating INR 7,200 SBC)`,
      C.green
    );
    addCard(
      s,
      6.8,
      1.15,
      5.9,
      2.7,
      'Honest Battery Runtime Model',
      `• 10,000 mAh @ 3.7V = 37.0 Wh nominal\n• Usable Energy (85% DC-DC × 90% DoD) = ${BATTERY_MODEL.usableEnergyWh} Wh\n• Standalone Avg Load (${BATTERY_MODEL.totalAvgPowerW} W) -> ~${BATTERY_MODEL.estimatedRuntimeHours} hours\n• Smartphone-Offload Pod (${BATTERY_MODEL.smartphoneOffloadPowerW} W) -> ~${BATTERY_MODEL.smartphoneOffloadRuntimeHours} hours`,
      C.amber
    );
    addCard(s, 0.58, 4.1, 12.12, 2.6, 'Modular Separation Advantage', 'Because the TypeScript intelligence engine is decoupled from UI and hardware drivers, the exact same tracking, CPA/TTC, and 7-tier risk logic can be ported to C++/Python on ESP32-S3 + RPi 5 or Android.', C.cyan);
  }

  // SLIDE 14 — IMPACT AND ROADMAP
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 14, 'Impact, Limitations & Future Prototype Roadmap', 'From Round 1 deterministic simulation to validated assistive hardware');
    addCard(s, 0.58, 1.15, 3.85, 3.6, 'Target User Impact', '• Greater confidence against head-level & dynamic hazards for students, professionals & elderly users.\n• Preserves ambient hearing & white-cane tactile skills.', C.cyan);
    addCard(s, 4.73, 1.15, 3.85, 3.6, 'Current Limitations', '• Round 1 uses synthetic camera & mathematical sensor models.\n• No physical prototype or human-subject O&M validation yet.', C.amber);
    addCard(s, 8.88, 1.15, 3.85, 3.6, 'Next-Phase Roadmap', '1. ESP32-S3 + 5-sensor hardware pod.\n2. Quantized edge-AI detector on RPi 5 / phone.\n3. Controlled trials with O&M specialists.', C.green);
    addCard(s, 0.58, 5.05, 12.12, 1.65, 'Closing Statement', '"Don\'t just detect obstacles. Understand the environment. Predict the danger. Guide the user." — VISTA LIVE', C.teal);
  }

  // SLIDE 15 — VERIFIABLE REFERENCES
  {
    const s = pptx.addSlide();
    addSlideHeader(s, 15, 'Verifiable References & Datasheets', 'All external claims and component specifications are backed by documented sources');
    addCard(
      s,
      0.58,
      1.15,
      12.12,
      5.5,
      'Technical & Academic References',
      '1. World Health Organization (WHO) — Blindness and vision impairment Fact Sheet, Aug 2023 (who.int).\n2. Sato, D. et al. (CMU) — NavCog3: Smartphone-Based Blind Indoor Navigation Assistant, ASSETS 2017 (ACM DL).\n3. STMicroelectronics — VL53L1X Time-of-Flight Laser-Ranging Sensor Datasheet (DS12385, Rev 7, 2020).\n4. Espressif Systems — ESP32-S3 Series Datasheet (Dual-Core Xtensa LX7, BLE 5.0, 2023).\n5. Raspberry Pi Ltd. — Raspberry Pi 5 Product Brief, 2023.\n6. Kalman, R. E. — A New Approach to Linear Filtering and Prediction Problems, Trans. ASME, 1960.\n7. Tapu, R., Mocanu, B., & Zaharia, T. — Wearable Assistive Devices for Visually Impaired Survey, Pattern Recognition Letters, 2020.',
      C.cyan
    );
  }

  const pptxPath = path.join(outDir, 'VISTA_LIVE_OVERLOCK_2027_Round1.pptx');
  await pptx.writeFile({ fileName: pptxPath });

  // Export matching 16:9 PDF deck via Puppeteer
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const slideImgUri = (name: string) =>
    `data:image/png;base64,${fs.readFileSync(path.join(shotsDir, name)).toString('base64')}`;

  const slidesHtml = `<!doctype html><html><head><meta charset="utf-8"/><style>
    @page { size: 13.333in 7.5in; margin: 0; }
    body { margin: 0; font-family: 'Segoe UI', Inter, sans-serif; background: #060b16; color: #f1f5f9; }
    .slide { width: 13.333in; height: 7.5in; page-break-after: always; padding: 0.45in 0.55in; box-sizing: border-box; position: relative; background: #060b16; }
    .hdr { border-left: 6px solid #22d3ee; padding-left: 14px; margin-bottom: 18px; }
    .hdr h1 { margin: 0; font-size: 24px; }
    .hdr p { margin: 3px 0 0; font-size: 12px; color: #94a3b8; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .card { background: #0f172a; border: 1.5px solid #1e3a5f; border-radius: 10px; padding: 14px 18px; }
    .card h3 { margin: 0 0 8px; font-size: 14px; color: #22d3ee; }
    .card p, .card li { font-size: 12.5px; line-height: 1.45; color: #e2e8f0; }
    .ftr { position: absolute; bottom: 16px; right: 32px; font-size: 10px; color: #64748b; font-family: monospace; }
    img { max-width: 100%; border-radius: 8px; border: 1px solid #1e3a5f; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #1e3a5f; padding: 8px 10px; text-align: left; }
    th { background: #1e3a5f; }
  </style></head><body>
    <div class="slide"><div style="margin-top:0.8in;border-left:8px solid #22d3ee;padding-left:20px;">
      <div style="color:#22d3ee;font-family:monospace;font-size:13px;">OVERCLOCK 2027 · DOMAIN 5 · PS-02</div>
      <h1 style="font-size:52px;margin:8px 0;">VISTA LIVE</h1>
      <div style="font-size:22px;color:#2dd4bf;">Vision Intelligence, Spatial Tracking and Assistance</div>
      <p style="color:#94a3b8;font-size:15px;max-width:9in;">"Don't just detect obstacles. Understand the environment. Predict the danger. Guide the user."</p>
    </div><div class="card" style="margin-top:0.7in;border-color:#f59e0b;"><h3>ROUND 1 SIMULATION SCOPE</h3><p>All sensors, camera perception, and BLE/NFC events are mathematically modelled in a deterministic 10 Hz TypeScript simulation. Physical hardware and human trials are planned for future rounds.</p></div><div class="ftr">Slide 1</div></div>

    <div class="slide"><div class="hdr"><h1>The Problem: White Canes &amp; Basic Beepers Leave a Gap</h1><p>WHO estimates 2.2B people globally have vision impairment</p></div>
      <div class="grid2"><div class="card"><h3>White Cane Limits</h3><ul><li>Primary ground tactile tool—must never be replaced.</li><li>No head-level or overhead detection.</li><li>Cannot predict approaching/crossing pedestrian CPA.</li></ul></div>
      <div class="card"><h3>Basic Ultrasonic Limits</h3><ul><li>Treats missing echoes as safe/clear.</li><li>No object tracking or 7-tier risk prioritization.</li><li>Silent failure on sensor disconnection.</li></ul></div></div><div class="ftr">Slide 2</div></div>

    <div class="slide"><div class="hdr"><h1>Existing Solutions &amp; The Gap</h1><p>Differentiating integrated uncertainty-aware predictive intelligence</p></div>
      <table><thead><tr><th>Category</th><th>Capabilities</th><th>Limitations</th><th>VISTA LIVE Addition</th></tr></thead>
      <tbody><tr><td>White Cane</td><td>Ground texture &amp; curbs</td><td>No overhead/TTC</td><td>4m look-ahead + overhead + CPA</td></tr>
      <tr><td>Smart Canes</td><td>Proximity vibration</td><td>No tracking / UNKNOWN</td><td>Kalman tracking + explicit UNKNOWN</td></tr>
      <tr><td>Cloud AI Apps</td><td>Scene OCR</td><td>Internet/latency</td><td>Offline 10 Hz + downward ToF</td></tr>
      <tr><td>Wearable Vision</td><td>Glasses camera</td><td>High cost; glass blind</td><td>INR 5.8k–13k BOM + ultrasonic</td></tr></tbody></table><div class="ftr">Slide 3</div></div>

    <div class="slide"><div class="hdr"><h1>10-Stage Perception-to-Prediction Pipeline</h1><p>Deterministic 10 Hz offline-first loop</p></div>
      <div class="card"><h3>Pipeline</h3><p>Environment Capture &rarr; Object Recognition &rarr; Object Tracking &rarr; Distance Estimation &rarr; Local Environment Model &rarr; Trajectory Prediction &rarr; Risk Assessment &rarr; Walkable-Space Estimation &rarr; Haptic/Audio Guidance &rarr; Continuous Update</p></div><div class="ftr">Slide 4</div></div>

    <div class="slide"><div class="hdr"><h1>System Architecture &amp; Sensor Placement</h1><p>5-Direction Sensing + Camera + 6-Axis IMU + ESP32-S3 + Edge Compute</p></div>
      <div class="grid2"><div class="card"><h3>5-Direction Sensing</h3><p>Front US (0°), Left US (-35°), Right US (+35°), Upper US (+25° up), Downward ToF (-45° down) + IMU pitch compensation.</p></div>
      <div class="card"><h3>Dual-Motor Haptics &amp; Audio</h3><p>Left/Right vibration motors (0–100%) + bone-conduction audio cues keeping ambient hearing open.</p></div></div><div class="ftr">Slide 5–6</div></div>

    <div class="slide"><div class="hdr"><h1>Real-Time Intelligence &amp; Five USPs</h1><p>Temporal tracking, 2D CPA/TTC, CLEAR/BLOCKED/UNKNOWN &amp; 7-tier risk</p></div>
      <div class="card"><h3>Five Contributions</h3><ol><li>Temporal Scene Intelligence</li><li>Predictive Collision Intelligence (2D CPA/TTC)</li><li>Cross-Modal Hazard Verification</li><li>Predictive Walkable-Space Assessment</li><li>Safety-Prioritized Communication (P1 Drop-Off &gt; P2/P3 Collision &gt; P6 Nav)</li></ol></div><div class="ftr">Slide 7–8</div></div>

    <div class="slide"><div class="hdr"><h1>Indoor Digital Twin Screenshots</h1><p>Genuine captures from running VISTA LIVE 3.0</p></div>
      <div class="grid2"><img src="${slideImgUri('02_indoor_central_atrium.png')}"/><img src="${slideImgUri('03_indoor_downward_staircase.png')}"/></div><div class="ftr">Slide 9</div></div>

    <div class="slide"><div class="hdr"><h1>Measured Simulation Benchmark Results (Seed 202705)</h1><p>10 Scenarios &times; 60 Frames @ 10 Hz</p></div>
      <div class="grid2"><img src="${slideImgUri('07_performance_analysis.png')}"/>
      <div class="card"><h3>Summary</h3><p>VISTA LIVE achieves <strong>${vista.recall}% Recall</strong> (vs ${baseA.recall}% Base A, ${baseB.recall}% Base B), <strong>${vista.precision}% Precision</strong>, <strong>100% Drop-Off</strong> &amp; <strong>100% Fault Detection</strong>. Real-world hardware remains unvalidated.</p></div></div><div class="ftr">Slide 10</div></div>

    <div class="slide"><div class="hdr"><h1>Sensor Limitations &amp; 3-Layer Walkability</h1><p>Transparent glass, soft curtains, sensor faults, and Recast NavMesh clearance</p></div>
      <div class="grid2"><img src="${slideImgUri('04_indoor_library_glass.png')}"/><img src="${slideImgUri('06_walkability_analysis.png')}"/></div><div class="ftr">Slide 11–12</div></div>

    <div class="slide"><div class="hdr"><h1>Affordability, Battery Model &amp; Roadmap</h1><p>Indicative INR BOM &amp; honest power budget</p></div>
      <div class="grid2"><div class="card"><h3>Indicative BOM</h3><p>Standalone: ~INR ${totalEssentialInr.toLocaleString('en-IN')}<br/>Smartphone-Offload: ~INR ${(totalEssentialInr - 7200).toLocaleString('en-IN')}</p></div>
      <div class="card"><h3>Battery Runtime (10,000 mAh / 28.31 Wh)</h3><p>Standalone (6.5W): ~${BATTERY_MODEL.estimatedRuntimeHours} hrs<br/>Sensor-Pod Only (1.4W): ~${BATTERY_MODEL.smartphoneOffloadRuntimeHours} hrs</p></div></div><div class="ftr">Slide 13–15</div></div>
  </body></html>`;

  const page = await browser.newPage();
  await page.setContent(slidesHtml, { waitUntil: 'load' });
  await page.pdf({
    path: path.join(outDir, 'VISTA_LIVE_OVERLOCK_2027_Round1.pdf'),
    width: '13.333in',
    height: '7.5in',
    printBackground: true,
  });
  await browser.close();

  console.log('Generated VISTA_LIVE_OVERLOCK_2027_Round1.pptx and .pdf in deliverables/');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
