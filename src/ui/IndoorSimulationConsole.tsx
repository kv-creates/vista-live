import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bug,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  Layers,
  LocateFixed,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CrowdSimulationEngine } from '../core/crowd/CrowdSimulationEngine';
import { ScenarioLifecycleManager } from '../core/lifecycle/ScenarioLifecycleManager';
import { validateAndSmoothPath } from '../core/navigation/PathValidator';
import { RecoveryStateMachine } from '../core/navigation/RecoveryStateMachine';
import { StuckDetectionService } from '../core/navigation/StuckDetectionService';
import { DeveloperDiagnosticsPanel } from './DeveloperDiagnosticsPanel';
import {
  INDOOR_PRESETS,
  INDOOR_WING_LIST,
  INDOOR_WINGS,
  IndoorPresetId,
  findWingAtPosition,
} from '../indoor/complexZones';
import { IndoorComplex3D } from '../indoor/IndoorComplex3D';
import { INDOOR_SCENARIOS, IndoorScenarioDef } from '../indoor/indoorScenarios';
import { ParticipantTelemetry } from '../indoor/ParticipantController';
import { sharedIndoorWalkability } from '../indoor/walkabilityEngine';
import { DEFAULT_LAYERS_PERCEPTION, DEFAULT_LAYERS_WORLD, LayerVisibility3D } from '../scene3d/coords';
import { useVistaIndoorBridge } from '../vista/bridge/useVistaGameBridge';
import { EnvironmentPerceptionPage } from '../pages/EnvironmentPerceptionPage';
import { IndoorNavigationPage } from '../pages/IndoorNavigationPage';
import { PerformanceAnalysisPage } from '../pages/PerformanceAnalysisPage';
import { PredictiveIntelligencePage } from '../pages/PredictiveIntelligencePage';
import { SystemArchitecturePage } from '../pages/SystemArchitecturePage';
import { WalkabilityAnalysisPage } from '../pages/WalkabilityAnalysisPage';

type ConsoleTab =
  | 'digital_twin'
  | 'perception'
  | 'prediction'
  | 'walkability'
  | 'navigation'
  | 'performance'
  | 'architecture';

type GraphicsQuality = 'low' | 'medium' | 'high';

const TABS: Array<{ id: ConsoleTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'digital_twin', label: '3D Digital Twin', icon: Activity },
  { id: 'perception', label: 'Environment Perception', icon: Eye },
  { id: 'prediction', label: 'Predictive Intelligence', icon: Crosshair },
  { id: 'walkability', label: 'Walkability Analysis', icon: Compass },
  { id: 'navigation', label: 'Indoor Navigation', icon: Layers },
  { id: 'performance', label: 'Performance Evaluation', icon: BarChart3 },
  { id: 'architecture', label: 'System Architecture', icon: Cpu },
];

export const IndoorSimulationConsole: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('digital_twin');
  const [activePreset, setActivePreset] = useState<IndoorPresetId>('university');
  const [activeScenario, setActiveScenario] = useState<IndoorScenarioDef>(INDOOR_SCENARIOS[0]);
  const [running, setRunning] = useState(false);
  const [simSpeed, setSimSpeed] = useState<0.5 | 1 | 2>(1);
  const [walkingSpeed, setWalkingSpeed] = useState<number>(1.0);
  const [resetKey, setResetKey] = useState(0);

  const [followParticipant, setFollowParticipant] = useState(true);
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showWalkabilityOverlay, setShowWalkabilityOverlay] = useState(true);
  const [showPerceptionLayers, setShowPerceptionLayers] = useState(false);
  const [devPhysicsDebug, setDevPhysicsDebug] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [graphics, setGraphics] = useState<GraphicsQuality>('medium');

  const lifecycleRef = useRef(new ScenarioLifecycleManager());
  const crowdEngineRef = useRef(new CrowdSimulationEngine());
  const participantStuckRef = useRef(new StuckDetectionService());
  const participantRecoveryRef = useRef(new RecoveryStateMachine());
  const [generationId, setGenerationId] = useState(1);

  const [telemetry, setTelemetry] = useState<ParticipantTelemetry>({
    x: activeScenario.spawn.x,
    y: activeScenario.spawn.y,
    z: activeScenario.spawn.z,
    headingDeg: activeScenario.spawn.headingDeg,
    speedMps: 0,
    grounded: true,
    waypointIndex: 0,
    routeCompleted: false,
  });

  const bridge = useVistaIndoorBridge(activeScenario.wingId);
  const activeWing = useMemo(
    () => findWingAtPosition(telemetry.x, telemetry.z),
    [telemetry.x, telemetry.z]
  );

  // Initialize Recast NavMesh on mount
  useEffect(() => {
    sharedIndoorWalkability.initialize(INDOOR_WING_LIST);
  }, []);

  const selectScenario = useCallback(
    (scenarioId: string) => {
      const found = INDOOR_SCENARIOS.find((s) => s.id === scenarioId) ?? INDOOR_SCENARIOS[0];
      const res = lifecycleRef.current.beginScenario(found, {
        onPause: () => setRunning(false),
        onCleanupTemporaryResources: () => {
          participantStuckRef.current.reset();
          participantRecoveryRef.current.reset();
        },
        onResetSensorsAndRisk: () => {
          bridge.resetBridge();
          bridge.setFaults(() => ({
            failedSensors: found.initialFailedSensors ? [...found.initialFailedSensors] : [],
            cameraOccluded: found.initialCameraOccluded ?? false,
            poorLighting: false,
            disabledBeacons: [],
          }));
        },
        onResetCrowd: (sc) => {
          const wing = INDOOR_WINGS[sc.wingId];
          crowdEngineRef.current.reset(
            wing.pedestrians.map((p) => ({
              id: p.id,
              label: p.label,
              waypoints: p.waypoints,
              preferredSpeedMps: p.speedMps,
              loopRoute: true,
            }))
          );
        },
        onValidateNavigation: (sc) => {
          const wing = INDOOR_WINGS[sc.wingId];
          return validateAndSmoothPath([sc.spawn.x, sc.spawn.z], sc.waypoints, wing.obstacles).valid;
        },
      });
      setActiveScenario(found);
      setWalkingSpeed(found.defaultWalkingSpeedMps);
      setGenerationId(res.generationId);
      setResetKey((k) => k + 1);
    },
    [bridge]
  );

  const selectPreset = useCallback(
    (presetId: IndoorPresetId) => {
      setActivePreset(presetId);
      const preset = INDOOR_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const match = INDOOR_SCENARIOS.find((s) => s.wingId === preset.defaultWing);
      if (match) selectScenario(match.id);
    },
    [selectScenario]
  );

  // Continuous 3-layer walkability & geometric clearance calculation
  const hasUnknown = Object.values(bridge.snapshot.zoneStates).includes('UNKNOWN');
  const hasDropoff = bridge.snapshot.zoneStates.floor === 'BLOCKED';

  const currentClearance = useMemo(
    () =>
      sharedIndoorWalkability.computeAvailableWidth(
        telemetry.x,
        telemetry.z,
        bridge.snapshot.obstacles
      ),
    [telemetry.x, telemetry.z, bridge.snapshot.obstacles]
  );

  const walkabilitySamples = useMemo(
    () =>
      sharedIndoorWalkability.sampleLocalGrid(
        telemetry.x,
        telemetry.z,
        bridge.snapshot.obstacles,
        hasUnknown,
        hasDropoff
      ),
    [telemetry.x, telemetry.z, bridge.snapshot.obstacles, hasUnknown, hasDropoff]
  );

  const globalWaypoints = useMemo<Array<[number, number]>>(() => {
    const lastWp = activeScenario.waypoints[activeScenario.waypoints.length - 1];
    if (!lastWp) return activeScenario.waypoints;
    const plan = sharedIndoorWalkability.analyzeRoute(
      [activeScenario.spawn.x, 0, activeScenario.spawn.z],
      [lastWp[0], 0, lastWp[1]],
      INDOOR_WINGS[activeScenario.wingId].obstacles,
      walkingSpeed,
      false,
      false
    );
    if (plan.reachable && plan.points.length >= 2) {
      return plan.points.slice(1).map((pt) => [pt[0], pt[2]]);
    }
    return activeScenario.waypoints;
  }, [activeScenario, walkingSpeed]);

  const routeAnalysis = useMemo(() => {
    const lastWp = activeScenario.waypoints[activeScenario.waypoints.length - 1];
    if (!lastWp) return null;
    return sharedIndoorWalkability.analyzeRoute(
      [telemetry.x, 0, telemetry.z],
      [lastWp[0], 0, lastWp[1]],
      bridge.snapshot.obstacles,
      walkingSpeed,
      hasUnknown,
      hasDropoff
    );
  }, [activeScenario.waypoints, telemetry.x, telemetry.z, bridge.snapshot.obstacles, walkingSpeed, hasUnknown, hasDropoff]);

  const layers3D: LayerVisibility3D = showPerceptionLayers
    ? DEFAULT_LAYERS_PERCEPTION
    : { ...DEFAULT_LAYERS_WORLD, objectTracking: true, predictedTrajectories: true };

  const handleTelemetry = useCallback(
    (t: ParticipantTelemetry) => {
      setTelemetry((prev) =>
        Math.abs(prev.x - t.x) < 0.06 &&
        Math.abs(prev.z - t.z) < 0.06 &&
        Math.abs(prev.speedMps - t.speedMps) < 0.05 &&
        prev.routeCompleted === t.routeCompleted
          ? prev
          : t
      );
      bridge.updateParticipantTelemetry(t);
    },
    [bridge]
  );

  const topAlert = bridge.snapshot.activeTopAlert;
  const topPred = bridge.snapshot.predictions[0];
  const isCritical = topAlert?.priority === 1 || topAlert?.priority === 2;
  const isCaution = topAlert && topAlert.priority >= 3 && topAlert.priority <= 5;
  const hazardColor = isCritical ? '#E47771' : isCaution ? '#E7B76A' : '#8DBA9C';

  return (
    <div className="min-h-screen bg-[#111518] text-[#F1F1EC] flex flex-col">
      {/* TOP ENGINEERING BAR */}
      <header className="h-[52px] border-b border-white/10 bg-[#111518]/95 backdrop-blur sticky top-0 z-40 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-[#62B8AB]/15 border border-[#62B8AB]/40 flex items-center justify-center">
            <Radar className="w-4 h-4 text-[#79C8CE]" />
          </div>
          <span className="text-sm font-semibold tracking-tight">VISTA LIVE 4.0</span>
          <span className="hidden xl:inline text-[11px] text-[#A7B0B2]">
            · Autonomous Indoor Digital Twin
          </span>
          <span
            className={`ml-1 px-2 py-0.5 rounded text-[10px] font-mono ${
              running
                ? 'bg-[#8DBA9C]/20 text-[#8DBA9C]'
                : 'bg-[#E7B76A]/15 text-[#E7B76A]'
            }`}
          >
            {running ? 'RUNNING' : 'STANDBY'}
          </span>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-[#1B2226] text-[#79C8CE] border border-[#62B8AB]/40'
                    : 'text-[#A7B0B2] hover:text-[#F1F1EC] hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Indoor Preset & Settings */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Environment preset"
            value={activePreset}
            onChange={(e) => selectPreset(e.target.value as IndoorPresetId)}
            className="bg-[#1B2226] border border-white/10 rounded-lg px-2 py-1 text-xs text-[#F1F1EC] focus:outline-none"
          >
            {INDOOR_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowSettings((s) => !s)}
            title="Simulation Settings"
            className="p-1.5 rounded-lg bg-[#1B2226] border border-white/10 text-[#A7B0B2] hover:text-[#F1F1EC]"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN AREA */}
      {activeTab === 'digital_twin' ? (
        <main className="relative flex-1 w-full h-[calc(100vh-52px)] overflow-hidden bg-[#181e22]">
          {/* 3D INDOOR ARCHITECTURAL DIGITAL TWIN */}
          <div className="absolute inset-0 w-full h-full">
          <Canvas
            shadows={graphics !== 'low'}
            dpr={graphics === 'high' ? [1, 2] : graphics === 'medium' ? [1, 1.5] : 1}
            gl={{
              antialias: graphics !== 'low',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            camera={{
              position: [activeScenario.spawn.x - 4.2, 2.45, activeScenario.spawn.z],
              fov: 52,
              near: 0.1,
              far: 150,
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <color attach="background" args={['#1d2327']} />
            <fog attach="fog" args={['#1d2327', 35, 95]} />

            {/* Natural Indoor Skylight & Warm Architectural Lighting */}
            <ambientLight intensity={0.62} />
            <hemisphereLight args={['#f6f4ec', '#3e4447', 0.65]} />
            <directionalLight
              position={[telemetry.x + 14, 22, telemetry.z + 10]}
              intensity={1.2}
              castShadow={graphics !== 'low'}
              shadow-mapSize-width={graphics === 'high' ? 2048 : 1024}
              shadow-mapSize-height={graphics === 'high' ? 2048 : 1024}
              shadow-camera-near={1}
              shadow-camera-far={75}
              shadow-camera-left={-30}
              shadow-camera-right={30}
              shadow-camera-top={30}
              shadow-camera-bottom={-30}
            />

            <Suspense fallback={null}>
              <Physics
                gravity={[0, -9.81, 0]}
                timeStep={1 / 60}
                paused={!running}
                debug={devPhysicsDebug}
              >
                <IndoorComplex3D
                  activeWing={activeWing}
                  spawn={activeScenario.spawn}
                  waypoints={globalWaypoints}
                  generationId={generationId}
                  running={running}
                  walkingSpeedMps={walkingSpeed}
                  simSpeedMultiplier={simSpeed}
                  followParticipant={followParticipant}
                  participantPos={{ x: telemetry.x, z: telemetry.z }}
                  navPathPoints={routeAnalysis?.points ?? []}
                  walkabilitySamples={walkabilitySamples}
                  showWalkabilityOverlay={showWalkabilityOverlay}
                  showDiagnostics={showDiagnostics}
                  snapshot={bridge.snapshot}
                  layers={layers3D}
                  crowdEngine={crowdEngineRef.current}
                  stuckService={participantStuckRef.current}
                  recoveryMachine={participantRecoveryRef.current}
                  onTelemetry={handleTelemetry}
                  onSyncPedestrians={bridge.updatePedestrianObstacles}
                />
              </Physics>
            </Suspense>
          </Canvas>
          </div>

          {/* TOP-LEFT OVERLAY: Active Wing & Geometric Clearance */}
          <div className="absolute top-3 left-3 z-20 flex flex-col gap-1.5">
            <div className="vl-hud-glass rounded-xl px-3 py-1.5 flex items-center gap-2.5 text-xs">
              <span className="font-semibold text-[#F1F1EC]">{activeWing.name}</span>
              <span className="text-white/15">|</span>
              <span className="font-mono text-[#8DBA9C]">
                Width {currentClearance.availableWidthM.toFixed(2)}m
              </span>
            </div>
          </div>

          {/* TOP-RIGHT OVERLAY: Camera Follow, Sensor Frustums & Collapsible Telemetry Panel */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-2 text-xs">
            <button
              onClick={() => setFollowParticipant((f) => !f)}
              className={`vl-hud-glass rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1.5 ${
                followParticipant ? 'text-[#79C8CE]' : 'text-[#A7B0B2]'
              }`}
              title="Toggle Follow Participant Camera"
            >
              <LocateFixed className="w-3.5 h-3.5" /> Follow
            </button>
            <button
              onClick={() => setShowPerceptionLayers((v) => !v)}
              className={`vl-hud-glass rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1.5 ${
                showPerceptionLayers ? 'text-[#79C8CE]' : 'text-[#A7B0B2]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Sensors
            </button>
            <button
              onClick={() => setShowDiagnostics((d) => !d)}
              className={`vl-hud-glass rounded-xl px-2.5 py-1.5 inline-flex items-center gap-1.5 ${
                showDiagnostics ? 'text-[#79C8CE]' : 'text-[#A7B0B2]'
              }`}
              title="Developer Diagnostics"
            >
              <Bug className="w-3.5 h-3.5" /> Diagnostics
            </button>
            <button
              onClick={() => setShowSidePanel((v) => !v)}
              className="vl-hud-glass rounded-xl px-2.5 py-1.5 text-[#A7B0B2] hover:text-[#F1F1EC] inline-flex items-center gap-1"
            >
              Telemetry {showSidePanel ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showDiagnostics && (
            <DeveloperDiagnosticsPanel
              telemetry={telemetry}
              desiredSpeedMps={walkingSpeed}
              simTimeSec={bridge.snapshot.simTimeSec}
              physicsFps={60}
              renderFps={60}
              navMeshReady={sharedIndoorWalkability.isReady()}
              pedestrians={crowdEngineRef.current.getAgents()}
              stuckAgents={[
                ...participantStuckRef.current.getStuckAgents(),
                ...crowdEngineRef.current.stuckService.getStuckAgents(),
              ]}
              recoveryLogs={[
                ...participantRecoveryRef.current.getLogs(),
                ...crowdEngineRef.current.recoveryMachine.getLogs(),
              ]}
              generationId={generationId}
            />
          )}

          {/* COLLAPSIBLE SIDE PANEL (Sensor State, Tracked Hazards, Trajectory, Faults) */}
          {showSidePanel && (
            <aside className="absolute top-14 right-3 bottom-20 z-20 w-76 vl-hud-glass rounded-2xl p-3.5 overflow-y-auto space-y-3 text-xs">
              <div className="font-semibold text-[#F1F1EC] border-b border-white/10 pb-2">
                Simulation Telemetry
              </div>
              <div className="bg-[#111518]/80 rounded-lg p-2.5 space-y-1 font-mono text-[11px]">
                <div className="text-[#79C8CE]">{activeScenario.title}</div>
                <div className="text-[#A7B0B2] font-sans">{activeScenario.expectedOutcome}</div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">Sensor Channels</div>
                {Object.values(bridge.snapshot.sensorReadings).map((r) => (
                  <div
                    key={r.sensorId}
                    className="flex items-center justify-between bg-[#111518]/75 rounded px-2 py-1 text-[11px] font-mono"
                  >
                    <span className="truncate mr-2">{r.sensorId.replace(/_/g, ' ')}</span>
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
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">
                  Tracked Hazards ({bridge.snapshot.trackedObjects.length})
                </div>
                {bridge.snapshot.trackedObjects.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between bg-[#111518]/75 rounded px-2 py-1 text-[11px]"
                  >
                    <span>{t.objectClass.replace(/_/g, ' ')}</span>
                    <span className="font-mono text-[#79C8CE]">{Math.round(t.confidence * 100)}%</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[10px] font-mono uppercase text-[#A7B0B2]">Fault Injection</div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <button
                    onClick={() => bridge.toggleSensorFailure('upper_ultrasonic')}
                    className={`px-2 py-1 rounded border ${
                      bridge.snapshot.faults.failedSensors.includes('upper_ultrasonic')
                        ? 'border-[#E47771] text-[#E47771]'
                        : 'border-white/10 text-[#A7B0B2]'
                    }`}
                  >
                    Fail Upper US
                  </button>
                  <button
                    onClick={() => bridge.toggleSensorFailure('downward_tof')}
                    className={`px-2 py-1 rounded border ${
                      bridge.snapshot.faults.failedSensors.includes('downward_tof')
                        ? 'border-[#E47771] text-[#E47771]'
                        : 'border-white/10 text-[#A7B0B2]'
                    }`}
                  >
                    Fail Floor ToF
                  </button>
                </div>
              </div>
            </aside>
          )}

          {/* LOWER-LEFT: Active Hazard Warning & Dual-Motor Haptics */}
          <div className="absolute bottom-3 left-3 z-20 vl-hud-glass rounded-2xl px-3.5 py-2 flex items-center gap-3 text-xs max-w-xs">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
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
              <div className="font-semibold text-[11px] uppercase truncate" style={{ color: hazardColor }}>
                {topAlert?.category === 'DROP_OFF'
                  ? 'DROP-OFF AHEAD'
                  : topPred && topPred.distanceM < 4.5 && topAlert && topAlert.priority <= 5
                  ? `${topPred.label} · ${topPred.distanceM.toFixed(1)}m`
                  : 'PATH OBSERVED CLEAR'}
              </div>
              <div className="text-[10px] text-[#A7B0B2] truncate">
                {topAlert?.category === 'DROP_OFF'
                  ? 'Stop & verify with cane'
                  : topPred?.ttcSec
                  ? `TTC ${topPred.ttcSec.toFixed(1)}s`
                  : routeAnalysis?.summary ?? '5-channel active'}
              </div>
            </div>
            <div className="flex items-end gap-1 h-6 pl-2 border-l border-white/10">
              <div className="w-1.5 h-full bg-white/10 rounded-full overflow-hidden flex flex-col justify-end">
                <div className="w-full bg-[#79C8CE]" style={{ height: `${bridge.snapshot.haptic.leftMotorIntensity}%` }} />
              </div>
              <div className="w-1.5 h-full bg-white/10 rounded-full overflow-hidden flex flex-col justify-end">
                <div className="w-full bg-[#79C8CE]" style={{ height: `${bridge.snapshot.haptic.rightMotorIntensity}%` }} />
              </div>
            </div>
          </div>

          {/* BOTTOM CONTROL BAR: Start/Pause, Reset, Sim Speed, Walking Speed, Scenario, Time */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 vl-hud-glass rounded-2xl px-3.5 py-2 flex flex-wrap items-center gap-2.5 text-xs">
            {!running ? (
              <button
                onClick={() => setRunning(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#62B8AB] hover:bg-[#79C8CE] text-[#111518] font-semibold transition"
              >
                <Play className="w-3.5 h-3.5" /> Start
              </button>
            ) : (
              <button
                onClick={() => setRunning(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#E7B76A] text-[#111518] font-semibold transition"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
            )}
            <button
              onClick={() => selectScenario(activeScenario.id)}
              title="Reset Scenario"
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#F1F1EC]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 w-px bg-white/10" />

            <select
              aria-label="Indoor scenario selector"
              value={activeScenario.id}
              onChange={(e) => selectScenario(e.target.value)}
              className="bg-[#111518] border border-white/10 rounded-lg px-2 py-1 text-xs text-[#F1F1EC] focus:outline-none"
            >
              {INDOOR_SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <div className="hidden sm:flex items-center gap-1 font-mono text-[11px]">
              {([0.5, 1, 2] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setSimSpeed(m)}
                  className={`px-1.5 py-0.5 rounded ${
                    simSpeed === m ? 'text-[#79C8CE] bg-white/10' : 'text-[#A7B0B2]'
                  }`}
                >
                  {m}x
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-2 text-[11px]">
              <span className="text-[#A7B0B2]">Walk</span>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.1}
                value={walkingSpeed}
                onChange={(e) => setWalkingSpeed(parseFloat(e.target.value))}
                className="w-16 accent-[#62B8AB] h-1"
              />
              <span className="font-mono text-[#F1F1EC]">{walkingSpeed.toFixed(1)}m/s</span>
            </div>

            <span className="font-mono text-[11px] text-[#79C8CE] pl-1 border-l border-white/10">
              {bridge.snapshot.simTimeSec.toFixed(1)}s
            </span>
          </div>

          {/* SETTINGS MODAL */}
          {showSettings && (
            <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="vl-surface rounded-2xl p-5 w-96 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-sm font-semibold">Simulation Settings</span>
                  <button onClick={() => setShowSettings(false)}><X className="w-4 h-4 text-[#A7B0B2]" /></button>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between"><span>Graphics Quality</span><span className="font-mono text-[#79C8CE] uppercase">{graphics}</span></div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'medium', 'high'] as const).map((g) => (
                      <button key={g} onClick={() => setGraphics(g)} className={`py-1.5 rounded border uppercase ${graphics === g ? 'border-[#62B8AB] text-[#79C8CE]' : 'border-white/10 text-[#A7B0B2]'}`}>{g}</button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between">
                  <span>Show 3-Layer Walkability Floor Overlay</span>
                  <input type="checkbox" checked={showWalkabilityOverlay} onChange={(e) => setShowWalkabilityOverlay(e.target.checked)} className="accent-[#62B8AB]" />
                </label>
                <label className="flex items-center justify-between">
                  <span>Developer Physics Colliders (Rapier Debug)</span>
                  <input type="checkbox" checked={devPhysicsDebug} onChange={(e) => setDevPhysicsDebug(e.target.checked)} className="accent-[#62B8AB]" />
                </label>
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-5">
          {activeTab === 'perception' && <EnvironmentPerceptionPage snapshot={bridge.snapshot} />}
          {activeTab === 'prediction' && <PredictiveIntelligencePage snapshot={bridge.snapshot} />}
          {activeTab === 'walkability' && (
            <WalkabilityAnalysisPage
              routeAnalysis={routeAnalysis}
              samples={walkabilitySamples}
              currentClearance={currentClearance}
            />
          )}
          {activeTab === 'navigation' && (
            <IndoorNavigationPage
              snapshot={bridge.snapshot}
              onSelectTarget={() => {}}
              onToggleBeacon={() => {}}
              onTriggerNfc={() => {}}
            />
          )}
          {activeTab === 'performance' && <PerformanceAnalysisPage />}
          {activeTab === 'architecture' && <SystemArchitecturePage />}
        </main>
      )}
    </div>
  );
};
