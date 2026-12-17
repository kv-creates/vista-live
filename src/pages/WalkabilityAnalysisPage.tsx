import React from 'react';
import { Compass, Layers, ShieldAlert } from 'lucide-react';
import { IndoorRouteAnalysis, WalkabilitySample } from '../indoor/walkabilityEngine';

interface Props {
  routeAnalysis: IndoorRouteAnalysis | null;
  samples: WalkabilitySample[];
  currentClearance: { availableWidthM: number; remainingClearanceM: number };
}

export const WalkabilityAnalysisPage: React.FC<Props> = ({
  routeAnalysis,
  samples,
  currentClearance,
}) => {
  return (
    <div className="space-y-4">
      <div className="vl-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#79C8CE]" />
            <h2 className="text-sm font-semibold text-[#F1F1EC]">
              3-Layer Spatial Walkability & Geometric Clearance Analysis
            </h2>
          </div>
          <p className="text-xs text-[#A7B0B2] mt-0.5">
            Physical NavMesh traversability is strictly separated from dynamic accessibility and sensor-verified assistive safety.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="bg-[#111518] border border-white/10 rounded-lg px-3 py-1.5">
            Corridor Width: <span className="text-[#79C8CE]">{currentClearance.availableWidthM.toFixed(2)} m</span>
          </div>
          <div className="bg-[#111518] border border-white/10 rounded-lg px-3 py-1.5">
            Remaining Margin (0.60m participant):{' '}
            <span className={currentClearance.remainingClearanceM > 0.2 ? 'text-[#8DBA9C]' : 'text-[#E47771]'}>
              {currentClearance.remainingClearanceM.toFixed(2)} m
            </span>
          </div>
        </div>
      </div>

      {/* 3 Analytical Layers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="vl-surface rounded-xl p-4 space-y-1.5">
          <div className="text-[#79C8CE] font-semibold uppercase tracking-wider text-[11px]">
            Layer 1 — Physical Walkability (NavMesh)
          </div>
          <p className="text-[#A7B0B2]">
            Recast WASM NavMesh evaluates floor geometry, walls, doorway width (&ge;0.60m), ramps (&le;45°), and steps (&le;0.32m).
          </p>
          <div className="font-mono text-[#8DBA9C] pt-1">
            Route Reachable: {routeAnalysis?.reachable ? 'YES' : 'NO'} · Narrowest: {routeAnalysis?.narrowestClearanceM.toFixed(2) ?? '—'} m
          </div>
        </div>

        <div className="vl-surface rounded-xl p-4 space-y-1.5">
          <div className="text-[#E7B76A] font-semibold uppercase tracking-wider text-[11px]">
            Layer 2 — Dynamic Accessibility
          </div>
          <p className="text-[#A7B0B2]">
            Tracks moving pedestrian agents and hospital trolleys overlapping the planned indoor trajectory.
          </p>
          <div className="font-mono text-[#E7B76A] pt-1">
            Dynamic Blockers on Route: {routeAnalysis?.dynamicBlockers ?? 0}
          </div>
        </div>

        <div className="vl-surface rounded-xl p-4 space-y-1.5">
          <div className="text-[#E47771] font-semibold uppercase tracking-wider text-[11px]">
            Layer 3 — Assistive Safety (Sensor-Verified)
          </div>
          <p className="text-[#A7B0B2]">
            A NavMesh path never proves safety. Only sensor-verified zones are OBSERVED_CLEAR; missing/failed sensors remain UNKNOWN.
          </p>
          <div className="font-mono text-[#79C8CE] pt-1">
            Active State: {routeAnalysis?.overallState ?? 'OBSERVED_CLEAR'}
          </div>
        </div>
      </div>

      {/* Local Spatial Grid Table */}
      <div className="vl-surface rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-[#62B8AB]" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
            Local Geometric Clearance Samples Around Participant
          </h3>
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-xs text-left font-mono">
            <thead className="text-[10px] uppercase text-[#A7B0B2] border-b border-white/10">
              <tr>
                <th className="py-1.5 pr-3">Coord (x, z)</th>
                <th className="py-1.5 pr-3">Width (m)</th>
                <th className="py-1.5 pr-3">Margin (m)</th>
                <th className="py-1.5 pr-3">Layer 1</th>
                <th className="py-1.5 pr-3">Layer 2</th>
                <th className="py-1.5">Layer 3 Safety State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {samples.slice(0, 16).map((s, idx) => (
                <tr key={idx}>
                  <td className="py-1.5 pr-3">({s.x.toFixed(1)}, {s.z.toFixed(1)})</td>
                  <td className="py-1.5 pr-3 text-[#79C8CE]">{s.availableWidthM.toFixed(2)}m</td>
                  <td className="py-1.5 pr-3">{s.remainingClearanceM.toFixed(2)}m</td>
                  <td className="py-1.5 pr-3">{s.layer1Physical ? 'TRAVERSABLE' : 'TOO NARROW'}</td>
                  <td className="py-1.5 pr-3">{s.layer2DynamicBlocked ? 'BLOCKED' : 'OPEN'}</td>
                  <td
                    className="py-1.5 font-semibold"
                    style={{
                      color:
                        s.layer3Safety === 'DROP_OFF' || s.layer3Safety === 'UNREACHABLE'
                          ? '#E47771'
                          : s.layer3Safety === 'UNKNOWN' || s.layer3Safety === 'DYNAMICALLY_BLOCKED'
                          ? '#E7B76A'
                          : '#8DBA9C',
                    }}
                  >
                    {s.layer3Safety}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="vl-surface rounded-xl p-3 flex items-center gap-2.5 text-xs text-[#A7B0B2]">
        <ShieldAlert className="w-4 h-4 text-[#E7B76A] shrink-0" />
        <span>
          Conservative guidance invariant: Physical traversability never overrides sensor-detected drop-offs or UNKNOWN zones.
        </span>
      </div>
    </div>
  );
};
