import React, { useState } from 'react';
import { Activity, AlertCircle, Bug, CheckCircle2 } from 'lucide-react';
import { CrowdAgentState } from '../core/crowd/CrowdSimulationEngine';
import { RecoveryLogEntry } from '../core/navigation/RecoveryStateMachine';
import { AgentProgressRecord } from '../core/navigation/StuckDetectionService';
import { FIXED_PHYSICS_DT_SEC } from '../core/physics/physicsConfig';
import { ParticipantTelemetry } from '../indoor/ParticipantController';

interface Props {
  telemetry: ParticipantTelemetry;
  desiredSpeedMps: number;
  simTimeSec: number;
  physicsFps: number;
  renderFps: number;
  navMeshReady: boolean;
  pedestrians: CrowdAgentState[];
  stuckAgents: AgentProgressRecord[];
  recoveryLogs: RecoveryLogEntry[];
  generationId: number;
}

export const DeveloperDiagnosticsPanel: React.FC<Props> = ({
  telemetry,
  desiredSpeedMps,
  simTimeSec,
  physicsFps,
  renderFps,
  navMeshReady,
  pedestrians,
  stuckAgents,
  recoveryLogs,
  generationId,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    pedestrians[0]?.id ?? 'participant'
  );

  const selectedPed = pedestrians.find((p) => p.id === selectedAgentId);

  return (
    <aside className="absolute top-14 left-3 bottom-20 z-30 w-80 vl-hud-glass rounded-2xl p-3.5 overflow-y-auto space-y-3 text-[11px] font-mono">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-[#79C8CE] font-semibold flex items-center gap-1.5">
          <Bug className="w-3.5 h-3.5" /> DEVELOPER DIAGNOSTICS
        </span>
        <span className="text-[#A7B0B2]">Gen #{generationId}</span>
      </div>

      {/* Physics & Render Timing */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="bg-[#111518] rounded p-2">
          <div className="text-[#A7B0B2] text-[10px]">PHYSICS / RENDER FPS</div>
          <div className="text-[#8DBA9C]">{physicsFps} Hz / {renderFps} FPS</div>
        </div>
        <div className="bg-[#111518] rounded p-2">
          <div className="text-[#A7B0B2] text-[10px]">FIXED DT · SIM TIME</div>
          <div className="text-[#F1F1EC]">{(FIXED_PHYSICS_DT_SEC * 1000).toFixed(1)}ms · {simTimeSec.toFixed(1)}s</div>
        </div>
      </div>

      {/* Participant State */}
      <div className="bg-[#111518] rounded-lg p-2.5 space-y-1">
        <div className="text-[#79C8CE] flex items-center justify-between">
          <span>PARTICIPANT</span>
          <span className={telemetry.grounded ? 'text-[#8DBA9C]' : 'text-[#E47771]'}>
            {telemetry.grounded ? 'GROUNDED' : 'AIRBORNE'}
          </span>
        </div>
        <div>Pos: ({telemetry.x.toFixed(2)}, {telemetry.y.toFixed(2)}, {telemetry.z.toFixed(2)})</div>
        <div>Speed: {telemetry.speedMps.toFixed(2)} / {desiredSpeedMps.toFixed(2)} m/s</div>
        <div>WP #{telemetry.waypointIndex} · NavMesh: {navMeshReady ? 'READY' : 'INIT'}</div>
        {telemetry.plannerStatus && (
          <div className="text-[#E7B76A]">DWA: {telemetry.plannerStatus}</div>
        )}
      </div>

      {/* Perception-to-Action Timeline */}
      {telemetry.timelineEvents && telemetry.timelineEvents.length > 0 && (
        <div className="bg-[#111518] rounded-lg p-2.5 space-y-1">
          <div className="text-[#79C8CE] text-[10px]">PERCEPTION -&gt; DWA -&gt; PHYSICS TIMELINE</div>
          {telemetry.timelineEvents.slice(0, 5).map((ev, i) => (
            <div key={i} className="text-[10px] text-[#A7B0B2] truncate">
              • {ev}
            </div>
          ))}
        </div>
      )}

      {/* Crowd & Stuck Summary */}
      <div className="bg-[#111518] rounded-lg p-2.5 space-y-1">
        <div className="flex justify-between">
          <span>Active Pedestrians: <strong className="text-[#F1F1EC]">{pedestrians.length}</strong></span>
          <span className={stuckAgents.length > 0 ? 'text-[#E47771]' : 'text-[#8DBA9C]'}>
            Stuck: {stuckAgents.length}
          </span>
        </div>
        <div>Recovery Events: {recoveryLogs.length}</div>
      </div>

      {/* Individual Agent Inspector */}
      {pedestrians.length > 0 && (
        <div className="bg-[#111518] rounded-lg p-2.5 space-y-1.5">
          <select
            value={selectedAgentId}
            onChange={(e) => setSelectedAgentId(e.target.value)}
            className="w-full bg-[#1B2226] border border-white/10 rounded px-2 py-1 text-[11px] text-[#F1F1EC]"
          >
            {pedestrians.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} ({p.behaviorState})
              </option>
            ))}
          </select>
          {selectedPed && (
            <div className="space-y-0.5 text-[10px] text-[#A7B0B2]">
              <div>State: <span className="text-[#79C8CE]">{selectedPed.behaviorState}</span></div>
              <div>Desired V: ({selectedPed.desiredVx.toFixed(2)}, {selectedPed.desiredVz.toFixed(2)})</div>
              <div>Actual V: ({selectedPed.vx.toFixed(2)}, {selectedPed.vz.toFixed(2)})</div>
              <div>WP #{selectedPed.wpIdx} · Collisions: {selectedPed.collisionCount}</div>
              <div>Last Collision: {selectedPed.lastCollisionNote}</div>
            </div>
          )}
        </div>
      )}

      {/* Recovery Logs */}
      <div className="space-y-1">
        <div className="text-[#A7B0B2] text-[10px]">RECOVERY LOGS</div>
        {recoveryLogs.length === 0 ? (
          <div className="text-[#8DBA9C] flex items-center gap-1 text-[10px]">
            <CheckCircle2 className="w-3 h-3" /> Zero stuck/recovery events
          </div>
        ) : (
          recoveryLogs.slice(0, 5).map((log, i) => (
            <div key={i} className="bg-[#111518] rounded p-1.5 text-[10px] border border-white/5">
              <div className="flex justify-between text-[#E7B76A]">
                <span>{log.agentId}</span>
                <span>{log.timestampSec}s</span>
              </div>
              <div className="text-[#F1F1EC]">{log.level}</div>
              <div className="text-[#A7B0B2]">{log.actionTaken}</div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
