import fs from 'node:fs';
import path from 'node:path';
import { VISTA_HARDWARE_BOM } from '../src/data/hardwareModel';
import { runDeterministicBenchmarks } from '../src/simulator/benchmarks/evaluator';

const outDeliverables = path.resolve('deliverables');
const outCharts = path.resolve('assets/charts');
fs.mkdirSync(outDeliverables, { recursive: true });
fs.mkdirSync(outCharts, { recursive: true });

const results = runDeterministicBenchmarks(202705, 60);

// 1. VISTA_LIVE_Simulation_Results.csv
const sysHeader = [
  'System',
  'Precision_%',
  'Recall_%',
  'FalsePositiveRate_%',
  'FalseNegativeRate_%',
  'TrackingContinuity_%',
  'DetectionLeadTime_s',
  'CollisionWarningLeadTime_s',
  'AlertLatency_ms',
  'DropoffDetectionSuccess_%',
  'SensorFailureDetection_%',
  'FalseAlertsPerSimMin',
  'AvgSensorCoverage_%',
  'UpdateFrequency_Hz',
  'TP',
  'FP',
  'FN',
  'TN',
].join(',');

const sysRows = results.systems.map((s) =>
  [
    `"${s.systemName}"`,
    s.precision,
    s.recall,
    s.falsePositiveRate,
    s.falseNegativeRate,
    s.trackingContinuity,
    s.detectionLeadTimeSec,
    s.collisionWarningLeadTimeSec,
    s.alertLatencyMs,
    s.dropoffDetectionSuccess,
    s.sensorFailureDetection,
    s.falseAlertsPerMin,
    s.avgSensorCoveragePct,
    s.updateFrequencyHz,
    s.tp,
    s.fp,
    s.fn,
    s.tn,
  ].join(',')
);

fs.writeFileSync(
  path.join(outDeliverables, 'VISTA_LIVE_Simulation_Results.csv'),
  [sysHeader, ...sysRows].join('\n'),
  'utf-8'
);

// 2. VISTA_LIVE_Scenario_Comparison.csv
const scenHeader = [
  'ScenarioID',
  'ScenarioName',
  'FramesEvaluated',
  'VISTA_Precision_%',
  'VISTA_Recall_%',
  'VISTA_MinTTC_s',
  'VISTA_DropoffDetected',
  'VISTA_FaultDetected',
  'VISTA_FalseAlerts',
  'BaselineA_Precision_%',
  'BaselineA_Recall_%',
  'BaselineB_Precision_%',
  'BaselineB_Recall_%',
].join(',');

const scenRows = results.scenarioRows.map((r) =>
  [
    r.scenarioId,
    `"${r.scenarioName}"`,
    r.framesEvaluated,
    r.vistaPrecision,
    r.vistaRecall,
    r.vistaMinTtcSec ?? 'N/A',
    r.vistaDropoffDetected,
    r.vistaFaultDetected,
    r.vistaFalseAlerts,
    r.baselineAPrecision,
    r.baselineARecall,
    r.baselineBPrecision,
    r.baselineBRecall,
  ].join(',')
);

fs.writeFileSync(
  path.join(outDeliverables, 'VISTA_LIVE_Scenario_Comparison.csv'),
  [scenHeader, ...scenRows].join('\n'),
  'utf-8'
);

// 3. VISTA_LIVE_BOM.csv
const bomHeader =
  'Component,Suggested Model/Class,Quantity,Estimated Unit Cost (INR),Estimated Total Cost (INR),Purpose,Source/Pricing Assumption,Status';
const bomRows = VISTA_HARDWARE_BOM.map((b) =>
  [
    `"${b.component}"`,
    `"${b.suggestedModel}"`,
    b.quantity,
    b.unitCostInr,
    b.totalCostInr,
    `"${b.purpose}"`,
    `"${b.pricingAssumption}"`,
    `"${b.status}"`,
  ].join(',')
);

fs.writeFileSync(
  path.join(outDeliverables, 'VISTA_LIVE_BOM.csv'),
  [bomHeader, ...bomRows].join('\n'),
  'utf-8'
);

// 4. SVG Bar Chart for Benchmark Comparison
const [baseA, baseB, vista] = results.systems;
const chartSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 420" width="840" height="420">
  <rect width="840" height="420" fill="#070d1a"/>
  <text x="30" y="36" fill="#e2e8f0" font-family="Inter, sans-serif" font-size="18" font-weight="700">VISTA LIVE vs Baseline A &amp; B — Simulation Benchmark (Seed ${results.seed})</text>
  <text x="30" y="56" fill="#94a3b8" font-family="Inter, sans-serif" font-size="12">Measured across 10 deterministic scenarios (${results.framesPerScenario} frames each, 10 Hz)</text>
  ${[0, 25, 50, 75, 100]
    .map((v) => {
      const y = 340 - v * 2.4;
      return `<line x1="70" y1="${y}" x2="800" y2="${y}" stroke="#1e293b" stroke-width="1"/><text x="35" y="${y + 4}" fill="#94a3b8" font-family="monospace" font-size="11">${v}%</text>`;
    })
    .join('\n  ')}
  ${[
    { label: 'Precision', vals: [baseA.precision, baseB.precision, vista.precision], x: 110 },
    { label: 'Recall', vals: [baseA.recall, baseB.recall, vista.recall], x: 280 },
    { label: 'Drop-Off Det.', vals: [baseA.dropoffDetectionSuccess, baseB.dropoffDetectionSuccess, vista.dropoffDetectionSuccess], x: 450 },
    { label: 'Fault Detect', vals: [baseA.sensorFailureDetection, baseB.sensorFailureDetection, vista.sensorFailureDetection], x: 620 },
  ]
    .map((g) => {
      const colors = ['#64748b', '#f59e0b', '#22d3ee'];
      const bars = g.vals
        .map((val, i) => {
          const h = val * 2.4;
          const bx = g.x + i * 38;
          const by = 340 - h;
          return `<rect x="${bx}" y="${by}" width="30" height="${h}" fill="${colors[i]}" rx="3"/><text x="${bx + 15}" y="${by - 6}" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">${val}%</text>`;
        })
        .join('');
      return `${bars}<text x="${g.x + 52}" y="365" text-anchor="middle" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="12" font-weight="600">${g.label}</text>`;
    })
    .join('\n  ')}
  <rect x="220" y="388" width="12" height="12" fill="#64748b" rx="2"/><text x="238" y="398" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="11">Baseline A (Front Only)</text>
  <rect x="395" y="388" width="12" height="12" fill="#f59e0b" rx="2"/><text x="413" y="398" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="11">Baseline B (Multi-Threshold)</text>
  <rect x="595" y="388" width="12" height="12" fill="#22d3ee" rx="2"/><text x="613" y="398" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="11">VISTA LIVE (Proposed)</text>
</svg>`;

fs.writeFileSync(path.join(outCharts, 'benchmark_comparison.svg'), chartSvg, 'utf-8');

console.log('=== VISTA LIVE BENCHMARK SUMMARY ===');
console.log(JSON.stringify(results.systems, null, 2));
console.log('Exported CSVs to deliverables/ and chart to assets/charts/benchmark_comparison.svg');
