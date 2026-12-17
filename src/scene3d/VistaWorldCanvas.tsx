import React from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SimulationSnapshot } from '../types/simulation';
import { CameraRig3D } from './CameraRig3D';
import { CorridorEnvironment } from './CorridorEnvironment';
import { UserAvatar3D } from './HumanAvatar3D';
import { ObstacleModels3D } from './ObstacleModels3D';
import { PerceptionOverlays3D } from './PerceptionOverlays3D';
import { SensorCones3D } from './SensorCones3D';
import { LayerVisibility3D, ViewMode3D } from './coords';

interface Props {
  snapshot: SimulationSnapshot;
  viewMode: ViewMode3D;
  layers: LayerVisibility3D;
  followUser: boolean;
  resetSignal: number;
  onSelectObject?: (objectId: string) => void;
}

export const VistaWorldCanvas: React.FC<Props> = ({
  snapshot,
  viewMode,
  layers,
  followUser,
  resetSignal,
  onSelectObject,
}) => {
  const groundHazards = snapshot.obstacles.filter((o) => o.category === 'ground_hazard');
  const poorLight = snapshot.faults.poorLighting;

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: poorLight ? 0.62 : 1.05,
      }}
      camera={{ position: [-1.4, 2.35, 5.0], fov: 52, near: 0.1, far: 60 }}
      className="w-full h-full block"
    >
      <color attach="background" args={[poorLight ? '#0c1014' : '#181e22']} />
      <fog attach="fog" args={[poorLight ? '#0c1014' : '#181e22', 11, 26]} />

      {/* Natural Indoor Architectural Lighting */}
      <ambientLight intensity={poorLight ? 0.25 : 0.55} />
      <hemisphereLight
        args={[poorLight ? '#4f5d6b' : '#f4f4ee', '#30363a', poorLight ? 0.3 : 0.55]}
      />
      <directionalLight
        position={[6, 8, 4]}
        intensity={poorLight ? 0.45 : 1.25}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />

      {/* Realistic 3D University Corridor */}
      <CorridorEnvironment groundHazards={groundHazards} />

      {/* 3D Obstacles & Animated Pedestrians */}
      <ObstacleModels3D obstacles={snapshot.obstacles} />

      {/* Visually Impaired User Avatar + White Cane */}
      <UserAvatar3D
        x={snapshot.user.x}
        y={snapshot.user.y}
        headingDeg={snapshot.user.headingDeg}
        speedMps={snapshot.user.speedMps}
        canePhase={snapshot.imu.caneMotionPhase}
      />

      {/* Subtle 3D Sensor Cones */}
      <SensorCones3D snapshot={snapshot} layers={layers} />

      {/* Tesla FSD-Inspired Spatially Attached Perception Overlays */}
      <PerceptionOverlays3D
        snapshot={snapshot}
        layers={layers}
        onSelectObject={onSelectObject}
      />

      {/* Smooth 3-Mode Camera Rig */}
      <CameraRig3D
        userX={snapshot.user.x}
        userY={snapshot.user.y}
        headingDeg={snapshot.user.headingDeg}
        viewMode={viewMode}
        followUser={followUser}
        resetSignal={resetSignal}
      />
    </Canvas>
  );
};
