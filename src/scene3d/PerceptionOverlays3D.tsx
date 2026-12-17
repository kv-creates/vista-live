import React from 'react';
import { Billboard, Line, Text } from '@react-three/drei';
import { SimulationSnapshot } from '../types/simulation';
import { degToRad } from '../simulator/utils/rng';
import { LayerVisibility3D, PALETTE_3D, simHeadingToThreeRotY } from './coords';

interface Props {
  snapshot: SimulationSnapshot;
  layers: LayerVisibility3D;
  onSelectObject?: (objectId: string) => void;
}

/**
 * Tesla FSD-inspired spatially attached 3D perception annotations:
 * - Fine wireframe outlines + ground rings around tracked hazards
 * - Concise floating world-anchored labels (e.g., "chair · 2.1m")
 * - User projected walking corridor ribbon
 * - Predicted crossing/approaching trajectory vectors
 * - Ground-projected semantic occupancy cells
 */
export const PerceptionOverlays3D: React.FC<Props> = ({
  snapshot,
  layers,
  onSelectObject,
}) => {
  const { user, trackedObjects, predictions, occupancyGrid, zoneStates } = snapshot;
  const userRotY = simHeadingToThreeRotY(user.headingDeg);
  const horizonLen = Math.max(0.5, user.speedMps * user.projectedHorizonSec);

  const corridorColor =
    zoneStates.center === 'BLOCKED'
      ? PALETTE_3D.red
      : zoneStates.center === 'UNKNOWN'
      ? PALETTE_3D.amber
      : PALETTE_3D.green;

  return (
    <group name="fsd-perception-overlays">
      {/* 1. Local Semantic Occupancy Map (Ground Tiles) */}
      {layers.occupancyMap &&
        occupancyGrid.map((cell) => {
          if (cell.state === 'MEASURED_CLEAR' && !layers.riskZones) return null;
          let color = '#64748b';
          let opacity = 0.14;
          if (cell.state === 'MEASURED_CLEAR') {
            color = PALETTE_3D.green;
            opacity = 0.12;
          } else if (cell.state === 'OCCUPIED') {
            color = PALETTE_3D.red;
            opacity = 0.28;
          } else if (cell.state === 'DROP_OFF') {
            color = PALETTE_3D.red;
            opacity = 0.42;
          } else if (cell.state === 'POSSIBLE_HAZARD') {
            color = PALETTE_3D.amber;
            opacity = 0.26;
          }
          return (
            <mesh
              key={`${cell.gx},${cell.gy}`}
              position={[cell.worldX, 0.012, cell.worldY]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.46, 0.46]} />
              <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
            </mesh>
          );
        })}

      {/* 2. Projected User Walking Corridor Ribbon */}
      {layers.predictedTrajectories && (
        <group position={[user.x, 0.018, user.y]} rotation={[0, userRotY, 0]}>
          <mesh position={[horizonLen / 2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[horizonLen, user.corridorHalfWidthM * 2]} />
            <meshBasicMaterial
              color={corridorColor}
              transparent
              opacity={0.14}
              depthWrite={false}
            />
          </mesh>
          {/* Left & Right corridor guide rails */}
          <Line
            points={[
              [0, 0.01, -user.corridorHalfWidthM],
              [horizonLen, 0.01, -user.corridorHalfWidthM],
            ]}
            color={corridorColor}
            lineWidth={1.5}
            transparent
            opacity={0.65}
          />
          <Line
            points={[
              [0, 0.01, user.corridorHalfWidthM],
              [horizonLen, 0.01, user.corridorHalfWidthM],
            ]}
            color={corridorColor}
            lineWidth={1.5}
            transparent
            opacity={0.65}
          />
        </group>
      )}

      {/* 3. Spatially Attached Tracked Object Outlines & Labels */}
      {layers.objectTracking &&
        trackedObjects.map((trk) => {
          if (trk.visibilityStatus === 'lost') return null;
          const pred = predictions.find((p) => p.objectId === trk.id);
          const dist = pred?.distanceM ?? Math.hypot(trk.x - user.x, trk.y - user.y);

          const isCritical =
            trk.category === 'ground_hazard' ||
            (pred?.pathOverlap && (pred.ttcSec ?? 99) < 2.2);
          const isUncertain =
            trk.visibilityStatus === 'occluded' ||
            trk.visibilityStatus === 'stale' ||
            trk.confidence < 0.45 ||
            trk.objectClass === 'glass_door';

          const color = isCritical
            ? PALETTE_3D.red
            : isUncertain
            ? PALETTE_3D.amber
            : PALETTE_3D.cyan;

          const boxH = Math.max(0.35, trk.topElevationM - trk.elevationM);
          const midY =
            trk.category === 'ground_hazard' ? 0.06 : trk.elevationM + boxH / 2;

          return (
            <group key={trk.id} position={[trk.x, 0, trk.y]}>
              {/* Subtle wireframe bounding outline */}
              <mesh
                position={[0, midY, 0]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectObject?.(trk.id);
                }}
              >
                <boxGeometry args={[trk.width + 0.08, trk.category === 'ground_hazard' ? 0.08 : boxH, trk.height + 0.08]} />
                <meshBasicMaterial color={color} wireframe transparent opacity={0.48} />
              </mesh>

              {/* Fitted rectangular footprint perimeter (replaces arbitrary circular floor rings) */}
              {trk.objectClass !== 'wall' && (
                <Line
                  points={[
                    [-trk.width / 2, 0.025, -trk.height / 2],
                    [trk.width / 2, 0.025, -trk.height / 2],
                    [trk.width / 2, 0.025, trk.height / 2],
                    [-trk.width / 2, 0.025, trk.height / 2],
                    [-trk.width / 2, 0.025, -trk.height / 2],
                  ]}
                  color={color}
                  lineWidth={isCritical ? 2.2 : 1.4}
                  transparent
                  opacity={0.72}
                />
              )}

              {/* Predicted Velocity Trajectory Line for Moving Objects */}
              {layers.predictedTrajectories && (Math.abs(trk.vx) > 0.08 || Math.abs(trk.vy) > 0.08) && (
                <Line
                  points={[
                    [0, 0.05, 0],
                    [trk.vx * 2.5, 0.05, trk.vy * 2.5],
                  ]}
                  color={isCritical ? PALETTE_3D.red : PALETTE_3D.amber}
                  lineWidth={2}
                />
              )}

              {/* Concise Spatially Attached 3D WebGL Label (Zero DOM portal unmount issues) */}
              <Billboard
                position={[0, trk.category === 'ground_hazard' ? 0.45 : trk.topElevationM + 0.25, 0]}
              >
                <mesh
                  position={[0, 0, -0.01]}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectObject?.(trk.id);
                  }}
                >
                  <planeGeometry args={[1.35, 0.22]} />
                  <meshBasicMaterial color="#111518" transparent opacity={0.82} />
                </mesh>
                <Text
                  fontSize={0.11}
                  color={color}
                  anchorX="center"
                  anchorY="middle"
                  maxWidth={1.3}
                >
                  {`${trk.objectClass.replace(/_/g, ' ')} · ${dist.toFixed(1)}m${
                    pred?.ttcSec !== null && pred?.ttcSec !== undefined
                      ? ` · ${pred.ttcSec.toFixed(1)}s`
                      : ''
                  }`}
                </Text>
              </Billboard>
            </group>
          );
        })}

      {/* 4. Subtle Floor Profile Indicator when Drop-off is detected */}
      {layers.riskZones && zoneStates.floor === 'BLOCKED' && (
        <group
          position={[
            user.x + Math.cos(degToRad(user.headingDeg)) * 1.15,
            0.03,
            user.y + Math.sin(degToRad(user.headingDeg)) * 1.15,
          ]}
          rotation={[0, userRotY, 0]}
        >
          <Line
            points={[
              [0, 0, -0.7],
              [0, 0, 0.7],
            ]}
            color={PALETTE_3D.red}
            lineWidth={3}
          />
        </group>
      )}
    </group>
  );
};
