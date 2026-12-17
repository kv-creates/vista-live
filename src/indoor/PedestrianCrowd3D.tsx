import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CrowdSimulationEngine } from '../core/crowd/CrowdSimulationEngine';
import { FixedTimestepAccumulator } from '../core/physics/physicsConfig';
import { RiggedHumanGLB } from '../game/character/RiggedHumanGLB';
import { WorldObstacle } from '../types/simulation';
import { IndoorPedestrianDef } from './complexZones';

interface Props {
  pedestrians: IndoorPedestrianDef[];
  staticObstacles: WorldObstacle[];
  participantPos: { x: number; z: number };
  generationId: number;
  running: boolean;
  simSpeedMultiplier: number;
  crowdEngine: CrowdSimulationEngine;
  onSyncPedestrians: (obsList: WorldObstacle[]) => void;
}

export const PedestrianCrowd3D: React.FC<Props> = ({
  pedestrians,
  staticObstacles,
  participantPos,
  generationId,
  running,
  simSpeedMultiplier,
  crowdEngine,
  onSyncPedestrians,
}) => {
  const groupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const accumulatorRef = useRef(new FixedTimestepAccumulator());
  const syncTimerRef = useRef(0);
  const obsRef = useRef(staticObstacles);
  obsRef.current = staticObstacles;

  // Depend on the pedestrian configuration, not the array identity. The streamed
  // wing list can be recreated during React renders while the actual routes stay the same.
  const pedestrianConfigKey = JSON.stringify(
    pedestrians.map((p) => ({
      id: p.id,
      label: p.label,
      waypoints: p.waypoints,
      speedMps: p.speedMps,
      variant: p.variant,
      tintColor: p.tintColor,
    }))
  );

  useEffect(() => {
    accumulatorRef.current.reset();
    syncTimerRef.current = 0;
    crowdEngine.reset(
      pedestrians.map((p) => ({
        id: p.id,
        label: p.label,
        waypoints: p.waypoints,
        preferredSpeedMps: p.speedMps,
        loopRoute: true,
      }))
    );
  }, [pedestrianConfigKey, generationId, crowdEngine]);

  useFrame((_, delta) => {
    if (running) {
      accumulatorRef.current.advance(delta, simSpeedMultiplier, (fixedDt) => {
        crowdEngine.step(
          fixedDt,
          accumulatorRef.current.simTimeSec,
          obsRef.current,
          { x: participantPos.x, z: participantPos.z, vx: 0, vz: 0, radiusM: 0.27 }
        );
      });
    }

    const agents = crowdEngine.getAgents();
    for (const a of agents) {
      const grp = groupRefs.current.get(a.id);
      if (grp) {
        grp.position.set(a.x, 0, a.z);
        grp.rotation.y = -a.yawRad;
      }
    }

    syncTimerRef.current += delta;
    if (syncTimerRef.current >= 0.1) {
      syncTimerRef.current = 0;
      onSyncPedestrians(
        agents.map((a) => ({
          id: a.id,
          objectClass: 'pedestrian_crossing',
          category: 'dynamic',
          label: a.label,
          x: Number(a.x.toFixed(2)),
          y: Number(a.z.toFixed(2)),
          width: 0.52,
          height: 0.52,
          elevationM: 0,
          topElevationM: 1.7,
          hazardLevel: 'high',
          vx: Number(a.vx.toFixed(2)),
          vy: Number(a.vz.toFixed(2)),
          material: 'human',
          detectionDifficulty: 'low',
        }))
      );
    }
  });

  return (
    <group name="indoor-pedestrians">
      {pedestrians.map((p) => {
        const [sx, sz] = p.waypoints[0] ?? [0, 0];
        return (
          <group
            key={`${generationId}-${p.id}`}
            ref={(el) => {
              if (el) groupRefs.current.set(p.id, el);
              else groupRefs.current.delete(p.id);
            }}
            position={[sx, 0, sz]}
          >
            <RiggedHumanGLB
              variant={p.variant}
              getSpeedMps={() => (running ? crowdEngine.getAgent(p.id)?.speedMps ?? 0 : 0)}
              isParticipant={false}
              tintColor={p.tintColor}
            />
          </group>
        );
      })}
    </group>
  );
};
