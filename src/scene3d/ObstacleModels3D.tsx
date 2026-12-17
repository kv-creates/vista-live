import React from 'react';
import { WorldObstacle } from '../types/simulation';
import { PedestrianAvatar3D } from './HumanAvatar3D';

interface Props {
  obstacles: WorldObstacle[];
}

const ChairModel: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const legH = 0.44;
  const seatW = Math.min(w, 0.56);
  const seatD = Math.min(h, 0.56);
  const dx = seatW / 2 - 0.04;
  const dz = seatD / 2 - 0.04;
  return (
    <group>
      {/* 4 legs */}
      {[
        [-dx, -dz],
        [dx, -dz],
        [-dx, dz],
        [dx, dz],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, legH / 2, lz]} castShadow>
          <cylinderGeometry args={[0.02, 0.018, legH, 8]} />
          <meshStandardMaterial color="#3c4247" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      {/* Seat */}
      <mesh position={[0, legH + 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[seatW, 0.05, seatD]} />
        <meshStandardMaterial color="#9c734b" roughness={0.55} />
      </mesh>
      {/* Backrest uprights + panel */}
      <mesh position={[-dx, legH + 0.28, -dz]} castShadow>
        <boxGeometry args={[0.035, 0.48, 0.035]} />
        <meshStandardMaterial color="#3c4247" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[-dx, legH + 0.28, dz]} castShadow>
        <boxGeometry args={[0.035, 0.48, 0.035]} />
        <meshStandardMaterial color="#3c4247" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[-dx, legH + 0.36, 0]} castShadow>
        <boxGeometry args={[0.035, 0.28, seatD]} />
        <meshStandardMaterial color="#9c734b" roughness={0.55} />
      </mesh>
    </group>
  );
};

const TableModel: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const legH = 0.74;
  const dx = w / 2 - 0.06;
  const dz = h / 2 - 0.06;
  return (
    <group>
      {[
        [-dx, -dz],
        [dx, -dz],
        [-dx, dz],
        [dx, dz],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, legH / 2, lz]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, legH, 10]} />
          <meshStandardMaterial color="#4a5054" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, legH + 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.05, h]} />
        <meshStandardMaterial color="#a6815c" roughness={0.5} />
      </mesh>
    </group>
  );
};

const ServiceCartModel: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const dx = w / 2 - 0.05;
  const dz = h / 2 - 0.05;
  return (
    <group>
      {/* 4 caster wheels */}
      {[
        [-dx, -dz],
        [dx, -dz],
        [-dx, dz],
        [dx, dz],
      ].map(([wx, wz], i) => (
        <mesh key={i} position={[wx, 0.05, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 12]} />
          <meshStandardMaterial color="#1e2226" roughness={0.7} />
        </mesh>
      ))}
      {/* Uprights */}
      {[
        [-dx, -dz],
        [dx, -dz],
        [-dx, dz],
        [dx, dz],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.52, pz]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.88, 8]} />
          <meshStandardMaterial color="#b2b8bc" metalness={0.75} roughness={0.25} />
        </mesh>
      ))}
      {/* Lower & Upper trays */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.04, h]} />
        <meshStandardMaterial color="#c4c9cc" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.82, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.04, h]} />
        <meshStandardMaterial color="#c4c9cc" metalness={0.65} roughness={0.3} />
      </mesh>
      {/* Push handle */}
      <mesh position={[-dx, 0.96, 0]} castShadow>
        <boxGeometry args={[0.03, 0.03, h]} />
        <meshStandardMaterial color="#3c4247" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
};

const GlassDoorModel: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const doorH = 2.3;
  const frameT = 0.07;
  return (
    <group>
      {/* Aluminum side stiles + top header */}
      <mesh position={[0, doorH / 2, -h / 2 + frameT / 2]} castShadow>
        <boxGeometry args={[w + 0.04, doorH, frameT]} />
        <meshStandardMaterial color="#70787d" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, doorH / 2, h / 2 - frameT / 2]} castShadow>
        <boxGeometry args={[w + 0.04, doorH, frameT]} />
        <meshStandardMaterial color="#70787d" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, doorH - frameT / 2, 0]} castShadow>
        <boxGeometry args={[w + 0.04, frameT, h]} />
        <meshStandardMaterial color="#70787d" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Transparent tempered glass pane */}
      <mesh position={[0, doorH / 2, 0]}>
        <boxGeometry args={[0.03, doorH - frameT, h - frameT * 2]} />
        <meshPhysicalMaterial
          color="#cfe9ef"
          transparent
          opacity={0.32}
          roughness={0.05}
          metalness={0.1}
          reflectivity={0.9}
          clearcoat={1.0}
        />
      </mesh>
      {/* Metallic push bar */}
      <mesh position={[0.05, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, h * 0.65, 12]} />
        <meshStandardMaterial color="#d2d7da" metalness={0.85} roughness={0.2} />
      </mesh>
    </group>
  );
};

const StaircaseModel: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const numSteps = 7;
  const stepW = w / numSteps;
  const stepDrop = 0.19;
  return (
    <group>
      {/* Dark pit / stairwell void beneath */}
      <mesh position={[0, -0.78, 0]} receiveShadow>
        <boxGeometry args={[w, 0.08, h]} />
        <meshStandardMaterial color="#2a2f33" roughness={0.9} />
      </mesh>
      {/* Individual descending steps */}
      {Array.from({ length: numSteps }).map((_, i) => {
        const sx = -w / 2 + stepW * (i + 0.5);
        const sy = -(i + 0.5) * stepDrop;
        return (
          <group key={i} position={[sx, sy, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[stepW + 0.02, 0.16, h - 0.12]} />
              <meshStandardMaterial color="#9aa0a3" roughness={0.7} />
            </mesh>
            {/* Tactile nosing strip */}
            <mesh position={[-stepW / 2 + 0.03, 0.082, 0]}>
              <boxGeometry args={[0.04, 0.008, h - 0.16]} />
              <meshStandardMaterial color="#E7B76A" roughness={0.5} />
            </mesh>
          </group>
        );
      })}
      {/* Left & Right Metallic Handrails */}
      {[-h / 2 + 0.06, h / 2 - 0.06].map((rz, idx) => (
        <group key={idx} position={[0, 0, rz]}>
          <mesh position={[-w / 2 + 0.08, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.9, 8]} />
            <meshStandardMaterial color="#70787d" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[w / 2 - 0.08, -0.45, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.9, 8]} />
            <meshStandardMaterial color="#70787d" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.45, 0]} rotation={[0, 0, -Math.atan2(0.95, w)]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, Math.hypot(w, 0.95), 10]} />
            <meshStandardMaterial color="#b4babd" metalness={0.75} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const SoftCurtainModel: React.FC<{ h: number }> = ({ h }) => {
  const folds = 8;
  const foldD = h / folds;
  return (
    <group>
      {/* Top rod */}
      <mesh position={[0, 2.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, h + 0.15, 10]} />
        <meshStandardMaterial color="#666d70" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Pleated fabric folds */}
      {Array.from({ length: folds }).map((_, i) => {
        const z = -h / 2 + foldD * (i + 0.5);
        const xOff = i % 2 === 0 ? 0.03 : -0.03;
        return (
          <mesh key={i} position={[xOff, 1.18, z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.055, 0.065, 2.32, 10]} />
            <meshStandardMaterial color="#75687a" roughness={0.92} />
          </mesh>
        );
      })}
    </group>
  );
};

export const ObstacleModels3D: React.FC<Props> = ({ obstacles }) => {
  return (
    <group name="world-obstacles">
      {obstacles.map((obs) => {
        const pos: [number, number, number] = [obs.x, 0, obs.y];
        const rotY = obs.angleRad ? -obs.angleRad : 0;

        if (obs.objectClass.startsWith('pedestrian')) {
          const shirt =
            obs.objectClass === 'pedestrian_crossing'
              ? '#627c85'
              : obs.objectClass === 'pedestrian_away'
              ? '#6e7378'
              : '#566875';
          return (
            <PedestrianAvatar3D
              key={obs.id}
              x={obs.x}
              y={obs.y}
              vx={obs.vx}
              vy={obs.vy}
              shirtColor={shirt}
            />
          );
        }

        if (obs.objectClass === 'stationary_person') {
          return (
            <PedestrianAvatar3D
              key={obs.id}
              x={obs.x}
              y={obs.y}
              vx={0}
              vy={0}
              shirtColor="#6a757a"
            />
          );
        }

        if (obs.objectClass === 'chair') {
          return (
            <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
              <ChairModel w={obs.width} h={obs.height} />
            </group>
          );
        }

        if (obs.objectClass === 'table') {
          return (
            <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
              <TableModel w={obs.width} h={obs.height} />
            </group>
          );
        }

        if (obs.objectClass === 'moving_cart') {
          return (
            <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
              <ServiceCartModel w={obs.width} h={obs.height} />
            </group>
          );
        }

        if (obs.objectClass === 'glass_door') {
          return (
            <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
              <GlassDoorModel w={obs.width} h={obs.height} />
            </group>
          );
        }

        if (obs.objectClass === 'soft_curtain') {
          return (
            <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
              <SoftCurtainModel h={obs.height} />
            </group>
          );
        }

        if (
          obs.objectClass === 'downward_staircase' ||
          obs.objectClass === 'staircase_landing'
        ) {
          return (
            <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
              <StaircaseModel w={obs.width} h={obs.height} />
            </group>
          );
        }

        if (obs.objectClass === 'floor_opening' || obs.objectClass === 'sudden_dropoff') {
          return (
            <group key={obs.id} position={pos}>
              {/* Recessed floor pit */}
              <mesh position={[0, -0.42, 0]} receiveShadow>
                <boxGeometry args={[obs.width, 0.84, obs.height]} />
                <meshStandardMaterial color="#23282b" roughness={0.95} />
              </mesh>
              {/* Hazard curb rim */}
              <mesh position={[0, 0.02, 0]}>
                <boxGeometry args={[obs.width + 0.08, 0.04, obs.height + 0.08]} />
                <meshStandardMaterial color="#E47771" roughness={0.6} wireframe={false} transparent opacity={0.35} />
              </mesh>
            </group>
          );
        }

        if (obs.objectClass === 'cupboard') {
          return (
            <group key={obs.id} position={pos}>
              <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
                <boxGeometry args={[obs.width, 2.1, obs.height]} />
                <meshStandardMaterial color="#8a6c4e" roughness={0.65} />
              </mesh>
            </group>
          );
        }

        if (obs.objectClass === 'open_cupboard_door') {
          const hElev = obs.topElevationM - obs.elevationM;
          const midY = obs.elevationM + hElev / 2;
          return (
            <group key={obs.id} position={pos}>
              {/* Protruding open door panel at head height */}
              <mesh position={[0, midY, 0]} castShadow>
                <boxGeometry args={[0.05, hElev, obs.height]} />
                <meshStandardMaterial color="#9e7b58" roughness={0.55} />
              </mesh>
              {/* Door handle */}
              <mesh position={[0.04, midY - 0.1, obs.height / 2 - 0.08]}>
                <boxGeometry args={[0.03, 0.14, 0.02]} />
                <meshStandardMaterial color="#d0d5d8" metalness={0.8} roughness={0.25} />
              </mesh>
            </group>
          );
        }

        if (obs.objectClass === 'overhead_beam') {
          const hElev = obs.topElevationM - obs.elevationM;
          const midY = obs.elevationM + hElev / 2;
          return (
            <group key={obs.id} position={pos}>
              <mesh position={[0, midY, 0]} castShadow>
                <boxGeometry args={[obs.width, hElev, obs.height]} />
                <meshStandardMaterial color="#7d858a" metalness={0.4} roughness={0.45} />
              </mesh>
              {/* Suspension rods */}
              <mesh position={[0, obs.topElevationM + 0.4, -obs.height / 2 + 0.1]}>
                <cylinderGeometry args={[0.02, 0.02, 0.8, 8]} />
                <meshStandardMaterial color="#4a5054" metalness={0.6} />
              </mesh>
              <mesh position={[0, obs.topElevationM + 0.4, obs.height / 2 - 0.1]}>
                <cylinderGeometry args={[0.02, 0.02, 0.8, 8]} />
                <meshStandardMaterial color="#4a5054" metalness={0.6} />
              </mesh>
            </group>
          );
        }

        // Default architectural wall / pillar / protrusion / angled_wall
        const heightY = Math.max(0.5, obs.topElevationM - obs.elevationM);
        return (
          <group key={obs.id} position={pos} rotation={[0, rotY, 0]}>
            <mesh position={[0, obs.elevationM + heightY / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[obs.width, heightY, obs.height]} />
              <meshStandardMaterial
                color={obs.objectClass === 'pillar' ? '#c8cbc6' : '#cfd2cd'}
                roughness={0.8}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
