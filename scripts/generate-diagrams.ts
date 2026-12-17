import fs from 'node:fs';
import path from 'node:path';

const diagDir = path.resolve('assets/diagrams');
const floorDir = path.resolve('assets/floorplans');
fs.mkdirSync(diagDir, { recursive: true });
fs.mkdirSync(floorDir, { recursive: true });

const svgWrap = (title: string, subtitle: string, body: string, w = 960, h = 540) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee"/>
    </marker>
    <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/>
    </marker>
  </defs>
  <rect width="${w}" height="${h}" fill="#060b16"/>
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="12" fill="#0a1222" stroke="#1e3a5f" stroke-width="1.5"/>
  <text x="34" y="48" fill="#f1f5f9" font-family="Inter, sans-serif" font-size="20" font-weight="700">${title}</text>
  <text x="34" y="70" fill="#94a3b8" font-family="Inter, sans-serif" font-size="12">${subtitle}</text>
  ${body}
</svg>`;

const box = (x: number, y: number, w: number, h: number, title: string, sub = '', stroke = '#22d3ee', fill = '#0f172a') =>
  `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
    <text x="${x + w / 2}" y="${y + (sub ? h / 2 - 4 : h / 2 + 4)}" text-anchor="middle" fill="#e2e8f0" font-family="Inter, sans-serif" font-size="13" font-weight="600">${title}</text>
    ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 14}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${sub}</text>` : ''}
  </g>`;

const arrow = (x1: number, y1: number, x2: number, y2: number, color = '#22d3ee') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" marker-end="url(#arrow)"/>`;

const diagrams: Record<string, string> = {
  '01_system_block_diagram.svg': svgWrap(
    'VISTA LIVE — Complete System Block Diagram',
    'Proposed Hardware & Software Architecture (Round 1 Simulation Model)',
    `
    ${box(40, 110, 200, 65, 'Wide-Angle Camera', '120 deg CSI / Synthetic Model', '#22d3ee')}
    ${box(40, 195, 200, 65, '4x Ultrasonic Array', 'Front, Left, Right, Upper', '#2dd4bf')}
    ${box(40, 280, 200, 65, 'Downward ToF + IMU', 'Floor Drop-Off + Pitch/Roll', '#f59e0b')}
    ${box(40, 365, 200, 65, 'BLE + NFC Reader', 'Indoor Waypoint Context', '#38bdf8')}

    ${box(310, 240, 190, 95, 'ESP32-S3 MCU', 'Deterministic Sensor Poll & PWM', '#38bdf8')}
    ${box(310, 110, 190, 95, 'Edge AI Compute', 'RPi 5 / Smartphone Offload', '#22d3ee')}

    ${box(555, 110, 180, 80, 'Tracker & Mapper', 'Kalman + Occupancy Grid', '#10b981')}
    ${box(555, 215, 180, 80, 'CPA / TTC Engine', '2D Collision Prediction', '#f59e0b')}
    ${box(555, 320, 180, 80, '7-Tier Risk Engine', 'Safety Priority Arbitration', '#ef4444')}

    ${box(775, 150, 145, 75, 'Dual Haptics', 'Left / Right Motors', '#22d3ee')}
    ${box(775, 260, 145, 75, 'Audio Guidance', 'Bone-Conduction Cues', '#10b981')}
    ${box(775, 370, 145, 65, '10,000mAh Pack', '5V BMS + Protection', '#64748b')}

    ${arrow(240, 142, 310, 142)}
    ${arrow(240, 227, 310, 270)}
    ${arrow(240, 312, 310, 290)}
    ${arrow(240, 397, 310, 315)}
    ${arrow(405, 240, 405, 205)}
    ${arrow(500, 150, 555, 150)}
    ${arrow(500, 175, 555, 245)}
    ${arrow(645, 190, 645, 215)}
    ${arrow(645, 295, 645, 320)}
    ${arrow(735, 345, 775, 190)}
    ${arrow(735, 360, 775, 295)}
    `
  ),

  '02_physical_component_placement.svg': svgWrap(
    'VISTA LIVE — Physical Component Placement Concept',
    'Wearable Chest/Waist Harness Complementing Conventional White Cane',
    `
    <circle cx="280" cy="145" r="32" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
    <rect x="238" y="185" width="84" height="145" rx="16" fill="#0f172a" stroke="#334155" stroke-width="2"/>
    <line x1="255" y1="330" x2="255" y2="465" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
    <line x1="305" y1="330" x2="305" y2="465" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
    <line x1="322" y1="265" x2="420" y2="465" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
    <text x="428" y="468" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="12">Conventional White Cane (Primary Ground Tactile Tool)</text>

    <rect x="255" y="210" width="50" height="44" rx="6" fill="#0e7490" stroke="#22d3ee" stroke-width="2"/>
    <text x="280" y="236" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10">POD</text>

    ${box(510, 110, 390, 58, 'Chest/Collar Mount: Camera + Upper Ultrasonic', 'Angled +25 deg up for head-level cupboards/branches', '#fb923c')}
    ${box(510, 185, 390, 58, 'Front/Left/Right Ultrasonics (0 deg, -35 deg, +35 deg)', 'Chest height (~1.15m) for corridor & pedestrian sensing', '#22d3ee')}
    ${box(510, 260, 390, 58, 'Downward ToF + 6-Axis IMU', 'Tilted ~45 deg forward-down to monitor 0.95m ahead floor', '#ef4444')}
    ${box(510, 335, 390, 58, 'Left & Right Wrist/Strap Haptic Motors', 'Intuitive directional vibration without blocking hearing', '#10b981')}
    ${arrow(305, 220, 510, 138)}
    ${arrow(305, 232, 510, 214)}
    ${arrow(305, 245, 510, 289)}
    `
  ),

  '03_five_sensor_fov.svg': svgWrap(
    'VISTA LIVE — Five-Sensor Directional Field-of-View',
    'Top-Down Coverage (Front, Left, Right) + Vertical Coverage (Upper, Downward ToF)',
    `
    <circle cx="240" cy="300" r="16" fill="#06b6d4" stroke="#cffafe" stroke-width="2"/>
    <path d="M 240 300 L 470 230 A 240 240 0 0 1 470 370 Z" fill="rgba(34,211,238,0.18)" stroke="#22d3ee" stroke-width="1.5"/>
    <path d="M 240 300 L 370 130 A 200 200 0 0 1 435 215 Z" fill="rgba(45,212,191,0.15)" stroke="#2dd4bf" stroke-width="1.5"/>
    <path d="M 240 300 L 435 385 A 200 200 0 0 1 370 470 Z" fill="rgba(45,212,191,0.15)" stroke="#2dd4bf" stroke-width="1.5"/>
    <text x="480" y="305" fill="#22d3ee" font-family="monospace" font-size="12">Front US (0 deg, 4.0m)</text>
    <text x="425" y="150" fill="#2dd4bf" font-family="monospace" font-size="12">Left US (-35 deg, 3.2m)</text>
    <text x="425" y="455" fill="#2dd4bf" font-family="monospace" font-size="12">Right US (+35 deg, 3.2m)</text>

    <line x1="650" y1="430" x2="900" y2="430" stroke="#475569" stroke-width="3"/>
    <circle cx="690" cy="290" r="14" fill="#06b6d4"/>
    <path d="M 690 290 L 870 180 L 870 240 Z" fill="rgba(251,146,60,0.22)" stroke="#fb923c" stroke-dasharray="4 3"/>
    <path d="M 690 290 L 790 430 L 840 430 Z" fill="rgba(239,68,68,0.22)" stroke="#ef4444"/>
    <text x="770" y="170" fill="#fb923c" font-family="monospace" font-size="11">Upper US (Head-Level)</text>
    <text x="775" y="455" fill="#ef4444" font-family="monospace" font-size="11">Downward ToF (Floor)</text>
    `
  ),

  '04_camera_fov_illustration.svg': svgWrap(
    'VISTA LIVE — Synthetic Camera Field-of-View Abstraction',
    '78 deg Horizontal FoV, 6.5m Range (Simulated Edge-AI Detector Output)',
    `
    <circle cx="150" cy="290" r="16" fill="#06b6d4"/>
    <path d="M 150 290 L 620 120 A 500 500 0 0 1 620 460 Z" fill="rgba(6,182,212,0.10)" stroke="#22d3ee" stroke-width="2"/>
    <rect x="340" y="255" width="55" height="55" fill="rgba(59,130,246,0.3)" stroke="#60a5fa" stroke-width="2"/>
    <text x="367" y="246" text-anchor="middle" fill="#93c5fd" font-family="monospace" font-size="11">Chair (Visible)</text>
    <rect x="490" y="245" width="55" height="75" fill="rgba(100,116,139,0.25)" stroke="#f59e0b" stroke-dasharray="4 3" stroke-width="2"/>
    <text x="517" y="236" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11">Occluded Region</text>
    ${box(650, 140, 265, 95, 'Synthetic Detector Output', 'bbox, class, trackingId, conf, state', '#22d3ee')}
    ${box(650, 265, 265, 95, 'Failure Modes Modeled', 'Occlusion, Low Light, Glass Door', '#f59e0b')}
    `
  ),

  '05_perception_pipeline.svg': svgWrap(
    'VISTA LIVE — 10-Stage Real-Time Perception Pipeline',
    'Deterministic 10 Hz Loop (100 ms Cycle Budget)',
    `
    ${box(40, 130, 155, 65, '1. Env Capture', '5 Sensors + IMU + Cam', '#22d3ee')}
    ${box(225, 130, 155, 65, '2. Recognition', 'Synthetic BBox + Class', '#22d3ee')}
    ${box(410, 130, 155, 65, '3. Tracking', 'Kalman State (x,y,vx,vy)', '#2dd4bf')}
    ${box(595, 130, 155, 65, '4. Distance Est.', 'US/ToF Corrects Cam', '#2dd4bf')}
    ${box(780, 130, 145, 65, '5. Local Map', 'Occupancy + States', '#10b981')}

    ${box(780, 290, 145, 65, '6. Trajectory', 'CPA & TTC Prediction', '#f59e0b')}
    ${box(595, 290, 155, 65, '7. Risk Engine', '7-Tier Priority Queue', '#ef4444')}
    ${box(410, 290, 155, 65, '8. Walkable Space', 'L/C/R Clearance Rank', '#10b981')}
    ${box(225, 290, 155, 65, '9. Guidance', 'Haptic + Concise Audio', '#22d3ee')}
    ${box(40, 290, 155, 65, '10. Continuous', '10 Hz Loop Update', '#64748b')}

    ${arrow(195, 162, 225, 162)}
    ${arrow(380, 162, 410, 162)}
    ${arrow(565, 162, 595, 162)}
    ${arrow(750, 162, 780, 162)}
    ${arrow(852, 195, 852, 290)}
    ${arrow(780, 322, 750, 322)}
    ${arrow(595, 322, 565, 322)}
    ${arrow(410, 322, 380, 322)}
    ${arrow(225, 322, 195, 322)}
    ${arrow(117, 290, 117, 195)}
    `
  ),

  '06_sensor_fusion_architecture.svg': svgWrap(
    'VISTA LIVE — Cross-Modal Sensor Fusion Architecture',
    'Confidence-Weighted Fusion Preserving Disagreements (Never Blind Averaging)',
    `
    ${box(50, 120, 210, 70, 'Camera Perception', 'Semantic class + high noise dist', '#22d3ee')}
    ${box(50, 220, 210, 70, '4x Ultrasonic Sensors', 'Accurate dist + material/angle loss', '#2dd4bf')}
    ${box(50, 320, 210, 70, 'Downward ToF + IMU', 'Floor profile + pitch compensation', '#f59e0b')}

    ${box(340, 200, 250, 110, 'Confidence & Validity Gate', 'Rejects DISCONNECTED / stale; preserves glass disagreement', '#a855f7')}
    ${box(665, 140, 245, 80, 'Fused Track State', 'Physical dist refines vision', '#10b981')}
    ${box(665, 270, 245, 80, 'Zone State Classifier', 'CLEAR / BLOCKED / UNKNOWN', '#ef4444')}

    ${arrow(260, 155, 340, 230)}
    ${arrow(260, 255, 340, 255)}
    ${arrow(260, 355, 340, 280)}
    ${arrow(590, 235, 665, 180)}
    ${arrow(590, 275, 665, 310)}
    `
  ),

  '07_collision_prediction_cpa.svg': svgWrap(
    'VISTA LIVE — 2D Collision Prediction (CPA & TTC)',
    'Relative Velocity Closest Point of Approach for Crossing & Approaching Trajectories',
    `
    <circle cx="150" cy="360" r="14" fill="#06b6d4"/>
    <text x="150" y="395" text-anchor="middle" fill="#22d3ee" font-family="monospace" font-size="11">User (v_u = 1.0 m/s)</text>
    <line x1="164" y1="360" x2="640" y2="360" stroke="#22d3ee" stroke-width="2" stroke-dasharray="6 4"/>
    <rect x="164" y="325" width="460" height="70" fill="rgba(34,211,238,0.06)" stroke="#1e3a5f"/>

    <circle cx="460" cy="140" r="14" fill="#f59e0b"/>
    <text x="460" y="118" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11">Crossing Pedestrian (v_o)</text>
    <line x1="460" y1="154" x2="460" y2="410" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/>

    <circle cx="460" cy="360" r="22" fill="rgba(239,68,68,0.25)" stroke="#ef4444" stroke-width="2"/>
    <text x="460" y="435" text-anchor="middle" fill="#fca5a5" font-family="monospace" font-size="11">CPA Point (d_cpa &lt; threshold -&gt; Overlap)</text>

    ${box(660, 140, 260, 175, '2D CPA Equations', 'r = p_o - p_u | v_rel = v_o - v_u', '#22d3ee')}
    <text x="790" y="255" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="11">t_cpa = -dot(r, v_rel) / |v_rel|^2</text>
    <text x="790" y="278" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="11">d_cpa = |r + v_rel * t_cpa|</text>
    <text x="790" y="300" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11">TTC valid iff closingSpeed &gt; 0</text>
    `
  ),

  '08_clear_blocked_unknown_state.svg': svgWrap(
    'VISTA LIVE — CLEAR / BLOCKED / UNKNOWN State Model',
    'Never Equate Unobserved or Missing-Echo Regions with CLEAR',
    `
    ${box(60, 160, 250, 130, 'CLEAR', 'Valid recent sensing + no hazard', '#10b981', 'rgba(16,185,129,0.12)')}
    ${box(355, 160, 250, 130, 'BLOCKED', 'Obstacle or drop-off confirmed', '#ef4444', 'rgba(239,68,68,0.12)')}
    ${box(650, 160, 250, 130, 'UNKNOWN', 'Sensor fault, stale, or missed echo', '#f59e0b', 'rgba(245,158,11,0.12)')}

    ${box(60, 340, 840, 110, 'Safety Invariant', 'Only CLEAR corridors with >= 1.5m measured clearance are ever recommended. UNKNOWN zones trigger caution.', '#22d3ee')}
    `
  ),

  '09_haptic_feedback_vocabulary.svg': svgWrap(
    'VISTA LIVE — Dual-Motor Haptic & Audio Vocabulary',
    'Priority-Ordered Tactile Patterns (Left Motor + Right Motor, 0–100%)',
    `
    ${box(50, 115, 270, 75, 'P1: THREE_LONG_PULSES', 'L:100% R:100% · Suspected Drop-Off', '#ef4444')}
    ${box(345, 115, 270, 75, 'P2: BOTH_RAPID_PULSE', 'L:95% R:95% · Imminent Frontal (6Hz)', '#ef4444')}
    ${box(640, 115, 270, 75, 'P3: BOTH_SLOW_PULSE', 'L:70% R:70% · Approaching Caution (2Hz)', '#f59e0b')}
    ${box(50, 230, 270, 75, 'P4: FAULT_REPEATED', 'L:65% R:65% · Sensor Disconnected', '#a855f7')}
    ${box(345, 230, 270, 75, 'P5: LEFT / RIGHT_PULSE', 'L:80% or R:80% · Lateral Obstacle', '#22d3ee')}
    ${box(640, 230, 270, 75, 'P5: ALTERNATING_UNCERTAIN', 'L:45% / R:45% · UNKNOWN Zone', '#f59e0b')}
    ${box(50, 345, 860, 95, 'Spoken Audio Priority Queue', 'Concise cues ("Possible drop-off ahead. Stop and verify.") — lower priority navigation cues never preempt P1–P5.', '#10b981')}
    `
  ),

  '10_indoor_waypoint_graph.svg': svgWrap(
    'VISTA LIVE — Indoor Navigation Waypoint Graph',
    'Connected University Floor Graph (BLE Approach + NFC Confirmation)',
    `
    <line x1="120" y1="280" x2="300" y2="280" stroke="#22d3ee" stroke-width="4"/>
    <line x1="300" y1="280" x2="300" y2="420" stroke="#475569" stroke-width="2.5"/>
    <line x1="300" y1="280" x2="500" y2="280" stroke="#22d3ee" stroke-width="4"/>
    <line x1="500" y1="280" x2="500" y2="140" stroke="#475569" stroke-width="2.5"/>
    <line x1="500" y1="280" x2="670" y2="190" stroke="#22d3ee" stroke-width="4"/>
    <line x1="500" y1="280" x2="670" y2="380" stroke="#475569" stroke-width="2.5"/>
    <line x1="670" y1="190" x2="840" y2="190" stroke="#22d3ee" stroke-width="4"/>
    <line x1="670" y1="380" x2="840" y2="380" stroke="#475569" stroke-width="2.5"/>

    ${box(55, 250, 130, 55, 'Main Entrance', 'NFC + BLE-01', '#22d3ee')}
    ${box(235, 250, 130, 55, 'Main Corridor', 'BLE-02', '#22d3ee')}
    ${box(235, 395, 130, 55, 'Washroom', 'Narrow', '#64748b')}
    ${box(435, 250, 130, 55, 'Junction A', 'NFC + BLE-03', '#22d3ee')}
    ${box(435, 115, 130, 55, 'Library', 'Glass Door', '#64748b')}
    ${box(605, 162, 130, 55, 'Staircase A', 'Drop-Off Risk', '#f59e0b')}
    ${box(605, 355, 130, 55, 'Elevator', 'Alt Route', '#64748b')}
    ${box(775, 162, 140, 55, 'Elec Lab 204', 'Target (NFC)', '#10b981')}
    ${box(775, 355, 140, 55, 'Comp Lab 205', 'NFC Tag', '#64748b')}
    `
  ),

  '11_university_floor_plan.svg': svgWrap(
    'VISTA LIVE — Sample University Building Floor Plan',
    'Ground Floor Corridor -> Staircase A -> 2nd Floor Electronics Lab 204',
    `
    <rect x="60" y="105" width="840" height="385" fill="none" stroke="#334155" stroke-width="3"/>
    <rect x="400" y="115" width="160" height="95" fill="rgba(56,189,248,0.08)" stroke="#38bdf8"/>
    <text x="480" y="168" text-anchor="middle" fill="#bae6fd" font-family="Inter, sans-serif" font-size="13">Library (Glass Door)</text>
    <rect x="220" y="385" width="140" height="95" fill="rgba(100,116,139,0.12)" stroke="#64748b"/>
    <text x="290" y="438" text-anchor="middle" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="13">Washroom</text>
    <rect x="690" y="125" width="190" height="120" fill="rgba(16,185,129,0.12)" stroke="#10b981"/>
    <text x="785" y="190" text-anchor="middle" fill="#6ee7b7" font-family="Inter, sans-serif" font-size="13">Electronics Lab 204</text>
    <rect x="690" y="340" width="190" height="120" fill="rgba(100,116,139,0.12)" stroke="#64748b"/>
    <text x="785" y="405" text-anchor="middle" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="13">Computer Lab 205</text>
    <path d="M 90 295 L 480 295 L 620 185 L 690 185" fill="none" stroke="#22d3ee" stroke-width="4" stroke-dasharray="8 4"/>
    <circle cx="90" cy="295" r="10" fill="#22d3ee"/>
    <text x="115" y="325" fill="#22d3ee" font-family="monospace" font-size="11">Main Entrance</text>
    <text x="480" y="320" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11">Main Corridor -&gt; Junction A</text>
    <text x="615" y="168" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11">Staircase A</text>
    `
  ),

  '12_failure_handling_flowchart.svg': svgWrap(
    'VISTA LIVE — Sensor Failure & Uncertainty Handling Flowchart',
    'Graceful Degradation & Safe UNKNOWN Classification',
    `
    ${box(350, 105, 260, 60, 'Read Sensor + Health Check', 'Validity, Timeout, Conf', '#22d3ee')}
    ${box(100, 225, 240, 75, 'Sensor DISCONNECTED', 'Mark zone UNKNOWN + Fault Cue', '#ef4444')}
    ${box(620, 225, 240, 75, 'Camera Occluded / Low Light', 'Fallback to US + ToF + Tracking', '#f59e0b')}
    ${box(350, 360, 260, 80, 'Safe Guidance Output', 'Never recommend UNKNOWN; advise white-cane check', '#10b981')}
    ${arrow(430, 165, 240, 225)}
    ${arrow(530, 165, 720, 225)}
    ${arrow(240, 300, 420, 360)}
    ${arrow(720, 300, 540, 360)}
    `
  ),
};

for (const [name, content] of Object.entries(diagrams)) {
  fs.writeFileSync(path.join(diagDir, name), content, 'utf-8');
}
fs.copyFileSync(
  path.join(diagDir, '11_university_floor_plan.svg'),
  path.join(floorDir, 'university_floor_plan.svg')
);
console.log(`Generated ${Object.keys(diagrams).length} SVG diagrams in assets/diagrams/`);
