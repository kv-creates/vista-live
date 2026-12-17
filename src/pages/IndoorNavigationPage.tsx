import React from 'react';
import { Bluetooth, MapPin, Navigation, Nfc } from 'lucide-react';
import { UNIVERSITY_WAYPOINTS } from '../simulator/navigation/indoorNav';
import { SimulationSnapshot } from '../types/simulation';

interface Props {
  snapshot: SimulationSnapshot;
  onSelectTarget: (waypointId: string) => void;
  onToggleBeacon: (beaconId: string) => void;
  onTriggerNfc: (tagId: string) => void;
}

export const IndoorNavigationPage: React.FC<Props> = ({
  snapshot,
  onSelectTarget,
  onToggleBeacon,
  onTriggerNfc,
}) => {
  const nav = snapshot.navigation;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <div className="xl:col-span-8 vl-surface rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-[#79C8CE]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
              University Floor Plan & Waypoint Graph (BLE + NFC)
            </h2>
          </div>
          <select
            value={nav.targetWaypointId}
            onChange={(e) => onSelectTarget(e.target.value)}
            className="bg-[#111518] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-[#F1F1EC]"
          >
            {UNIVERSITY_WAYPOINTS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label} ({w.floor})
              </option>
            ))}
          </select>
        </div>

        <svg viewBox="0 0 1600 1000" className="w-full h-auto rounded-lg border border-white/10 bg-[#111518]">
          <rect x="60" y="100" width="1480" height="800" fill="none" stroke="#2C363C" strokeWidth="3" />
          <rect x="700" y="120" width="220" height="160" fill="rgba(121,200,206,0.06)" stroke="#2C363C" />
          <rect x="1240" y="200" width="260" height="220" fill="rgba(98,184,171,0.1)" stroke="#62B8AB" />
          <rect x="1240" y="560" width="260" height="220" fill="rgba(121,200,206,0.06)" stroke="#2C363C" />
          <rect x="350" y="690" width="200" height="180" fill="rgba(121,200,206,0.06)" stroke="#2C363C" />

          {UNIVERSITY_WAYPOINTS.map((wp) =>
            wp.neighbors.map((nId) => {
              if (wp.id > nId) return null;
              const nb = UNIVERSITY_WAYPOINTS.find((w) => w.id === nId);
              if (!nb) return null;
              const inRoute = nav.activeRoute.includes(wp.id) && nav.activeRoute.includes(nb.id);
              return (
                <line
                  key={`${wp.id}-${nId}`}
                  x1={wp.x * 100}
                  y1={wp.y * 100}
                  x2={nb.x * 100}
                  y2={nb.y * 100}
                  stroke={inRoute ? '#79C8CE' : '#2C363C'}
                  strokeWidth={inRoute ? 6 : 2.5}
                  strokeDasharray={inRoute ? undefined : '8 6'}
                />
              );
            })
          )}

          {nav.availableBeacons.map((b) => (
            <circle
              key={b.id}
              cx={b.x * 100}
              cy={b.y * 100}
              r={b.rangeM * 65}
              fill={b.enabled ? 'rgba(121,200,206,0.06)' : 'rgba(228,119,113,0.06)'}
              stroke={b.enabled ? 'rgba(121,200,206,0.35)' : 'rgba(228,119,113,0.4)'}
              strokeDasharray="6 6"
            />
          ))}

          {UNIVERSITY_WAYPOINTS.map((wp) => {
            const isCurrent = wp.id === nav.currentWaypointId;
            const isTarget = wp.id === nav.targetWaypointId;
            const fill = isTarget ? '#8DBA9C' : isCurrent ? '#79C8CE' : '#1B2226';
            return (
              <g key={wp.id}>
                <circle cx={wp.x * 100} cy={wp.y * 100} r={isCurrent || isTarget ? 18 : 13} fill={fill} stroke="#F1F1EC" strokeWidth="2.5" />
                <text x={wp.x * 100} y={wp.y * 100 - 26} textAnchor="middle" fill="#F1F1EC" fontSize="22" fontWeight="600">
                  {wp.label}
                </text>
                {wp.hazardMetadata && (
                  <text x={wp.x * 100} y={wp.y * 100 + 38} textAnchor="middle" fill="#E7B76A" fontSize="17">
                    ⚠ {wp.hazardMetadata}
                  </text>
                )}
              </g>
            );
          })}

          <circle cx={snapshot.user.x * 100} cy={snapshot.user.y * 100} r={16} fill="#79C8CE" stroke="#F1F1EC" strokeWidth="4" />
        </svg>
      </div>

      <div className="xl:col-span-4 space-y-3">
        <div className="vl-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#79C8CE]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
              Active Route (Secondary to Safety)
            </h3>
          </div>
          <div className="text-xs bg-[#111518] rounded-lg p-2.5 text-[#79C8CE]">{nav.nextCue}</div>
          <div className="text-[11px] font-mono text-[#A7B0B2]">{nav.activeRoute.join(' → ')}</div>
        </div>

        <div className="vl-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Bluetooth className="w-4 h-4 text-[#79C8CE]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">BLE Beacons</h3>
          </div>
          {nav.availableBeacons.map((b) => (
            <div key={b.id} className="flex items-center justify-between bg-[#111518] rounded px-2.5 py-1.5 text-xs">
              <div>
                <div className="text-[#F1F1EC] font-mono">{b.label}</div>
                <div className="text-[10px] text-[#A7B0B2]">Conf {Math.round(b.signalConfidence * 100)}%</div>
              </div>
              <button
                onClick={() => onToggleBeacon(b.id)}
                className={`px-2 py-1 rounded text-[10px] font-mono border ${
                  b.enabled ? 'border-[#8DBA9C]/40 text-[#8DBA9C]' : 'border-[#E47771]/40 text-[#E47771]'
                }`}
              >
                {b.enabled ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>

        <div className="vl-surface rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Nfc className="w-4 h-4 text-[#8DBA9C]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">NFC Tag Scan</h3>
          </div>
          {nav.nfcTags.map((tag) => (
            <button
              key={tag.id}
              onClick={() => onTriggerNfc(tag.id)}
              className="w-full text-left px-2.5 py-2 rounded bg-[#111518] hover:bg-white/5 border border-white/5 text-xs flex items-center justify-between"
            >
              <span className="text-[#F1F1EC]">{tag.label}</span>
              <span className="text-[10px] font-mono text-[#79C8CE]">SCAN</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
