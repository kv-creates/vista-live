import React, { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { degToRad } from '../simulator/utils/rng';
import { ViewMode3D } from './coords';

interface Props {
  userX: number;
  userY: number;
  headingDeg: number;
  viewMode: ViewMode3D;
  followUser: boolean;
  resetSignal: number;
}

export const CameraRig3D: React.FC<Props> = ({
  userX,
  userY,
  headingDeg,
  viewMode,
  followUser,
  resetSignal,
}) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());

  // Snap or reset camera when mode changes or resetSignal increments
  useEffect(() => {
    const hRad = degToRad(headingDeg);
    if (viewMode === 'top_down') {
      desiredPos.current.set(userX + 0.01, 12.5, userY + 0.01);
      desiredTarget.current.set(userX + 2.5 * Math.cos(hRad), 0, userY + 2.5 * Math.sin(hRad));
    } else if (viewMode === 'perception') {
      desiredPos.current.set(
        userX - Math.cos(hRad) * 3.8,
        3.2,
        userY - Math.sin(hRad) * 3.8
      );
      desiredTarget.current.set(
        userX + Math.cos(hRad) * 3.0,
        1.0,
        userY + Math.sin(hRad) * 3.0
      );
    } else {
      // WORLD VIEW: cinematic third-person slightly above & behind user
      desiredPos.current.set(
        userX - Math.cos(hRad) * 3.4,
        2.35,
        userY - Math.sin(hRad) * 3.4
      );
      desiredTarget.current.set(
        userX + Math.cos(hRad) * 3.2,
        1.1,
        userY + Math.sin(hRad) * 3.2
      );
    }

    if (resetSignal > 0) {
      camera.position.copy(desiredPos.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTarget.current);
        controlsRef.current.update();
      }
    }
  }, [viewMode, resetSignal, camera, userX, userY, headingDeg]);

  useFrame((_, delta) => {
    if (!followUser || !controlsRef.current) return;
    const hRad = degToRad(headingDeg);

    if (viewMode === 'top_down') {
      desiredPos.current.set(userX + 0.01, 12.5, userY + 0.01);
      desiredTarget.current.set(userX + 2.5 * Math.cos(hRad), 0, userY + 2.5 * Math.sin(hRad));
    } else if (viewMode === 'perception') {
      desiredPos.current.set(
        userX - Math.cos(hRad) * 3.8,
        3.2,
        userY - Math.sin(hRad) * 3.8
      );
      desiredTarget.current.set(
        userX + Math.cos(hRad) * 3.0,
        1.0,
        userY + Math.sin(hRad) * 3.0
      );
    } else {
      desiredPos.current.set(
        userX - Math.cos(hRad) * 3.4,
        2.35,
        userY - Math.sin(hRad) * 3.4
      );
      desiredTarget.current.set(
        userX + Math.cos(hRad) * 3.2,
        1.1,
        userY + Math.sin(hRad) * 3.2
      );
    }

    const alpha = Math.min(1, delta * 3.5);
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={1.5}
      maxDistance={22}
    />
  );
};
