import React from 'react';
import { Crosshair, GitBranch, ShieldCheck } from 'lucide-react';
import { VistaWorldCanvas } from '../scene3d/VistaWorldCanvas';
import { DEFAULT_LAYERS_WORLD } from '../scene3d/coords';
import { SimulationSnapshot } from '../types/simulation';

interface Props {
  snapshot: SimulationSnapshot;
}

export const PredictiveIntelligencePage: React.FC<Props> = ({ snapshot }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 3D Trajectory & CPA Visualization */}
        <div className="lg:col-span-7 vl-surface rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-medium text-[#F1F1EC] flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-[#79C8CE]" /> 3D Trajectory & CPA Prediction
            </span>
            <span className="font-mono text-[#A7B0B2]">
              Tracks: {snapshot.trackedObjects.length}
            </span>
          </div>
          <div className="h-[360px] bg-[#111518]">
            <VistaWorldCanvas
              snapshot={snapshot}
              viewMode="perception"
              layers={{
                ...DEFAULT_LAYERS_WORLD,
                predictedTrajectories: true,
                objectTracking: true,
                occupancyMap: false,
              }}
              followUser={true}
              resetSignal={0}
            />
          </div>
        </div>

        {/* 7-Tier Priority Queue */}
        <div className="lg:col-span-5 vl-surface rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-[#62B8AB]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
              7-Tier Safety Priority Arbitration
            </h2>
          </div>
          <div className="space-y-2 max-h-[310px] overflow-y-auto pr-1">
            {snapshot.alerts.map((a, idx) => (
              <div
                key={`${a.id}-${idx}`}
                className={`p-2.5 rounded-lg border text-xs ${
                  idx === 0
                    ? 'bg-[#62B8AB]/10 border-[#62B8AB]/40'
                    : 'bg-[#111518] border-white/5'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11px] mb-0.5">
                  <span style={{ color: a.priority <= 2 ? '#E47771' : a.priority <= 4 ? '#E7B76A' : '#79C8CE' }}>
                    P{a.priority} · {a.category}
                  </span>
                  <span className="text-[#A7B0B2]">{Math.round(a.confidence * 100)}%</span>
                </div>
                <div className="text-[#F1F1EC]">{a.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tracked Objects & CPA Table */}
      <div className="vl-surface rounded-xl p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <GitBranch className="w-4 h-4 text-[#79C8CE]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
            Active Object Tracks & 2D Collision Prediction
          </h2>
        </div>
        <table className="w-full text-xs text-left font-mono">
          <thead className="text-[11px] uppercase text-[#A7B0B2] border-b border-white/10">
            <tr>
              <th className="py-2 pr-3">Object</th>
              <th className="py-2 pr-3">Dist</th>
              <th className="py-2 pr-3">Closing</th>
              <th className="py-2 pr-3">TTC</th>
              <th className="py-2 pr-3">CPA Dist</th>
              <th className="py-2 pr-3">Overlap</th>
              <th className="py-2">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {snapshot.predictions.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-center text-[#A7B0B2] font-sans">
                  No active predictions in current horizon.
                </td>
              </tr>
            ) : (
              snapshot.predictions.map((p) => (
                <tr key={p.objectId}>
                  <td className="py-2 pr-3 font-sans text-[#F1F1EC]">{p.label}</td>
                  <td className="py-2 pr-3 text-[#79C8CE]">{p.distanceM.toFixed(2)}m</td>
                  <td className="py-2 pr-3 text-[#A7B0B2]">{p.closingSpeedMps.toFixed(2)} m/s</td>
                  <td className="py-2 pr-3 text-[#E7B76A]">
                    {p.ttcSec !== null ? `${p.ttcSec.toFixed(2)}s` : '—'}
                  </td>
                  <td className="py-2 pr-3 text-[#A7B0B2]">{p.cpaDistanceM.toFixed(2)}m</td>
                  <td className="py-2 pr-3">
                    <span className={p.pathOverlap ? 'text-[#E47771]' : 'text-[#8DBA9C]'}>
                      {p.pathOverlap ? 'YES' : 'NO'}
                    </span>
                  </td>
                  <td className="py-2 text-[#79C8CE] font-semibold">{p.riskScore.toFixed(0)}/100</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
