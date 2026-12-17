import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { BATTERY_MODEL, VISTA_HARDWARE_BOM } from '../src/data/hardwareModel';
import { runDeterministicBenchmarks } from '../src/simulator/benchmarks/evaluator';

const outDir = path.resolve('deliverables');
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

const reportMd = `# VISTA LIVE — Technical Report
**OVERCLOCK 2027 | Domain 5: Healthcare & Assistive Technology | PS-02**

> *"Don't just detect obstacles. Understand the environment. Predict the danger. Guide the user."*

## 1. Executive Summary & Project Scope
**VISTA LIVE** (*Vision Intelligence, Spatial Tracking and Assistance*) is an offline-first, uncertainty-aware predictive mobility simulation designed to complement a conventional white cane for visually impaired students, working professionals, and elderly users.

**Round 1 Scope Statement**: This submission is a mathematically modelled software simulation. No physical hardware has been manufactured, the camera layer is a synthetic edge-AI detector abstraction (not real YOLO inference), and real-world trials with visually impaired participants remain unvalidated.

## 2. Five Central Intellectual Contributions
1. **Temporal Scene Intelligence**: Alpha-beta (Kalman-style) constant-velocity tracking preserves object IDs, positions, velocities, and confidence across frames.
2. **Predictive Collision Intelligence**: 2D Closest Point of Approach (CPA) and Time-to-Collision (TTC) evaluate crossing, approaching, and stationary hazards against the user's projected walking corridor.
3. **Cross-Modal Hazard Verification**: Confidence-weighted fusion of synthetic camera, 4x ultrasonic (front, left, right, upper), downward ToF, and 6-axis IMU. Disagreements (e.g., transparent glass) are preserved rather than averaged away.
4. **Predictive Walkable-Space Assessment**: Evaluates Left, Center, and Right corridors with explicit \`CLEAR\` / \`BLOCKED\` / \`UNKNOWN\` states and conservative guidance.
5. **Safety-Prioritized Communication**: 7-tier risk arbitration ensures drop-offs (P1) and imminent collisions (P2/P3) always preempt indoor navigation cues (P6).

## 3. Measured Simulation Benchmark Results (Seed: ${results.seed})
| System | Precision | Recall | FPR | FNR | Drop-Off | Fault Detect | Avg Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ${baseA.systemName} | ${baseA.precision}% | ${baseA.recall}% | ${baseA.falsePositiveRate}% | ${baseA.falseNegativeRate}% | ${baseA.dropoffDetectionSuccess}% | ${baseA.sensorFailureDetection}% | ${baseA.alertLatencyMs} ms |
| ${baseB.systemName} | ${baseB.precision}% | ${baseB.recall}% | ${baseB.falsePositiveRate}% | ${baseB.falseNegativeRate}% | ${baseB.dropoffDetectionSuccess}% | ${baseB.sensorFailureDetection}% | ${baseB.alertLatencyMs} ms |
| **${vista.systemName}** | **${vista.precision}%** | **${vista.recall}%** | **${vista.falsePositiveRate}%** | **${vista.falseNegativeRate}%** | **${vista.dropoffDetectionSuccess}%** | **${vista.sensorFailureDetection}%** | **${vista.alertLatencyMs} ms** |

## 4. Proposed Future Hardware & Cost Model (Indicative INR)
- **Standalone Essential BOM Estimate**: **INR ${totalEssentialInr.toLocaleString('en-IN')}** (Raspberry Pi 5 + ESP32-S3 + 4x Ultrasonic + VL53L1X ToF + IMU + 120° Camera + Dual Haptics + BLE/NFC + 10,000 mAh Pack).
- **Smartphone-Offload Pathway**: **~INR ${(totalEssentialInr - 7200).toLocaleString('en-IN')}** by offloading vision/fusion to the user's existing Android smartphone.
- **Battery Runtime Model**: ${BATTERY_MODEL.usableEnergyWh} Wh usable energy / ${BATTERY_MODEL.totalAvgPowerW} W avg load = **${BATTERY_MODEL.estimatedRuntimeHours} hours** (standalone); **${BATTERY_MODEL.smartphoneOffloadRuntimeHours} hours** (sensor pod only).

## 5. Limitations & Future Pathway
- Physical prototype fabrication, environmental weatherproofing, and formal Orientation & Mobility (O&M) user studies with visually impaired participants are planned for subsequent rounds.
`;

fs.writeFileSync(path.join(outDir, 'VISTA_LIVE_Technical_Report.md'), reportMd, 'utf-8');

function buildHtmlDoc(title: string, bodyHtml: string): string {
  return `<!doctype html>
  <html><head><meta charset="utf-8"/>
  <title>${title}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0f172a; margin: 36px 44px; line-height: 1.5; font-size: 12.5px; }
    h1 { font-size: 22px; color: #0c4a6e; border-bottom: 2px solid #0284c7; padding-bottom: 6px; margin-bottom: 8px; }
    h2 { font-size: 15px; color: #0369a1; margin-top: 20px; margin-bottom: 6px; }
    .meta { font-size: 11px; color: #475569; margin-bottom: 16px; }
    .callout { background: #f0f9ff; border-left: 4px solid #0284c7; padding: 10px 14px; margin: 12px 0; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #0f172a; color: #f8fafc; }
    tr:nth-child(even) { background: #f8fafc; }
  </style></head><body>${bodyHtml}</body></html>`;
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const techHtml = buildHtmlDoc(
    'VISTA LIVE — Technical Report',
    `
    <h1>VISTA LIVE — Technical Report</h1>
    <div class="meta">OVERCLOCK 2027 | Domain 5: Healthcare &amp; Assistive Technology | PS-02 | Round 1 Ideation &amp; Simulation</div>
    <div class="callout"><strong>Scope &amp; Honesty Statement:</strong> This Round 1 submission is a deterministic software simulation. No physical hardware is manufactured, camera detections are synthetic abstractions, and real-world human trials remain unvalidated. VISTA LIVE complements—never replaces—a conventional white cane.</div>
    <h2>1. System Architecture &amp; Pipeline</h2>
    <p>VISTA LIVE executes a 10-stage perception-to-prediction loop at 10 Hz: Environment Capture (4x Ultrasonic, Downward ToF, Wide-Angle Camera, 6-Axis IMU) &rarr; Object Recognition &rarr; Kalman-style Object Tracking &rarr; Distance Estimation &rarr; Local Semantic Occupancy Model &rarr; 2D CPA/TTC Prediction &rarr; 7-Tier Risk Arbitration &rarr; Walkable-Space Assessment &rarr; Dual-Motor Haptic &amp; Audio Guidance &rarr; Continuous Update.</p>
    <h2>2. Measured Simulation Results (Seed ${results.seed}, 10 Scenarios &times; ${results.framesPerScenario} Frames)</h2>
    <table>
      <thead><tr><th>System</th><th>Precision</th><th>Recall</th><th>FPR</th><th>FNR</th><th>Drop-Off</th><th>Fault Detect</th><th>Latency</th></tr></thead>
      <tbody>
        ${results.systems
          .map(
            (s) =>
              `<tr><td>${s.systemName}</td><td>${s.precision}%</td><td>${s.recall}%</td><td>${s.falsePositiveRate}%</td><td>${s.falseNegativeRate}%</td><td>${s.dropoffDetectionSuccess}%</td><td>${s.sensorFailureDetection}%</td><td>${s.alertLatencyMs} ms</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
    <h2>3. Per-Scenario Verification Summary</h2>
    <table>
      <thead><tr><th>Scenario</th><th>VISTA Prec</th><th>VISTA Rec</th><th>Min TTC</th><th>Drop-Off</th><th>Fault</th></tr></thead>
      <tbody>
        ${results.scenarioRows
          .map(
            (r) =>
              `<tr><td>${r.scenarioName}</td><td>${r.vistaPrecision}%</td><td>${r.vistaRecall}%</td><td>${r.vistaMinTtcSec ?? '—'}s</td><td>${r.vistaDropoffDetected ? 'YES' : '—'}</td><td>${r.vistaFaultDetected ? 'YES' : '—'}</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
    <h2>4. Indicative Hardware BOM &amp; Battery Model</h2>
    <p>Standalone Essential BOM Estimate: <strong>INR ${totalEssentialInr.toLocaleString('en-IN')}</strong> (indicative estimates, not supplier quotes). Smartphone-offload variant reduces BOM to <strong>~INR ${(totalEssentialInr - 7200).toLocaleString('en-IN')}</strong>. Estimated runtime with 10,000 mAh (28.31 Wh usable) battery: <strong>${BATTERY_MODEL.estimatedRuntimeHours} hrs</strong> standalone / <strong>${BATTERY_MODEL.smartphoneOffloadRuntimeHours} hrs</strong> sensor-pod only.</p>
    `
  );

  const execHtml = buildHtmlDoc(
    'VISTA LIVE — Executive Summary',
    `
    <h1>VISTA LIVE — Executive Summary</h1>
    <div class="meta">Vision Intelligence, Spatial Tracking and Assistance | OVERCLOCK 2027 · Domain 5 · PS-02</div>
    <p><strong>Tagline:</strong> <em>"Don't just detect obstacles. Understand the environment. Predict the danger. Guide the user."</em></p>
    <h2>The Problem</h2>
    <p>Conventional white canes excel at immediate ground-level tactile feedback but cannot detect head-level overhangs, predict moving pedestrian trajectories, or provide indoor landmark identity. Basic ultrasonic beepers treat missing echoes as safe and flood users with unprioritized alerts.</p>
    <h2>The VISTA LIVE Solution</h2>
    <p>An offline-first assistive mobility architecture combining 5-direction sensing (Front/Left/Right/Upper Ultrasonic + Downward ToF), IMU orientation, synthetic edge-AI vision, Kalman-style tracking, 2D CPA/TTC collision prediction, explicit <code>CLEAR / BLOCKED / UNKNOWN</code> occupancy states, and 7-tier safety-prioritized haptic/audio cues.</p>
    <h2>Key Simulation Findings (Seed ${results.seed})</h2>
    <ul>
      <li><strong>Recall</strong>: ${vista.recall}% (vs ${baseA.recall}% Front-Only Baseline A and ${baseB.recall}% Multi-Threshold Baseline B)</li>
      <li><strong>Drop-Off &amp; Sensor Fault Detection</strong>: ${vista.dropoffDetectionSuccess}% and ${vista.sensorFailureDetection}% respectively</li>
      <li><strong>Detection Lead Time</strong>: ${vista.detectionLeadTimeSec}s average</li>
      <li><strong>Affordability Pathway</strong>: ~INR ${totalEssentialInr.toLocaleString('en-IN')} standalone / ~INR ${(totalEssentialInr - 7200).toLocaleString('en-IN')} smartphone-offload</li>
    </ul>
    <div class="callout"><strong>Validation Note:</strong> All metrics are measured from deterministic simulation. Physical prototyping and O&amp;M specialist user trials are planned next.</div>
    `
  );

  const page = await browser.newPage();
  await page.setContent(techHtml, { waitUntil: 'load' });
  await page.pdf({ path: path.join(outDir, 'VISTA_LIVE_Technical_Report.pdf'), format: 'A4', printBackground: true });

  await page.setContent(execHtml, { waitUntil: 'load' });
  await page.pdf({ path: path.join(outDir, 'VISTA_LIVE_Executive_Summary.pdf'), format: 'A4', printBackground: true });

  await browser.close();
  console.log('Generated Technical Report (MD + PDF) and Executive Summary (PDF) in deliverables/');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
