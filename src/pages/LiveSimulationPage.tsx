import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Layers,
  LocateFixed,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VistaWorldCanvas } from '../scene3d/VistaWorldCanvas';
import {
  DEFAULT_LAYERS_PERCEPTION,
  DEFAULT_LAYERS_WORLD,
  LayerVisibility3D,
  ViewMode3D,
} from '../scene3d/coords';
import { SCENARIO_LIST } from '../simulator/world/scenarios';
import { ScenarioId, SensorId, SimulationSnapshot } from '../types/simulation';

interface Props {
  snapshot: SimulationSnapshot;
  isRunning: boolean;
  speedMultiplier: 0.5 | 1 | 2;
  speechEnabled: boolean;
  onStart: () => void;
  onPause: () => void;
  onStep: () => void;
  onReset: (seed?: number) => void;
  onSelectScenario: (id: ScenarioId) => void;
  onSpeedMultiplier: (s: 0.5 | 1 | 2) => void;
  onUserSpeed: (v: number) => void;
  onUserHeading: (deg: number) => void;
  onRandomize: (seed: number) => void;
  onToggleSensorFailure: (id: SensorId) => void;
  onCameraOccluded: (v: boolean) => void;
  onPoorLighting: (v: boolean) => void;
  onToggleSpeech: (v: boolean) => void;
}

export const LiveSimulationPage: React.FC<Props> = ({
  snapshot,
  isRunning,
  speedMultiplier,
  speechEnabled,
  onStart,
  onPause,
  onStep,
  onReset,
  onSelectScenario,
  onSpeedMultiplier,
  onUserSpeed,
  onUserHeading,
  onRandomize,
  onToggleSensorFailure,
  onCameraOccluded,
  onPoorLighting,
  onToggleSpeech,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode3D>('world');
  const [layers, setLayers] = useState<LayerVisibility3D>(DEFAULT_LAYERS_WORLD);
  const [followUser, setFollowUser] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);

  const handleViewModeChange = (mode: ViewMode3D) => {
    setViewMode(mode);
    if (mode === 'perception' || mode === 'top_down') {
      setLayers(DEFAULT_LAYERS_PERCEPTION);
    } else {
      setLayers(DEFAULT_LAYERS_WORLD);
    }
    setResetSignal((c) => c + 1);
  };

  const topAlert = snapshot.activeTopAlert;
  const topPred = snapshot.predictions[0];
  const selectedTrack = selectedObjectId
    ? snapshot.trackedObjects.find((t) => t.id === selectedObjectId)
    : null;

  const isCritical = topAlert?.priority === 1 || topAlert?.priority === 2;
  const isCaution = topAlert && topAlert.priority >= 3 && topAlert.priority <= 5;
  const hazardColor = isCritical
    ? '#E47771'
    : isCaution
    ? '#E7B76A'
    : '#8DBA9C';

  // Concise primary hazard badge text (less words, more meaning)
  const conciseHazard = (() => {
    if (topAlert?.category === 'DROP_OFF') return 'DROP-OFF AHEAD';
    if (topAlert?.category === 'SENSOR_FAULT') return topAlert.title.toUpperCase();
    if (topPred && topPred.distanceM < 4.5 && topAlert && topAlert.priority <= 5) {
      return `${topPred.label} · ${topPred.distanceM.toFixed(1)}m`;
    }
    return 'PATH CLEAR';
  })();

  const conciseSub = (() => {
    if (topAlert?.category === 'DROP_OFF') return 'Stop & verify with cane';
    if (topAlert?.category === 'IMMINENT_MOVING') {
      const dir =
        topAlert.direction === 'left'
          ? '← Approaching from left'
          : topAlert.direction === 'right'
          ? 'Approaching from right →'
          : 'Approaching ahead';
      return topPred?.ttcSec ? `${dir} · TTC ${topPred.ttcSec.toFixed(1)}s` : dir;
    }
    if (topAlert && topAlert.priority <= 5) {
      const rec = snapshot.corridors.find((c) => c.recommended);
      return rec ? `${rec.corridor.toUpperCase()} clearer (${rec.measuredClearanceM.toFixed(1)}m)` : topAlert.title;
    }
    return 'Monitoring 5 channels';
  })();

  return (
    <div className="relative w-full h-[calc(100vh-52px)] overflow-hidden bg-[#111518] select-none">
      {/* FULL-VIEWPORT 3D WORLD */}
      <VistaWorldCanvas
        snapshot={snapshot}
        viewMode={viewMode}
        layers={layers}
        followUser={followUser}
        resetSignal={resetSignal}
        onSelectObject={(id) => {
          setSelectedObjectId(id);
          setShowSidePanel(true);
        }}
      />

      {/* TOP LEFT: Minimal Brand + System Status */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
        <div className="vl-hud-glass rounded-xl px-3 py-1.5 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#62B8AB]" />
          <span className="text-xs font-semibold tracking-wide text-[#F1F1EC]">VISTA LIVE</span>
          <span className="text-[11px] font-mono text-[#A7B0B2]">
            {snapshot.computeTimeMs.toFixed(1)}ms · 10Hz
          </span>
        </div>
      </div>

      {/* TOP RIGHT: View Mode Switcher + Scenario Selector + Layer/Inspector Controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center justify-end gap-2">
        {/* 3 View Modes */}
        <div className="vl-hud-glass rounded-xl p-1 flex items-center gap-1 text-xs">
          {(
            [
              ['world', 'World View'],
              ['perception', 'Perception'],
              ['top_down', 'Top-Down'],
            ] as Array<[ViewMode3D, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => handleViewModeChange(mode)}
              className={`px-2.5 py-1 rounded-lg transition font-medium ${
                viewMode === mode
                  ? 'bg-[#62B8AB]/25 text-[#79C8CE] border border-[#62B8AB]/40'
                  : 'text-[#A7B0B2] hover:text-[#F1F1EC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scenario Selector */}
        <select
          aria-label="Scenario selector"
          value={snapshot.scenarioId}
          onChange={(e) => onSelectScenario(e.target.value as ScenarioId)}
          className="vl-hud-glass rounded-xl px-3 py-1.5 text-xs text-[#F1F1EC] focus:outline-none cursor-pointer"
        >
          {SCENARIO_LIST.map((s) => (
            <option key={s.id} value={s.id} className="bg-[#1B2226] text-[#F1F1EC]">
              {s.number}. {s.shortTitle}
            </option>
          ))}
        </select>

        {/* Camera Follow & Reset */}
        <button
          onClick={() => setFollowUser((f) => !f)}
          title="Toggle Follow User Camera"
          className={`vl-hud-glass rounded-xl p-2 text-xs transition ${
            followUser ? 'text-[#79C8CE]' : 'text-[#A7B0B2]'
          }`}
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        {/* Layers Popover Toggle */}
        <button
          onClick={() => setShowLayerMenu((v) => !v)}
          title="Perception Layers"
          className={`vl-hud-glass rounded-xl p-2 text-xs transition ${
            showLayerMenu ? 'text-[#79C8CE]' : 'text-[#A7B0B2] hover:text-[#F1F1EC]'
          }`}
        >
          <Layers className="w-4 h-4" />
        </button>

        {/* Collapsible Slim Telemetry Panel Toggle */}
        <button
          onClick={() => setShowSidePanel((v) => !v)}
          title="Toggle Telemetry Inspector"
          className="vl-hud-glass rounded-xl px-2.5 py-1.5 text-xs text-[#A7B0B2] hover:text-[#F1F1EC] inline-flex items-center gap-1"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Inspector</span>
          {showSidePanel ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* LAYER VISIBILITY POPOVER */}
      {showLayerMenu && (
        <div className="absolute top-14 right-3 z-30 vl-hud-glass rounded-xl p-3 w-56 space-y-1.5 text-xs">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#A7B0B2] mb-1">
            3D Perception Layers
          </div>
          {(
            [
              ['cameraFov', 'Camera FOV Frustum'],
              ['ultrasonicCones', 'Ultrasonic Cones'],
              ['tofCoverage', 'Downward ToF'],
              ['objectTracking', 'Object Outlines & IDs'],
              ['predictedTrajectories', 'Predicted Trajectories'],
              ['riskZones', 'Risk Zones'],
              ['occupancyMap', 'Occupancy Grid'],
            ] as Array<[keyof LayerVisibility3D, string]>
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between cursor-pointer text-[#F1F1EC] py-0.5">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={(e) => setLayers((prev) => ({ ...prev, [key]: e.target.checked }))}
                className="accent-[#62B8AB]"
              />
            </label>
          ))}
        </div>
      )}

      {/* COLLAPSIBLE SLIM SIDE PANEL (Hidden by default) */}
      {showSidePanel && (
        <aside className="absolute top-14 right-3 bottom-24 z-20 w-72 vl-hud-glass rounded-2xl p-3.5 overflow-y-auto space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-semibold text-[#F1F1EC]">Perception Inspector</span>
            <button
              onClick={() => setResetSignal((c) => c + 1)}
              className="text-[11px] text-[#79C8CE] hover:underline"
            >
              Reset Cam
            </button>
          </div>

          {selectedTrack && (
            <div className="bg-[#111518]/80 rounded-xl p-2.5 border border-[#79C8CE]/30 space-y-1">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-[#79C8CE]">{selectedTrack.id}</span>
                <span className="text-[#A7B0B2]">{Math.round(selectedTrack.confidence * 100)}% conf</span>
              </div>
              <div className="text-[#F1F1EC] font-medium">
                {selectedTrack.objectClass.replace(/_/g, ' ')}
              </div>
              <div className="text-[11px] font-mono text-[#A7B0B2]">
                v = ({selectedTrack.vx.toFixed(2)}, {selectedTrack.vy.toFixed(2)}) m/s
              </div>
            </div>
          )}

          {/* Zone Clearance */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">Zone States</div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
              {(['left', 'center', 'right', 'overhead', 'floor'] as const).map((z) => {
                const st = snapshot.zoneStates[z];
                const col =
                  st === 'CLEAR' ? '#8DBA9C' : st === 'BLOCKED' ? '#E47771' : '#E7B76A';
                return (
                  <div
                    key={z}
                    className="bg-[#111518]/70 rounded-lg px-2 py-1 border border-white/5 flex flex-col"
                  >
                    <span className="text-[#A7B0B2] uppercase">{z}</span>
                    <span style={{ color: col }} className="font-semibold">
                      {st}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sensor Health */}
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">Sensor Channels</div>
            {Object.values(snapshot.sensorReadings).map((r) => (
              <div
                key={r.sensorId}
                className="flex items-center justify-between bg-[#111518]/70 rounded-lg px-2 py-1 text-[11px] font-mono"
              >
                <span className="text-[#F1F1EC] truncate mr-2">{r.sensorId.replace(/_/g, ' ')}</span>
                <span
                  className={
                    r.sensorHealth === 'DISCONNECTED'
                      ? 'text-[#E47771]'
                      : r.measuredDistance !== null
                      ? 'text-[#79C8CE]'
                      : 'text-[#8DBA9C]'
                  }
                >
                  {r.sensorHealth === 'DISCONNECTED'
                    ? 'OFFLINE'
                    : r.measuredDistance !== null
                    ? `${r.measuredDistance.toFixed(2)}m`
                    : 'CLEAR'}
                </span>
              </div>
            ))}
          </div>

          {/* Tracked Objects */}
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">
              Tracked Objects ({snapshot.trackedObjects.length})
            </div>
            {snapshot.trackedObjects.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedObjectId(t.id)}
                className="flex items-center justify-between bg-[#111518]/70 rounded-lg px-2 py-1 text-[11px] cursor-pointer hover:bg-white/5"
              >
                <span className="text-[#F1F1EC]">{t.objectClass.replace(/_/g, ' ')}</span>
                <span className="font-mono text-[#79C8CE]">{Math.round(t.confidence * 100)}%</span>
              </div>
            ))}
          </div>

          {/* Quick Fault Injection */}
          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">Fault Injection</div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <button
                onClick={() => onCameraOccluded(!snapshot.faults.cameraOccluded)}
                className={`px-2 py-1 rounded-lg border ${
                  snapshot.faults.cameraOccluded
                    ? 'border-[#E47771] text-[#E47771] bg-[#E47771]/10'
                    : 'border-white/10 text-[#A7B0B2]'
                }`}
              >
                Occlude Cam
              </button>
              <button
                onClick={() => onPoorLighting(!snapshot.faults.poorLighting)}
                className={`px-2 py-1 rounded-lg border ${
                  snapshot.faults.poorLighting
                    ? 'border-[#E7B76A] text-[#E7B76A] bg-[#E7B76A]/10'
                    : 'border-white/10 text-[#A7B0B2]'
                }`}
              >
                Low Light
              </button>
              <button
                onClick={() => onToggleSensorFailure('upper_ultrasonic')}
                className={`px-2 py-1 rounded-lg border ${
                  snapshot.faults.failedSensors.includes('upper_ultrasonic')
                    ? 'border-[#E47771] text-[#E47771] bg-[#E47771]/10'
                    : 'border-white/10 text-[#A7B0B2]'
                }`}
              >
                Fail Upper US
              </button>
              <button
                onClick={() => onToggleSensorFailure('downward_tof')}
                className={`px-2 py-1 rounded-lg border ${
                  snapshot.faults.failedSensors.includes('downward_tof')
                    ? 'border-[#E47771] text-[#E47771] bg-[#E47771]/10'
                    : 'border-white/10 text-[#A7B0B2]'
                }`}
              >
                Fail Floor ToF
              </button>
            </div>
            <button
              onClick={() => onRandomize(snapshot.seed + snapshot.frame + 7)}
              className="w-full py-1 rounded-lg border border-white/10 text-[#A7B0B2] hover:text-[#F1F1EC] inline-flex items-center justify-center gap-1.5"
            >
              <Shuffle className="w-3 h-3" /> Add Seeded Obstacles
            </button>
          </div>
        </aside>
      )}

      {/* LOWER LEFT: User Speed, Heading & Waypoint */}
      <div className="absolute bottom-3 left-3 z-20 vl-hud-glass rounded-2xl px-3.5 py-2.5 flex items-center gap-4 text-xs">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className="text-[#A7B0B2]">Speed</span>
            <span className="font-mono text-[#F1F1EC]">{snapshot.user.speedMps.toFixed(1)} m/s</span>
          </div>
          <input
            type="range"
            min={0}
            max={2.0}
            step={0.1}
            value={snapshot.user.speedMps}
            onChange={(e) => onUserSpeed(parseFloat(e.target.value))}
            className="w-24 accent-[#62B8AB] h-1"
          />
        </div>
        <div className="h-7 w-px bg-white/10" />
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className="text-[#A7B0B2]">Heading</span>
            <span className="font-mono text-[#F1F1EC]">{snapshot.user.headingDeg}°</span>
          </div>
          <input
            type="range"
            min={-90}
            max={90}
            step={5}
            value={snapshot.user.headingDeg}
            onChange={(e) => onUserHeading(parseInt(e.target.value, 10))}
            className="w-20 accent-[#62B8AB] h-1"
          />
        </div>
        <div className="hidden md:flex h-7 w-px bg-white/10" />
        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-[#A7B0B2]">
          <Compass className="w-3.5 h-3.5 text-[#79C8CE]" />
          <span className="text-[#F1F1EC] max-w-[140px] truncate">
            {snapshot.navigation.currentWaypointId?.replace(/_/g, ' ') ?? 'Main Corridor'}
          </span>
        </div>
      </div>

      {/* LOWER CENTER: Minimal Play / Pause / Step / Reset + Timeline */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 vl-hud-glass rounded-2xl px-3 py-2 flex items-center gap-2 text-xs">
        {!isRunning ? (
          <button
            onClick={onStart}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#62B8AB] hover:bg-[#79C8CE] text-[#111518] font-semibold transition"
          >
            <Play className="w-3.5 h-3.5" /> {snapshot.frame > 0 ? 'Resume' : 'Start'}
          </button>
        ) : (
          <button
            onClick={onPause}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#E7B76A] text-[#111518] font-semibold transition"
          >
            <Pause className="w-3.5 h-3.5" /> Pause
          </button>
        )}
        <button
          onClick={onStep}
          title="Step 1 Frame"
          className="p-1.5 rounded-lg hover:bg-white/10 text-[#F1F1EC] transition"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onReset()}
          title="Reset"
          className="p-1.5 rounded-lg hover:bg-white/10 text-[#F1F1EC] transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-white/10 mx-0.5" />

        <span className="font-mono text-[11px] text-[#79C8CE] px-1">
          {snapshot.simTimeSec.toFixed(1)}s
        </span>

        <div className="hidden sm:flex items-center gap-0.5 text-[11px] font-mono">
          {([0.5, 1, 2] as const).map((m) => (
            <button
              key={m}
              onClick={() => onSpeedMultiplier(m)}
              className={`px-1.5 py-0.5 rounded ${
                speedMultiplier === m ? 'text-[#79C8CE] bg-white/10' : 'text-[#A7B0B2]'
              }`}
            >
              {m}x
            </button>
          ))}
        </div>

        <button
          onClick={() => onToggleSpeech(!speechEnabled)}
          title="Toggle Spoken Cues"
          className="p-1.5 rounded-lg hover:bg-white/10 text-[#A7B0B2]"
        >
          {speechEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#79C8CE]" /> : <VolumeX className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* LOWER RIGHT: Concise Live Hazard & Haptic Status */}
      <div className="absolute bottom-3 right-3 z-20 vl-hud-glass rounded-2xl px-3.5 py-2.5 flex items-center gap-3.5 text-xs max-w-xs">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${hazardColor}22`, border: `1px solid ${hazardColor}66` }}
        >
          {isCritical ? (
            <ShieldAlert className="w-4 h-4" style={{ color: hazardColor }} />
          ) : isCaution ? (
            <AlertTriangle className="w-4 h-4" style={{ color: hazardColor }} />
          ) : (
            <Eye className="w-4 h-4" style={{ color: hazardColor }} />
          )}
        </div>

        <div className="min-w-0">
          <div className="font-semibold text-[#F1F1EC] truncate uppercase tracking-wide text-[11px]" style={{ color: hazardColor }}>
            {conciseHazard}
          </div>
          <div className="text-[11px] text-[#A7B0B2] truncate">{conciseSub}</div>
        </div>

        {/* Compact L/R Haptic Bars */}
        <div className="flex items-end gap-1 h-7 pl-2 border-l border-white/10" title={`Haptic: ${snapshot.haptic.pattern}`}>
          <div className="w-1.5 h-full bg-white/10 rounded-full overflow-hidden flex flex-col justify-end">
            <div
              className="w-full bg-[#79C8CE] transition-all"
              style={{ height: `${snapshot.haptic.leftMotorIntensity}%` }}
            />
          </div>
          <div className="w-1.5 h-full bg-white/10 rounded-full overflow-hidden flex flex-col justify-end">
            <div
              className="w-full bg-[#79C8CE] transition-all"
              style={{ height: `${snapshot.haptic.rightMotorIntensity}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
