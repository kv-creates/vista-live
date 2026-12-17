import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { simHeadingToThreeRotY, simToWorld } from './coords';

interface UserAvatarProps {
  x: number;
  y: number;
  headingDeg: number;
  speedMps: number;
  canePhase: number;
}

/**
 * Articulated 3D Visually Impaired User Avatar holding a white cane with red tip.
 */
export const UserAvatar3D: React.FC<UserAvatarProps> = ({
  x,
  y,
  headingDeg,
  speedMps,
  canePhase,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const caneGroupRef = useRef<THREE.Group>(null);
  const walkClockRef = useRef(0);

  useFrame((_, delta) => {
    const [wx, wy, wz] = simToWorld(x, y, 0);
    if (groupRef.current) {
      groupRef.current.position.lerp(new THREE.Vector3(wx, wy, wz), 0.35);
      const targetRot = simHeadingToThreeRotY(headingDeg);
      groupRef.current.rotation.y = targetRot;
    }

    if (speedMps > 0.05) {
      walkClockRef.current += delta * speedMps * 4.5;
    }
    const swing = speedMps > 0.05 ? Math.sin(walkClockRef.current) * 0.42 : 0;

    if (leftLegRef.current) leftLegRef.current.rotation.z = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.z = -swing;
    if (leftArmRef.current) leftArmRef.current.rotation.z = -swing * 0.6;
    if (caneGroupRef.current) {
      // Smooth white-cane sweep driven by IMU canePhase
      caneGroupRef.current.rotation.y = Math.sin(canePhase) * 0.32;
    }
  });

  return (
    <group ref={groupRef} position={[x, 0, y]}>
      {/* Torso (Teal-slate jacket) */}
      <mesh position={[0, 1.12, 0]} castShadow>
        <capsuleGeometry args={[0.17, 0.42, 8, 16]} />
        <meshStandardMaterial color="#3c6670" roughness={0.65} />
      </mesh>

      {/* Chest Sensor Pod (VISTA LIVE Wearable Unit) */}
      <mesh position={[0.17, 1.18, 0]} castShadow>
        <boxGeometry args={[0.06, 0.14, 0.18]} />
        <meshStandardMaterial color="#1b2226" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0.205, 1.2, 0]}>
        <sphereGeometry args={[0.02, 12, 12]} />
        <meshStandardMaterial color="#79C8CE" emissive="#79C8CE" emissiveIntensity={1.2} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.125, 16, 16]} />
        <meshStandardMaterial color="#d8b49a" roughness={0.7} />
      </mesh>
      {/* Sunglasses */}
      <mesh position={[0.11, 1.57, 0]}>
        <boxGeometry args={[0.04, 0.04, 0.16]} />
        <meshStandardMaterial color="#181c1f" roughness={0.2} metalness={0.5} />
      </mesh>

      {/* Left Arm */}
      <group ref={leftArmRef} position={[0, 1.32, -0.22]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.055, 0.36, 6, 12]} />
          <meshStandardMaterial color="#3c6670" roughness={0.65} />
        </mesh>
      </group>

      {/* Right Arm + White Cane */}
      <group position={[0, 1.32, 0.22]}>
        <mesh position={[0.12, -0.2, 0]} rotation={[0, 0, 0.5]} castShadow>
          <capsuleGeometry args={[0.055, 0.36, 6, 12]} />
          <meshStandardMaterial color="#3c6670" roughness={0.65} />
        </mesh>

        {/* White Cane */}
        <group ref={caneGroupRef} position={[0.24, -0.34, 0]}>
          <mesh position={[0.42, -0.28, 0]} rotation={[0, 0, 0.96]} castShadow>
            <cylinderGeometry args={[0.012, 0.01, 1.15, 10]} />
            <meshStandardMaterial color="#f5f5f2" roughness={0.3} />
          </mesh>
          {/* Red cane tip */}
          <mesh position={[0.85, -0.57, 0]} rotation={[0, 0, 0.96]}>
            <cylinderGeometry args={[0.013, 0.013, 0.14, 10]} />
            <meshStandardMaterial color="#E47771" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* Left Leg */}
      <group ref={leftLegRef} position={[0, 0.78, -0.1]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.6, 6, 12]} />
          <meshStandardMaterial color="#2a3136" roughness={0.8} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0, 0.78, 0.1]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.6, 6, 12]} />
          <meshStandardMaterial color="#2a3136" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
};

interface PedestrianProps {
  x: number;
  y: number;
  vx: number;
  vy: number;
  shirtColor?: string;
}

/**
 * Articulated 3D Pedestrian with walking gait synchronized to velocity.
 */
export const PedestrianAvatar3D: React.FC<PedestrianProps> = ({
  x,
  y,
  vx,
  vy,
  shirtColor = '#5b6b78',
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const walkClockRef = useRef(0);

  const speed = Math.hypot(vx, vy);
  const headingRad = speed > 0.02 ? -Math.atan2(vy, vx) : Math.PI;

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.position.lerp(new THREE.Vector3(x, 0, y), 0.35);
      groupRef.current.rotation.y = headingRad;
    }
    if (speed > 0.05) {
      walkClockRef.current += delta * speed * 4.5;
    }
    const swing = speed > 0.05 ? Math.sin(walkClockRef.current) * 0.45 : 0;
    if (leftLegRef.current) leftLegRef.current.rotation.z = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.z = -swing;
  });

  return (
    <group ref={groupRef} position={[x, 0, y]}>
      <mesh position={[0, 1.12, 0]} castShadow>
        <capsuleGeometry args={[0.165, 0.42, 8, 16]} />
        <meshStandardMaterial color={shirtColor} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#cfa78c" roughness={0.75} />
      </mesh>
      <group ref={leftLegRef} position={[0, 0.78, -0.095]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.6, 6, 12]} />
          <meshStandardMaterial color="#2f353b" roughness={0.85} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0, 0.78, 0.095]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.6, 6, 12]} />
          <meshStandardMaterial color="#2f353b" roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
};
