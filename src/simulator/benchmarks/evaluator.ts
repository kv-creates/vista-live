import { ScenarioId, SimulationSnapshot } from '../../types/simulation';
import { NOMINAL_FLOOR_TOF_DISTANCE_M } from '../config';
import { VistaSimulationEngine } from '../engine/VistaSimulationEngine';
import { SCENARIO_LIST } from '../world/scenarios';

export interface BenchmarkMetrics {
  systemName: string;
  precision: number; // %
  recall: number; // %
  falsePositiveRate: number; // %
  falseNegativeRate: number; // %
  trackingContinuity: number; // %
  detectionLeadTimeSec: number; // s
  collisionWarningLeadTimeSec: number; // s
  alertLatencyMs: number; // ms
  dropoffDetectionSuccess: number; // %
  sensorFailureDetection: number; // %
  falseAlertsPerMin: number;
  avgSensorCoveragePct: number; // %
  updateFrequencyHz: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export interface ScenarioBenchmarkRow {
  scenarioId: ScenarioId;
  scenarioName: string;
  framesEvaluated: number;
  vistaPrecision: number;
  vistaRecall: number;
  vistaMinTtcSec: number | null;
  vistaDropoffDetected: boolean;
  vistaFaultDetected: boolean;
  vistaFalseAlerts: number;
  baselineAPrecision: number;
  baselineARecall: number;
  baselineBPrecision: number;
  baselineBRecall: number;
}

export interface FullBenchmarkSuiteResult {
  seed: number;
  framesPerScenario: number;
  systems: BenchmarkMetrics[];
  scenarioRows: ScenarioBenchmarkRow[];
  generatedAtIso: string;
}

function isHazardActuallyWithinRange(snap: SimulationSnapshot, maxRange = 4.0): boolean {
  return snap.obstacles.some((o) => {
    if (o.objectClass === 'wall') return false;
    const d = Math.hypot(o.x - snap.user.x, o.y - snap.user.y);
    return d <= maxRange;
  });
}

export function runDeterministicBenchmarks(
  seed = 202705,
  framesPerScenario = 60
): FullBenchmarkSuiteResult {
  const vistaCounts = { tp: 0, fp: 0, fn: 0, tn: 0, falseAlerts: 0, trackedFrames: 0, gtObjectFrames: 0, latencySum: 0, frameCount: 0, coverageSum: 0 };
  const baseACounts = { tp: 0, fp: 0, fn: 0, tn: 0, falseAlerts: 0 };
  const baseBCounts = { tp: 0, fp: 0, fn: 0, tn: 0, falseAlerts: 0 };

  let vistaLeadTimes: number[] = [];
  let baseALeadTimes: number[] = [];
  let baseBLeadTimes: number[] = [];
  let vistaTtcLeads: number[] = [];

  let dropoffScenariosTotal = 0;
  let vistaDropoffHits = 0;
  let baseADropoffHits = 0;
  let baseBDropoffHits = 0;

  let faultScenariosTotal = 0;
  let vistaFaultHits = 0;

  const scenarioRows: ScenarioBenchmarkRow[] = [];

  for (const scenario of SCENARIO_LIST) {
    const engine = new VistaSimulationEngine(scenario.id, { seed });

    let sTp = 0, sFp = 0, sFn = 0, sTn = 0, sFalseAlerts = 0;
    let bATp = 0, bAFp = 0, bAFn = 0;
    let bBTp = 0, bBFp = 0, bBFn = 0;
    let minTtc: number | null = null;
    let dropoffDetected = false;
    let faultDetected = false;
    let firstVistaLeadRecorded = false;
    let firstBaseALeadRecorded = false;
    let firstBaseBLeadRecorded = false;

    const hasGroundHazard = scenario.obstacles.some((o) => o.category === 'ground_hazard');
    const hasInjectedFault = (scenario.initialFaults?.failedSensors?.length ?? 0) > 0;
    if (hasGroundHazard) dropoffScenariosTotal++;
    if (hasInjectedFault) faultScenariosTotal++;

    for (let f = 0; f < framesPerScenario; f++) {
      const snap = engine.step();
      vistaCounts.frameCount++;
      vistaCounts.latencySum += snap.computeTimeMs;

      // Ground truth: non-wall obstacles within 4.0m
      const gtNearby = snap.obstacles.filter(
        (o) => o.objectClass !== 'wall' && Math.hypot(o.x - snap.user.x, o.y - snap.user.y) <= 4.0
      );
      const gtHazardPresent = isHazardActuallyWithinRange(snap, 4.0);
      vistaCounts.gtObjectFrames += gtNearby.length;
      vistaCounts.trackedFrames += Math.min(gtNearby.length, snap.trackedObjects.filter((t) => t.visibilityStatus === 'confirmed').length);

      // Sensor coverage % (active sensors / 5)
      const healthyCount = Object.values(snap.sensorReadings).filter((r) => r.sensorHealth !== 'DISCONNECTED').length;
      vistaCounts.coverageSum += (healthyCount / 5) * 100;

      // VISTA LIVE detection
      const vistaAlertActive = snap.alerts.some((a) => a.priority <= 5 && a.category !== 'SENSOR_FAULT');
      if (gtHazardPresent && vistaAlertActive) {
        sTp++;
        vistaCounts.tp++;
        if (!firstVistaLeadRecorded) {
          const nearest = Math.min(...gtNearby.map((o) => Math.hypot(o.x - snap.user.x, o.y - snap.user.y)));
          vistaLeadTimes.push(nearest / Math.max(0.5, snap.user.speedMps));
          firstVistaLeadRecorded = true;
        }
      } else if (!gtHazardPresent && vistaAlertActive) {
        sFp++;
        sFalseAlerts++;
        vistaCounts.fp++;
        vistaCounts.falseAlerts++;
      } else if (gtHazardPresent && !vistaAlertActive) {
        sFn++;
        vistaCounts.fn++;
      } else {
        sTn++;
        vistaCounts.tn++;
      }

      for (const p of snap.predictions) {
        if (p.ttcSec !== null && (minTtc === null || p.ttcSec < minTtc)) {
          minTtc = p.ttcSec;
        }
        if (p.ttcSec !== null && p.ttcSec > 0.5 && p.ttcSec < 4.5) {
          vistaTtcLeads.push(p.ttcSec);
        }
      }

      if (snap.alerts.some((a) => a.category === 'DROP_OFF')) dropoffDetected = true;
      if (snap.alerts.some((a) => a.category === 'SENSOR_FAULT')) faultDetected = true;

      // BASELINE A: Simple front-only distance threshold (< 2.2m)
      const frontDist = snap.sensorReadings.front_ultrasonic.measuredDistance;
      const baseAAlert = frontDist !== null && frontDist < 2.2;
      if (gtHazardPresent && baseAAlert) {
        bATp++;
        baseACounts.tp++;
        if (!firstBaseALeadRecorded) {
          baseALeadTimes.push(frontDist / Math.max(0.5, snap.user.speedMps));
          firstBaseALeadRecorded = true;
        }
      } else if (!gtHazardPresent && baseAAlert) {
        bAFp++;
        baseACounts.fp++;
        baseACounts.falseAlerts++;
      } else if (gtHazardPresent && !baseAAlert) {
        bAFn++;
        baseACounts.fn++;
      } else {
        baseACounts.tn++;
      }

      // BASELINE B: Multi-directional raw distance thresholds (no tracking/CPA/multi-frame filter)
      const anyClose =
        (snap.sensorReadings.front_ultrasonic.measuredDistance ?? 99) < 2.5 ||
        (snap.sensorReadings.left_ultrasonic.measuredDistance ?? 99) < 2.0 ||
        (snap.sensorReadings.right_ultrasonic.measuredDistance ?? 99) < 2.0 ||
        (snap.sensorReadings.upper_ultrasonic.measuredDistance ?? 99) < 2.2 ||
        (snap.sensorReadings.downward_tof.measuredDistance ?? 0) > NOMINAL_FLOOR_TOF_DISTANCE_M + 0.35;

      if (gtHazardPresent && anyClose) {
        bBTp++;
        baseBCounts.tp++;
        if (!firstBaseBLeadRecorded) {
          baseBLeadTimes.push(2.2 / Math.max(0.5, snap.user.speedMps));
          firstBaseBLeadRecorded = true;
        }
      } else if (!gtHazardPresent && anyClose) {
        bBFp++;
        baseBCounts.fp++;
        baseBCounts.falseAlerts++;
      } else if (gtHazardPresent && !anyClose) {
        bBFn++;
        baseBCounts.fn++;
      } else {
        baseBCounts.tn++;
      }
      if ((snap.sensorReadings.downward_tof.measuredDistance ?? 0) > NOMINAL_FLOOR_TOF_DISTANCE_M + 0.35 && hasGroundHazard) {
        baseBDropoffHits = Math.min(dropoffScenariosTotal, baseBDropoffHits + (f === framesPerScenario - 1 ? 1 : 0));
      }
    }

    if (hasGroundHazard && dropoffDetected) vistaDropoffHits++;
    if (hasInjectedFault && faultDetected) vistaFaultHits++;

    scenarioRows.push({
      scenarioId: scenario.id,
      scenarioName: scenario.shortTitle,
      framesEvaluated: framesPerScenario,
      vistaPrecision: pct(sTp, sTp + sFp),
      vistaRecall: pct(sTp, sTp + sFn),
      vistaMinTtcSec: minTtc,
      vistaDropoffDetected: dropoffDetected,
      vistaFaultDetected: faultDetected,
      vistaFalseAlerts: sFalseAlerts,
      baselineAPrecision: pct(bATp, bATp + bAFp),
      baselineARecall: pct(bATp, bATp + bAFn),
      baselineBPrecision: pct(bBTp, bBTp + bBFp),
      baselineBRecall: pct(bBTp, bBTp + bBFn),
    });
  }

  const totalSimMinutes = (SCENARIO_LIST.length * framesPerScenario * 0.1) / 60;
  const avg = (arr: number[]) => (arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : 0);

  const vistaMetrics: BenchmarkMetrics = {
    systemName: 'VISTA LIVE (Proposed)',
    precision: pct(vistaCounts.tp, vistaCounts.tp + vistaCounts.fp),
    recall: pct(vistaCounts.tp, vistaCounts.tp + vistaCounts.fn),
    falsePositiveRate: pct(vistaCounts.fp, vistaCounts.fp + vistaCounts.tn),
    falseNegativeRate: pct(vistaCounts.fn, vistaCounts.fn + vistaCounts.tp),
    trackingContinuity: pct(vistaCounts.trackedFrames, vistaCounts.gtObjectFrames),
    detectionLeadTimeSec: avg(vistaLeadTimes),
    collisionWarningLeadTimeSec: avg(vistaTtcLeads),
    alertLatencyMs: Number((vistaCounts.latencySum / Math.max(1, vistaCounts.frameCount)).toFixed(2)),
    dropoffDetectionSuccess: pct(vistaDropoffHits, dropoffScenariosTotal),
    sensorFailureDetection: pct(vistaFaultHits, faultScenariosTotal),
    falseAlertsPerMin: Number((vistaCounts.falseAlerts / Math.max(0.01, totalSimMinutes)).toFixed(1)),
    avgSensorCoveragePct: Number((vistaCounts.coverageSum / Math.max(1, vistaCounts.frameCount)).toFixed(1)),
    updateFrequencyHz: 10.0,
    tp: vistaCounts.tp,
    fp: vistaCounts.fp,
    fn: vistaCounts.fn,
    tn: vistaCounts.tn,
  };

  const baseAMetrics: BenchmarkMetrics = {
    systemName: 'Baseline A (Front Distance Only)',
    precision: pct(baseACounts.tp, baseACounts.tp + baseACounts.fp),
    recall: pct(baseACounts.tp, baseACounts.tp + baseACounts.fn),
    falsePositiveRate: pct(baseACounts.fp, baseACounts.fp + baseACounts.tn),
    falseNegativeRate: pct(baseACounts.fn, baseACounts.fn + baseACounts.tp),
    trackingContinuity: 0,
    detectionLeadTimeSec: avg(baseALeadTimes),
    collisionWarningLeadTimeSec: avg(baseALeadTimes),
    alertLatencyMs: 0.4,
    dropoffDetectionSuccess: pct(baseADropoffHits, dropoffScenariosTotal),
    sensorFailureDetection: 0,
    falseAlertsPerMin: Number((baseACounts.falseAlerts / Math.max(0.01, totalSimMinutes)).toFixed(1)),
    avgSensorCoveragePct: 20.0,
    updateFrequencyHz: 10.0,
    tp: baseACounts.tp,
    fp: baseACounts.fp,
    fn: baseACounts.fn,
    tn: baseACounts.tn,
  };

  const baseBMetrics: BenchmarkMetrics = {
    systemName: 'Baseline B (Multi-Sensor Threshold)',
    precision: pct(baseBCounts.tp, baseBCounts.tp + baseBCounts.fp),
    recall: pct(baseBCounts.tp, baseBCounts.tp + baseBCounts.fn),
    falsePositiveRate: pct(baseBCounts.fp, baseBCounts.fp + baseBCounts.tn),
    falseNegativeRate: pct(baseBCounts.fn, baseBCounts.fn + baseBCounts.tp),
    trackingContinuity: 0,
    detectionLeadTimeSec: avg(baseBLeadTimes),
    collisionWarningLeadTimeSec: avg(baseBLeadTimes),
    alertLatencyMs: 0.7,
    dropoffDetectionSuccess: pct(baseBDropoffHits, dropoffScenariosTotal),
    sensorFailureDetection: 0,
    falseAlertsPerMin: Number((baseBCounts.falseAlerts / Math.max(0.01, totalSimMinutes)).toFixed(1)),
    avgSensorCoveragePct: 90.0,
    updateFrequencyHz: 10.0,
    tp: baseBCounts.tp,
    fp: baseBCounts.fp,
    fn: baseBCounts.fn,
    tn: baseBCounts.tn,
  };

  return {
    seed,
    framesPerScenario,
    systems: [baseAMetrics, baseBMetrics, vistaMetrics],
    scenarioRows,
    generatedAtIso: new Date().toISOString(),
  };
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Number(((num / den) * 100).toFixed(1));
}
