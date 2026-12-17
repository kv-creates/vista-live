import React, { useMemo } from 'react';
import * as THREE from 'three';
import { WorldObstacle } from '../types/simulation';

function createTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4d6d2';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 136, 138, 0.22)' : 'rgba(245, 245, 240, 0.28)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(120, 126, 128, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 512, 512);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Props {
  groundHazards?: WorldObstacle[];
}

export const CorridorEnvironment: React.FC<Props> = ({ groundHazards = [] }) => {
  const floorTex = useMemo(() => createTileTexture(), []);
  const primaryPit = groundHazards[0];

  // World floor bounds: X in [-2, 18] (w=20), Z in [-1, 11] (d=12)
  const renderFloor = () => {
    if (!primaryPit) {
      return (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8, -0.005, 5]} receiveShadow>
          <planeGeometry args={[20, 12]} />
          <meshStandardMaterial map={floorTex} roughness={0.55} metalness={0.05} color="#d8dad6" />
        </mesh>
      );
    }

    // Cut out a clean rectangular opening around primaryPit so descending steps are visible!
    const minX = -2;
    const maxX = 18;
    const minZ = -1;
    const maxZ = 11;
    const hMinX = primaryPit.x - primaryPit.width / 2;
    const hMaxX = primaryPit.x + primaryPit.width / 2;
    const hMinZ = primaryPit.y - primaryPit.height / 2;
    const hMaxZ = primaryPit.y + primaryPit.height / 2;

    const slabs: Array<{ cx: number; cz: number; w: number; d: number }> = [
      // Left slab (minX..hMinX)
      { cx: (minX + hMinX) / 2, cz: (minZ + maxZ) / 2, w: hMinX - minX, d: maxZ - minZ },
      // Right slab (hMaxX..maxX)
      { cx: (hMaxX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - hMaxX, d: maxZ - minZ },
      // North middle slab (hMinX..hMaxX, minZ..hMinZ)
      { cx: (hMinX + hMaxX) / 2, cz: (minZ + hMinZ) / 2, w: hMaxX - hMinX, d: hMinZ - minZ },
      // South middle slab (hMinX..hMaxX, hMaxZ..maxZ)
      { cx: (hMinX + hMaxX) / 2, cz: (hMaxZ + maxZ) / 2, w: hMaxX - hMinX, d: maxZ - hMaxZ },
    ];

    return (
      <group>
        {slabs
          .filter((s) => s.w > 0.01 && s.d > 0.01)
          .map((s, idx) => (
            <mesh
              key={idx}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[s.cx, -0.005, s.cz]}
              receiveShadow
            >
              <planeGeometry args={[s.w, s.d]} />
              <meshStandardMaterial roughness={0.58} metalness={0.05} color="#cfd2cd" />
            </mesh>
          ))}
      </group>
    );
  };

  return (
    <group name="university-corridor">
      {renderFloor()}

      {/* Outer Architectural North Wall (z = 1.35) */}
      <group position={[8, 1.5, 1.35]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[18, 3.0, 0.22]} />
          <meshStandardMaterial color="#e3e4df" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.35, 0.12]}>
          <boxGeometry args={[18, 0.12, 0.04]} />
          <meshStandardMaterial color="#8f7256" roughness={0.65} />
        </mesh>
        <mesh position={[0, -1.42, 0.12]}>
          <boxGeometry args={[18, 0.16, 0.03]} />
          <meshStandardMaterial color="#4a5054" roughness={0.7} />
        </mesh>
        {[3.5, 7.5, 11.5, 15.0].map((wx) => (
          <group key={wx} position={[wx - 8, 0.35, 0.12]}>
            <mesh>
              <boxGeometry args={[1.9, 1.1, 0.03]} />
              <meshPhysicalMaterial
                color="#c6dce4"
                roughness={0.1}
                metalness={0.1}
                transmission={0.35}
                transparent
                opacity={0.75}
              />
            </mesh>
            <mesh position={[0, 0, -0.01]}>
              <boxGeometry args={[2.0, 1.2, 0.02]} />
              <meshStandardMaterial color="#525a5e" metalness={0.4} roughness={0.4} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Outer Architectural South Wall (z = 8.65) */}
      <group position={[8, 1.5, 8.65]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[18, 3.0, 0.22]} />
          <meshStandardMaterial color="#dddfda" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.35, -0.12]}>
          <boxGeometry args={[18, 0.12, 0.04]} />
          <meshStandardMaterial color="#8f7256" roughness={0.65} />
        </mesh>
        <mesh position={[0, -1.42, -0.12]}>
          <boxGeometry args={[18, 0.16, 0.03]} />
          <meshStandardMaterial color="#4a5054" roughness={0.7} />
        </mesh>
        {[4.2, 12.2].map((dx) => (
          <group key={dx} position={[dx - 8, -0.42, -0.12]}>
            <mesh>
              <boxGeometry args={[1.05, 2.15, 0.05]} />
              <meshStandardMaterial color="#7d6148" roughness={0.6} />
            </mesh>
            <mesh position={[0.38, 0, -0.04]}>
              <boxGeometry args={[0.12, 0.04, 0.06]} />
              <meshStandardMaterial color="#c9ced1" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Ceiling Beams & Warm Linear LED Fixtures */}
      {[2.5, 6.0, 9.5, 13.0].map((cx) => (
        <group key={cx} position={[cx, 2.92, 5]}>
          <mesh>
            <boxGeometry args={[0.25, 0.16, 7.3]} />
            <meshStandardMaterial color="#c7cac5" roughness={0.8} />
          </mesh>
          <mesh position={[0.5, -0.04, 0]}>
            <boxGeometry args={[0.18, 0.05, 2.6]} />
            <meshStandardMaterial color="#fffcf5" emissive="#fff6e3" emissiveIntensity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
