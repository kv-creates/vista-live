import React from 'react';
import { Camera, Cpu, Radio, ShieldAlert } from 'lucide-react';
import { VistaWorldCanvas } from '../scene3d/VistaWorldCanvas';
import { DEFAULT_LAYERS_PERCEPTION } from '../scene3d/coords';
import { SimulationSnapshot } from '../types/simulation';

interface Props {
  snapshot: SimulationSnapshot;
}

export const EnvironmentPerceptionPage: React.FC<Props> = ({ snapshot }) => {
  const sensors = Object.values(snapshot.sensorReadings);

  return (
    <div className="space-y-4">
      <div className="vl-surface rounded-xl p-3 flex items-center gap-3 text-xs text-[#A7B0B2]">
        <Camera className="w-4 h-4 text-[#79C8CE] shrink-0" />
        <span>
          <strong className="text-[#F1F1EC]">Simulated Edge-AI Camera Abstraction:</strong>{' '}
          Detections are mathematically synthesized from world state to represent future on-device inference (not real neural inference).
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Live 3D Perception Scene */}
        <div className="lg:col-span-7 vl-surface rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-medium text-[#F1F1EC]">3D Perception & Sensor Frustums</span>
            <span className="font-mono text-[#79C8CE]">
              {snapshot.cameraObservations.length} camera obs · t = {snapshot.simTimeSec.toFixed(1)}s
            </span>
          </div>
          <div className="h-[420px] relative bg-[#111518]">
            {snapshot.faults.cameraOccluded && (
              <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-[#E47771]/20 border border-[#E47771]/50 text-[#E47771] text-xs font-mono flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> CAMERA OCCLUDED
              </div>
            )}
            <VistaWorldCanvas
              snapshot={snapshot}
              viewMode="perception"
              layers={DEFAULT_LAYERS_PERCEPTION}
              followUser={true}
              resetSignal={0}
            />
          </div>
        </div>

        {/* 5-Direction Physical Sensor Telemetry + IMU */}
        <div className="lg:col-span-5 space-y-3">
          <div className="vl-surface rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Radio className="w-4 h-4 text-[#62B8AB]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
                5-Direction Sensor Channels
              </h2>
            </div>
            {sensors.map((s) => {
              const col =
                s.sensorHealth === 'HEALTHY'
                  ? '#8DBA9C'
                  : s.sensorHealth === 'DEGRADED'
                  ? '#E7B76A'
                  : '#E47771';
              return (
                <div
                  key={s.sensorId}
                  className="bg-[#111518] border border-white/5 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-[#F1F1EC]">{s.label}</div>
                    <div className="text-[11px] text-[#A7B0B2]">{s.note ?? 'Active'}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-sm text-[#79C8CE]">
                      {s.measuredDistance !== null ? `${s.measuredDistance.toFixed(2)} m` : 'NO ECHO'}
                    </div>
                    <div className="text-[10px]" style={{ color: col }}>
                      {s.sensorHealth} · {Math.round(s.confidence * 100)}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="vl-surface rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Cpu className="w-4 h-4 text-[#79C8CE]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
                6-Axis IMU Orientation
              </h2>
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs font-mono">
              <div className="bg-[#111518] rounded p-2">
                <div className="text-[#A7B0B2] text-[10px]">PITCH</div>
                <div className="text-[#F1F1EC]">{snapshot.imu.pitchDeg.toFixed(1)}°</div>
              </div>
              <div className="bg-[#111518] rounded p-2">
                <div className="text-[#A7B0B2] text-[10px]">ROLL</div>
                <div className="text-[#F1F1EC]">{snapshot.imu.rollDeg.toFixed(1)}°</div>
              </div>
              <div className="bg-[#111518] rounded p-2">
                <div className="text-[#A7B0B2] text-[10px]">YAW</div>
                <div className="text-[#F1F1EC]">{snapshot.imu.yawDeg.toFixed(0)}°</div>
              </div>
              <div className="bg-[#111518] rounded p-2">
                <div className="text-[#A7B0B2] text-[10px]">CANE</div>
                <div className="text-[#79C8CE]">{snapshot.imu.caneMotionPhase.toFixed(1)}r</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
