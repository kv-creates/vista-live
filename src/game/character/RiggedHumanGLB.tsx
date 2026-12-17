import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';

export type HumanModelVariant = 'soldier' | 'xbot';

const MODEL_PATHS: Record<HumanModelVariant, string> = {
  soldier: `${import.meta.env.BASE_URL}models/Soldier.glb`,
  xbot: `${import.meta.env.BASE_URL}models/Xbot.glb`,
};

interface RiggedHumanProps {
  variant: HumanModelVariant;
  /** Instantaneous speed getter (m/s) read at 60 Hz inside useFrame to eliminate foot sliding */
  getSpeedMps: () => number;
  isParticipant?: boolean;
  canePhaseGetter?: () => number;
  tintColor?: string;
}

/**
 * Loads MIT-licensed rigged humanoid GLBs (Xbot.glb or Soldier.glb),
 * uses each skeleton's own native Idle/Walk clips (zero cross-skeleton pitch mismatch),
 * blends animations smoothly based on physics/crowd velocity,
 * and attaches a conventional white cane to mixamorig:RightHand for the participant.
 */
export const RiggedHumanGLB: React.FC<RiggedHumanProps> = ({
  variant,
  getSpeedMps,
  isParticipant = false,
  canePhaseGetter,
  tintColor,
}) => {
  const gltf = useGLTF(MODEL_PATHS[variant]);

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          // Natural matte clothing/surface PBR refinement (removes metallic mannequin sheen)
          mat.roughness = Math.max(0.74, mat.roughness ?? 0.78);
          mat.metalness = Math.min(0.06, mat.metalness ?? 0.04);
          if (tintColor) {
            mat.color.lerp(new THREE.Color(tintColor), 0.42);
          }
          mesh.material = mat;
        }
      }
    });
    return clone;
  }, [gltf.scene, tintColor]);

  const caneRef = useMemo(() => {
    if (!isParticipant) return null;
    const caneGroup = new THREE.Group();
    caneGroup.name = 'white-cane-attachment';

    const shaftGeo = new THREE.CylinderGeometry(0.011, 0.009, 1.18, 10);
    const shaftMat = new THREE.MeshStandardMaterial({ color: '#f5f5f2', roughness: 0.25 });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(0, 0.56, 0.06);
    shaft.rotation.x = 0.72;
    shaft.castShadow = true;

    const tipGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 10);
    const tipMat = new THREE.MeshStandardMaterial({ color: '#E47771', roughness: 0.35 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.set(0, 0.95, 0.46);
    tip.rotation.x = 0.72;

    caneGroup.add(shaft, tip);
    return caneGroup;
  }, [isParticipant]);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const idleActionRef = useRef<THREE.AnimationAction | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);
  const rightHandBoneRef = useRef<THREE.Object3D | null>(null);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;

    const clips = gltf.animations;
    const idleClip = clips.find((c) => /^idle$/i.test(c.name)) || clips[0];
    const walkClip = clips.find((c) => /^walk$/i.test(c.name)) || clips[1] || clips[0];

    if (idleClip) {
      const idleAction = mixer.clipAction(idleClip);
      idleAction.play();
      idleActionRef.current = idleAction;
    }
    if (walkClip) {
      const walkAction = mixer.clipAction(walkClip);
      walkAction.play();
      walkAction.setEffectiveWeight(0);
      walkActionRef.current = walkAction;
    }

    if (isParticipant && caneRef) {
      let handBone: THREE.Object3D | null = null;
      clonedScene.traverse((obj) => {
        if (!handBone && /RightHand$/i.test(obj.name)) {
          handBone = obj;
        }
      });
      if (handBone) {
        (handBone as THREE.Object3D).add(caneRef);
        rightHandBoneRef.current = handBone;
      }
    }

    return () => {
      if (rightHandBoneRef.current && caneRef) {
        rightHandBoneRef.current.remove(caneRef);
      }
      mixer.stopAllAction();
    };
  }, [clonedScene, gltf.animations, isParticipant, caneRef]);

  useFrame((_, delta) => {
    if (!mixerRef.current) return;
    const speedMps = getSpeedMps();
    const isMoving = speedMps > 0.06;
    const walkWeight = THREE.MathUtils.clamp(speedMps / 1.0, 0, 1);

    if (idleActionRef.current && walkActionRef.current) {
      const curWalk = walkActionRef.current.getEffectiveWeight();
      const nextWalk = THREE.MathUtils.lerp(curWalk, isMoving ? walkWeight : 0, Math.min(1, delta * 9));
      walkActionRef.current.setEffectiveWeight(nextWalk);
      idleActionRef.current.setEffectiveWeight(1 - nextWalk);
      walkActionRef.current.timeScale = isMoving ? Math.max(0.65, speedMps / 1.05) : 1.0;
    }

    if (caneRef && isParticipant && canePhaseGetter) {
      caneRef.rotation.z = Math.sin(canePhaseGetter()) * 0.22;
    }

    mixerRef.current.update(delta);
  });

  // Soldier faces -Z, Xbot faces +Z; align both to face +X (headingDeg = 0)
  const modelRotY = variant === 'soldier' ? -Math.PI / 2 : Math.PI / 2;

  return (
    <group rotation={[0, modelRotY, 0]} scale={variant === 'xbot' ? 0.98 : 1.0}>
      <primitive object={clonedScene} />
    </group>
  );
};

useGLTF.preload(MODEL_PATHS.soldier);
useGLTF.preload(MODEL_PATHS.xbot);
