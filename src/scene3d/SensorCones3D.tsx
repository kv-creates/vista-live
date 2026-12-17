import React from 'react';
import { SimulationSnapshot } from '../types/simulation';
import { degToRad } from '../simulator/utils/rng';
import { LayerVisibility3D, PALETTE_3D, simHeadingToThreeRotY } from './coords';

interface Props {
  snapshot: SimulationSnapshot;
  layers: LayerVisibility3D;
}

/**
 * Subtle, semi-transparent 3D sensor FOV cones spatially aligned with the user's chest pod.
 */
export const SensorCones3D: React.FC<Props> = ({ snapshot, layers }) => {
  const { user, sensorReadings, faults, zoneStates } = snapshot;
  const userRotY = simHeadingToThreeRotY(user.headingDeg);

  const usChannels: Array<{
    id: 'front_ultrasonic' | 'left_ultrasonic' | 'right_ultrasonic' | 'upper_ultrasonic';
    elevM: number;
    pitchRad: number;
  }> = [
    { id: 'front_ultrasonic', elevM: 1.15, pitchRad: 0 },
    { id: 'left_ultrasonic', elevM: 1.15, pitchRad: 0 },
    { id: 'right_ultrasonic', elevM: 1.15, pitchRad: 0 },
    { id: 'upper_ultrasonic', elevM: 1.32, pitchRad: 0.38 },
  ];

  return (
    <group position={[user.x, 0, user.y]} rotation={[0, userRotY, 0]}>
      {/* Camera Frustum */}
      {layers.cameraFov && !faults.cameraOccluded && (
        <group position={[0.18, 1.24, 0]}>
          <mesh rotation={[0, 0, -Math.PI / 2]} position={[2.6, 0, 0]}>
            <coneGeometry args={[2.1, 5.2, 4, 1, true]} />
            <meshBasicMaterial
              color={faults.poorLighting ? PALETTE_3D.amber : PALETTE_3D.cyan}
              transparent
              opacity={0.055}
              side={2}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* 4 Ultrasonic Cones */}
      {layers.ultrasonicCones &&
        usChannels.map((ch) => {
          const r = sensorReadings[ch.id];
          const disconnected = r.sensorHealth === 'DISCONNECTED';
          const len = disconnected
            ? r.maxRange * 0.75
            : r.measuredDistance !== null
            ? r.measuredDistance
            : r.maxRange;
          const radius = Math.tan(degToRad(r.fovDeg / 2)) * len;
          const color = disconnected
            ? PALETTE_3D.red
            : r.measuredDistance !== null
            ? PALETTE_3D.amber
            : PALETTE_3D.cyan;

          return (
            <group
              key={ch.id}
              position={[0.18, ch.elevM, 0]}
              rotation={[0, -degToRad(r.directionDeg), ch.pitchRad]}
            >
              <mesh rotation={[0, 0, Math.PI / 2]} position={[len / 2, 0, 0]}>
                <coneGeometry args={[radius, len, 20, 1, true]} />
                <meshBasicMaterial
                  color={color}
                  transparent
                  opacity={disconnected ? 0.14 : 0.08}
                  wireframe={disconnected}
                  side={2}
                  depthWrite={false}
                />
              </mesh>
            </group>
          );
        })}

      {/* Downward ToF Floor Sensing Region */}
      {layers.tofCoverage && (
        <group>
          {(() => {
            const tof = sensorReadings.downward_tof;
            const disconnected = tof.sensorHealth === 'DISCONNECTED';
            const floorBlocked = zoneStates.floor === 'BLOCKED';
            const color = disconnected
              ? PALETTE_3D.amber
              : floorBlocked
              ? PALETTE_3D.red
              : PALETTE_3D.green;

            return (
              <>
                {/* Slanted beam from chest pod to 0.95m ahead on floor */}
                <mesh position={[0.56, 0.56, 0]} rotation={[0, 0, 0.85]}>
                  <cylinderGeometry args={[0.015, 0.18, 1.38, 16, 1, true]} />
                  <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={disconnected ? 0.2 : 0.14}
                    wireframe={disconnected}
                    depthWrite={false}
                  />
                </mesh>
                {/* Floor probe ring */}
                <mesh position={[0.95, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.18, 0.24, 24]} />
                  <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={floorBlocked ? 0.75 : 0.45}
                    side={2}
                  />
                </mesh>
              </>
            );
          })()}
        </group>
      )}
    </group>
  );
};
