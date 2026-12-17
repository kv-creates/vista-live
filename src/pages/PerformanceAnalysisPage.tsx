import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, PlayCircle } from 'lucide-react';
import { runDeterministicBenchmarks } from '../simulator/benchmarks/evaluator';

export const PerformanceAnalysisPage: React.FC = () => {
  const [seed, setSeed] = useState(202705);
  const [frames, setFrames] = useState(60);
  const [runCounter, setRunCounter] = useState(0);

  const results = useMemo(
    () => runDeterministicBenchmarks(seed, frames),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed, frames, runCounter]
  );

  const vista = results.systems[2];

  const chartData = results.systems.map((s) => ({
    name: s.systemName
      .replace(' (Proposed)', '')
      .replace(' (Front Distance Only)', ' (Front)')
      .replace(' (Multi-Sensor Threshold)', ' (Multi)'),
    Precision: s.precision,
    Recall: s.recall,
    DropOff: s.dropoffDetectionSuccess,
    FaultDetect: s.sensorFailureDetection,
  }));

  const exportCsv = () => {
    const header = [
      'System',
      'Precision_%',
      'Recall_%',
      'FPR_%',
      'FNR_%',
      'TrackingContinuity_%',
      'DetectionLeadTime_s',
      'CollisionWarningLeadTime_s',
      'AlertLatency_ms',
      'DropoffSuccess_%',
      'SensorFaultDetect_%',
      'FalseAlertsPerMin',
      'AvgSensorCoverage_%',
      'UpdateFreq_Hz',
    ].join(',');
    const rows = results.systems.map((s) =>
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
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VISTA_LIVE_Simulation_Results_seed_${seed}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="vl-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#79C8CE]" />
            <h2 className="text-sm font-semibold text-[#F1F1EC]">
              Deterministic Simulation Benchmark Suite (10 Scenarios)
            </h2>
          </div>
          <p className="text-xs text-[#A7B0B2] mt-0.5">
            Measured simulation results against known ground truth. Real-world hardware remains unvalidated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="text-[#A7B0B2]">
            Seed:
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(parseInt(e.target.value || '202705', 10))}
              className="ml-1.5 w-24 bg-[#111518] border border-white/10 rounded px-2 py-1 font-mono text-[#F1F1EC]"
            />
          </label>
          <label className="text-[#A7B0B2]">
            Frames:
            <input
              type="number"
              min={20}
              max={150}
              value={frames}
              onChange={(e) => setFrames(parseInt(e.target.value || '60', 10))}
              className="ml-1.5 w-16 bg-[#111518] border border-white/10 rounded px-2 py-1 font-mono text-[#F1F1EC]"
            />
          </label>
          <button
            onClick={() => setRunCounter((c) => c + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#62B8AB] hover:bg-[#79C8CE] text-[#111518] font-semibold transition"
          >
            <PlayCircle className="w-3.5 h-3.5" /> Re-Run
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111518] border border-white/10 text-[#F1F1EC] hover:border-[#79C8CE]/50 transition"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 vl-surface rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2] mb-3">
            Baseline A vs Baseline B vs VISTA LIVE (%)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2C363C" />
                <XAxis dataKey="name" stroke="#A7B0B2" fontSize={11} />
                <YAxis stroke="#A7B0B2" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#1B2226', borderColor: '#2C363C', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Precision" fill="#79C8CE" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Recall" fill="#8DBA9C" radius={[3, 3, 0, 0]} />
                <Bar dataKey="DropOff" fill="#E7B76A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="FaultDetect" fill="#62B8AB" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 vl-surface rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2] mb-3">
            Confusion Matrix (VISTA LIVE)
          </h3>
          <div className="grid grid-cols-2 gap-2 text-center font-mono text-xs">
            <div className="bg-[#8DBA9C]/10 border border-[#8DBA9C]/35 rounded-lg p-3">
              <div className="text-[10px] text-[#8DBA9C]">TRUE POSITIVE</div>
              <div className="text-xl font-bold text-[#F1F1EC] mt-1">{vista.tp}</div>
            </div>
            <div className="bg-[#E7B76A]/10 border border-[#E7B76A]/35 rounded-lg p-3">
              <div className="text-[10px] text-[#E7B76A]">FALSE POSITIVE</div>
              <div className="text-xl font-bold text-[#F1F1EC] mt-1">{vista.fp}</div>
            </div>
            <div className="bg-[#E47771]/10 border border-[#E47771]/35 rounded-lg p-3">
              <div className="text-[10px] text-[#E47771]">FALSE NEGATIVE</div>
              <div className="text-xl font-bold text-[#F1F1EC] mt-1">{vista.fn}</div>
            </div>
            <div className="bg-[#111518] border border-white/10 rounded-lg p-3">
              <div className="text-[10px] text-[#A7B0B2]">TRUE NEGATIVE</div>
              <div className="text-xl font-bold text-[#F1F1EC] mt-1">{vista.tn}</div>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-[#A7B0B2] space-y-1 font-mono">
            <div>Tracking Continuity: <span className="text-[#79C8CE]">{vista.trackingContinuity}%</span></div>
            <div>Avg Cycle Latency: <span className="text-[#79C8CE]">{vista.alertLatencyMs} ms</span></div>
            <div>False Alerts / Min: <span className="text-[#79C8CE]">{vista.falseAlertsPerMin}</span></div>
          </div>
        </div>
      </div>

      <div className="vl-surface rounded-xl p-4 overflow-x-auto">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2] mb-3">
          13-Metric Comparison (Seed {results.seed})
        </h3>
        <table className="w-full text-xs text-left font-mono">
          <thead className="text-[10px] uppercase text-[#A7B0B2] border-b border-white/10">
            <tr>
              <th className="py-2 pr-3">System</th>
              <th className="py-2 pr-2">Prec%</th>
              <th className="py-2 pr-2">Rec%</th>
              <th className="py-2 pr-2">FPR%</th>
              <th className="py-2 pr-2">FNR%</th>
              <th className="py-2 pr-2">Track%</th>
              <th className="py-2 pr-2">Det Lead</th>
              <th className="py-2 pr-2">TTC Lead</th>
              <th className="py-2 pr-2">Latency</th>
              <th className="py-2 pr-2">DropOff%</th>
              <th className="py-2 pr-2">Fault%</th>
              <th className="py-2">Cov%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {results.systems.map((s) => (
              <tr key={s.systemName}>
                <td className="py-2 pr-3 font-sans font-semibold text-[#F1F1EC]">{s.systemName}</td>
                <td className="py-2 pr-2 text-[#79C8CE]">{s.precision}%</td>
                <td className="py-2 pr-2 text-[#8DBA9C]">{s.recall}%</td>
                <td className="py-2 pr-2 text-[#E7B76A]">{s.falsePositiveRate}%</td>
                <td className="py-2 pr-2 text-[#E47771]">{s.falseNegativeRate}%</td>
                <td className="py-2 pr-2">{s.trackingContinuity}%</td>
                <td className="py-2 pr-2">{s.detectionLeadTimeSec}s</td>
                <td className="py-2 pr-2">{s.collisionWarningLeadTimeSec}s</td>
                <td className="py-2 pr-2">{s.alertLatencyMs}ms</td>
                <td className="py-2 pr-2">{s.dropoffDetectionSuccess}%</td>
                <td className="py-2 pr-2">{s.sensorFailureDetection}%</td>
                <td className="py-2">{s.avgSensorCoveragePct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
