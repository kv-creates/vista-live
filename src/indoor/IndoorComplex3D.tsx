import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CrowdSimulationEngine } from '../core/crowd/CrowdSimulationEngine';
import { RecoveryStateMachine } from '../core/navigation/RecoveryStateMachine';
import { StuckDetectionService } from '../core/navigation/StuckDetectionService';
import { ObstacleModels3D } from '../scene3d/ObstacleModels3D';
import { PerceptionOverlays3D } from '../scene3d/PerceptionOverlays3D';
import { SensorCones3D } from '../scene3d/SensorCones3D';
import { LayerVisibility3D, PALETTE_3D } from '../scene3d/coords';
import { SimulationSnapshot, WorldObstacle } from '../types/simulation';
import { INDOOR_WING_LIST, IndoorWingDef } from './complexZones';
import { ParticipantController, ParticipantTelemetry } from './ParticipantController';
import { PedestrianCrowd3D } from './PedestrianCrowd3D';
import { WalkabilitySample } from './walkabilityEngine';

interface Props {
  activeWing: IndoorWingDef;
  spawn: { x: number; y: number; z: number; headingDeg: number };
  waypoints: Array<[number, number]>;
  generationId: number;
  running: boolean;
  walkingSpeedMps: number;
  simSpeedMultiplier: number;
  followParticipant: boolean;
  participantPos: { x: number; z: number };
  navPathPoints: Array<[number, number, number]>;
  walkabilitySamples: WalkabilitySample[];
  showWalkabilityOverlay: boolean;
  showDiagnostics: boolean;
  snapshot: SimulationSnapshot;
  layers: LayerVisibility3D;
  crowdEngine: CrowdSimulationEngine;
  stuckService: StuckDetectionService;
  recoveryMachine: RecoveryStateMachine;
  onTelemetry: (t: ParticipantTelemetry) => void;
  onSyncPedestrians: (obs: WorldObstacle[]) => void;
}

function createTerrazzoTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#e2e0d8';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle architectural tile grid
  ctx.strokeStyle = 'rgba(130, 134, 130, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Fine terrazzo aggregate flecks
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(165, 162, 152, 0.28)' : 'rgba(255, 253, 248, 0.35)';
    ctx.fillRect(rand() * 254, rand() * 254, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  return tex;
}

export const IndoorComplex3D: React.FC<Props> = ({
  activeWing,
  spawn,
  waypoints,
  generationId,
  running,
  walkingSpeedMps,
  simSpeedMultiplier,
  followParticipant,
  participantPos,
  navPathPoints,
  walkabilitySamples,
  showWalkabilityOverlay,
  showDiagnostics,
  snapshot,
  layers,
  crowdEngine,
  stuckService,
  recoveryMachine,
  onTelemetry,
  onSyncPedestrians,
}) => {
  // Re-evaluate streamed wings in 10m cells instead of on every telemetry frame.
  // This avoids rebuilding pedestrian/obstacle arrays continuously while still
  // refreshing the nearby environment as the participant moves through the complex.
  const streamAnchorX = Math.floor(participantPos.x / 10) * 10 + 5;
  const streamAnchorZ = Math.floor(participantPos.z / 10) * 10 + 5;
  const streamedWings = useMemo(() => {
    return INDOOR_WING_LIST.filter((w) => {
      const cx = (w.bounds.minX + w.bounds.maxX) / 2;
      const cz = (w.bounds.minZ + w.bounds.maxZ) / 2;
      return Math.hypot(cx - streamAnchorX, cz - streamAnchorZ) < 95 || w.id === activeWing.id;
    });
  }, [streamAnchorX, streamAnchorZ, activeWing.id]);

  const activePedestrians = useMemo(
    () => streamedWings.flatMap((w) => w.pedestrians),
    [streamedWings]
  );
  const streamedObstacles = useMemo(
    () => streamedWings.flatMap((w) => w.obstacles),
    [streamedWings]
  );

  const floorTexture = useMemo(() => createTerrazzoTexture(), []);

  return (
    <>
      {/* Sub-Floor Safety Catch Slab below stairwell depth (-1.7m) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[80, 0.25, 60]} position={[70, -1.95, 50]} />
      </RigidBody>

      {/* Streamed Indoor Wings */}
      {streamedWings.map((wing) => {
        const cx = (wing.bounds.minX + wing.bounds.maxX) / 2;
        const cz = (wing.bounds.minZ + wing.bounds.maxZ) / 2;
        const wSpan = wing.bounds.maxX - wing.bounds.minX;
        const dSpan = wing.bounds.maxZ - wing.bounds.minZ;

        return (
          <group key={wing.id} name={`wing-${wing.id}`}>
            {/* Floors & Level-2 Mezzanine Balconies */}
            {wing.floors.map((f) => (
              <RigidBody key={f.id} type="fixed" colliders={false}>
                <CuboidCollider args={[f.w / 2, 0.08, f.d / 2]} position={[f.x, f.y - 0.08, f.z]} />
                <mesh position={[f.x, f.y - 0.04, f.z]} receiveShadow castShadow={f.y > 0.5}>
                  <boxGeometry args={[f.w, 0.08, f.d]} />
                  <meshStandardMaterial
                    color={f.color}
                    map={floorTexture ?? undefined}
                    roughness={0.58}
                    metalness={0.04}
                  />
                </mesh>
              </RigidBody>
            ))}

            {/* Level-2 Balcony Glass Railings */}
            {wing.hasMezzanine && (
              <>
                <mesh position={[cx, 4.15, 11.0]}>
                  <boxGeometry args={[wSpan - 2, 1.0, 0.06]} />
                  <meshPhysicalMaterial color="#cfe6ec" transparent opacity={0.35} roughness={0.1} />
                </mesh>
                <mesh position={[cx, 4.15, 39.0]}>
                  <boxGeometry args={[wSpan - 2, 1.0, 0.06]} />
                  <meshPhysicalMaterial color="#cfe6ec" transparent opacity={0.35} roughness={0.1} />
                </mesh>
              </>
            )}

            {/* Architectural Ceiling & Skylights / Warm Linear LEDs */}
            <group position={[cx, wing.ceilingHeightM, cz]}>
              {wing.hasSkylight ? (
                <>
                  <mesh position={[0, 0, -dSpan * 0.35]}>
                    <boxGeometry args={[wSpan, 0.2, dSpan * 0.3]} />
                    <meshStandardMaterial color="#e0ded7" roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 0, dSpan * 0.35]}>
                    <boxGeometry args={[wSpan, 0.2, dSpan * 0.3]} />
                    <meshStandardMaterial color="#e0ded7" roughness={0.85} />
                  </mesh>
                  {/* Daylight Atrium Skylight */}
                  <mesh position={[0, 0.05, 0]}>
                    <boxGeometry args={[wSpan * 0.85, 0.06, dSpan * 0.36]} />
                    <meshStandardMaterial
                      color="#f7f6ef"
                      emissive="#f5f3e6"
                      emissiveIntensity={0.75}
                    />
                  </mesh>
                </>
              ) : (
                <>
                  <mesh>
                    <boxGeometry args={[wSpan, 0.16, dSpan]} />
                    <meshStandardMaterial color="#dedcd5" roughness={0.88} />
                  </mesh>
                  {[-wSpan * 0.28, 0, wSpan * 0.28].map((lx, idx) => (
                    <mesh key={idx} position={[lx, -0.1, 0]}>
                      <boxGeometry args={[0.35, 0.04, dSpan * 0.65]} />
                      <meshStandardMaterial
                        color="#fffdf7"
                        emissive="#fff6e5"
                        emissiveIntensity={0.95}
                      />
                    </mesh>
                  ))}
                </>
              )}
            </group>

            {/* Ramps with Fitted Colliders */}
            {wing.ramps.map((r) => (
              <RigidBody
                key={r.id}
                type="fixed"
                colliders={false}
                position={[r.x, r.y, r.z]}
                rotation={[0, 0, r.slopeRad]}
              >
                <CuboidCollider args={[r.w / 2, 0.06, r.d / 2]} />
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[r.w, 0.12, r.d]} />
                  <meshStandardMaterial color="#b3b7b5" roughness={0.7} />
                </mesh>
              </RigidBody>
            ))}

            {/* Indoor Obstacles + Fitted Rapier Colliders (rotated around obstacle center) */}
            <ObstacleModels3D obstacles={wing.obstacles} />
            {wing.obstacles.map((o) => {
              if (o.category === 'ground_hazard') return null;
              const h = Math.max(0.3, o.topElevationM - o.elevationM);
              return (
                <RigidBody
                  key={`col-${o.id}`}
                  type="fixed"
                  colliders={false}
                  position={[o.x, o.elevationM + h / 2, o.y]}
                  rotation={[0, o.angleRad ? -o.angleRad : 0, 0]}
                >
                  <CuboidCollider args={[o.width / 2, h / 2, o.height / 2]} />
                </RigidBody>
              );
            })}

            {/* Overhead BLE / NFC Waypoint Plaques (replaces scattered floor poles) */}
            {wing.landmarks.map((lm) => (
              <group key={lm.id} position={[lm.x, Math.min(2.65, wing.ceilingHeightM - 0.45), lm.z]}>
                <mesh castShadow>
                  <boxGeometry args={[0.38, 0.14, 0.06]} />
                  <meshStandardMaterial color="#2b343a" metalness={0.35} roughness={0.4} />
                </mesh>
                <mesh position={[0, -0.05, 0.032]}>
                  <boxGeometry args={[0.26, 0.025, 0.008]} />
                  <meshStandardMaterial color="#79C8CE" emissive="#79C8CE" emissiveIntensity={0.55} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}

      {/* Subtle Transparent 3-Layer Walkability Floor Overlay */}
      {showWalkabilityOverlay &&
        walkabilitySamples.map((s, idx) => {
          const color =
            s.layer3Safety === 'DROP_OFF' || s.layer3Safety === 'UNREACHABLE'
              ? PALETTE_3D.red
              : s.layer3Safety === 'DYNAMICALLY_BLOCKED' || s.layer3Safety === 'UNKNOWN'
              ? PALETTE_3D.amber
              : PALETTE_3D.green;
          return (
            <mesh
              key={idx}
              position={[s.x, 0.014, s.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[1.3, 1.3]} />
              <meshBasicMaterial color={color} transparent opacity={0.14} depthWrite={false} />
            </mesh>
          );
        })}

      {/* NavMesh Route Path */}
      {navPathPoints.length > 1 && (
        <Line
          points={navPathPoints.map(([px, py, pz]) => [px, py + 0.06, pz])}
          color={PALETTE_3D.cyan}
          lineWidth={2.5}
        />
      )}

      {/* Animated Pedestrian Agents */}
      <PedestrianCrowd3D
        pedestrians={activePedestrians}
        staticObstacles={streamedObstacles}
        participantPos={participantPos}
        generationId={generationId}
        running={running}
        simSpeedMultiplier={simSpeedMultiplier}
        crowdEngine={crowdEngine}
        onSyncPedestrians={onSyncPedestrians}
      />

      {/* Autonomous Virtual Mobility Participant */}
      <ParticipantController
        spawn={spawn}
        waypoints={waypoints}
        obstacles={activeWing.obstacles}
        perceivedTracks={snapshot.trackedObjects}
        dropoffBlocked={snapshot.zoneStates.floor === 'BLOCKED'}
        generationId={generationId}
        running={running}
        walkingSpeedMps={walkingSpeedMps}
        simSpeedMultiplier={simSpeedMultiplier}
        followParticipant={followParticipant}
        showDiagnostics={showDiagnostics}
        canePhase={snapshot.imu.caneMotionPhase}
        stuckService={stuckService}
        recoveryMachine={recoveryMachine}
        onTelemetry={onTelemetry}
      />

      {/* 5-Sensor Cones & FSD Perception Overlays */}
      <SensorCones3D snapshot={snapshot} layers={layers} />
      <PerceptionOverlays3D snapshot={snapshot} layers={layers} />
    </>
  );
};
