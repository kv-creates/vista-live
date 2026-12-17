import React, { useEffect, useRef } from 'react';
import { Line, OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { RecoveryStateMachine } from '../core/navigation/RecoveryStateMachine';
import { StuckDetectionService } from '../core/navigation/StuckDetectionService';
import { FixedTimestepAccumulator, PHYSICS_PROFILES } from '../core/physics/physicsConfig';
import { DwaLocalPlanner, DwaPlanResult } from '../core/planning/DwaLocalPlanner';
import { RiggedHumanGLB } from '../game/character/RiggedHumanGLB';
import { TrackedObject, WorldObstacle } from '../types/simulation';

export interface ParticipantTelemetry {
  x: number;
  y: number;
  z: number;
  headingDeg: number;
  speedMps: number;
  grounded: boolean;
  waypointIndex: number;
  routeCompleted: boolean;
  plannerStatus?: string;
  timelineEvents?: string[];
}

interface Props {
  spawn: { x: number; y: number; z: number; headingDeg: number };
  waypoints: Array<[number, number]>;
  obstacles: WorldObstacle[];
  perceivedTracks: TrackedObject[];
  dropoffBlocked: boolean;
  generationId: number;
  running: boolean;
  walkingSpeedMps: number;
  simSpeedMultiplier: number;
  followParticipant: boolean;
  showDiagnostics: boolean;
  canePhase: number;
  stuckService: StuckDetectionService;
  recoveryMachine: RecoveryStateMachine;
  onTelemetry: (t: ParticipantTelemetry) => void;
}

/**
 * Closed-Loop Perception-to-Action Participant Controller:
 * PERCEIVED TRACKS + ARCHITECTURAL WALLS
 * -> DWA LOCAL TRAJECTORY PLANNER (candidate trajectories + hysteresis)
 * -> FIXED-TIMESTEP RAPIER CHARACTER CONTROLLER (1/60s)
 * -> COLLISION-CORRECTED MOVEMENT
 * -> ACTUAL VELOCITY -> ANIMATION -> RISK ENGINE.
 */
export const ParticipantController: React.FC<Props> = ({
  spawn,
  waypoints,
  obstacles,
  perceivedTracks,
  dropoffBlocked,
  generationId,
  running,
  walkingSpeedMps,
  simSpeedMultiplier,
  followParticipant,
  showDiagnostics,
  canePhase,
  stuckService,
  recoveryMachine,
  onTelemetry,
}) => {
  const rbRef = useRef<RapierRigidBody>(null);
  const modelGroupRef = useRef<THREE.Group>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { rapier, world } = useRapier();
  const { camera } = useThree();

  const controllerRef = useRef<ReturnType<typeof world.createCharacterController> | null>(null);
  const accumulatorRef = useRef(new FixedTimestepAccumulator());
  const dwaRef = useRef(new DwaLocalPlanner());
  const lastPlanRef = useRef<DwaPlanResult | null>(null);

  const yawRef = useRef<number>((spawn.headingDeg * Math.PI) / 180);
  const velYRef = useRef<number>(0);
  const speedRef = useRef<number>(0);
  const omegaRef = useRef<number>(0);
  const canePhaseRef = useRef<number>(canePhase);
  canePhaseRef.current = canePhase;

  const wpIdxRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);

  const obstaclesRef = useRef<WorldObstacle[]>(obstacles);
  obstaclesRef.current = obstacles;
  const tracksRef = useRef<TrackedObject[]>(perceivedTracks);
  tracksRef.current = perceivedTracks;
  const dropoffRef = useRef<boolean>(dropoffBlocked);
  dropoffRef.current = dropoffBlocked;

  useEffect(() => {
    const profile = PHYSICS_PROFILES.participant;
    const ctrl = world.createCharacterController(profile.collisionOffsetM ?? 0.02);
    ctrl.enableAutostep(profile.stepHeightM ?? 0.32, 0.25, true);
    ctrl.setMaxSlopeClimbAngle(((profile.maxSlopeDeg ?? 45) * Math.PI) / 180);
    ctrl.setMinSlopeSlideAngle((30 * Math.PI) / 180);
    ctrl.enableSnapToGround(profile.groundSnapM ?? 0.35);
    ctrl.setApplyImpulsesToDynamicBodies(true);
    controllerRef.current = ctrl;
    return () => {
      world.removeCharacterController(ctrl);
      controllerRef.current = null;
    };
  }, [world]);

  useEffect(() => {
    accumulatorRef.current.reset();
    dwaRef.current.reset();
    lastPlanRef.current = null;
    if (rbRef.current) {
      rbRef.current.setTranslation({ x: spawn.x, y: spawn.y + 0.85, z: spawn.z }, true);
    }
    yawRef.current = (spawn.headingDeg * Math.PI) / 180;
    velYRef.current = 0;
    speedRef.current = 0;
    omegaRef.current = 0;
    wpIdxRef.current = 0;
    completedRef.current = false;

    const hRad = yawRef.current;
    camera.position.set(
      spawn.x - Math.cos(hRad) * 4.2,
      spawn.y + 2.45,
      spawn.z - Math.sin(hRad) * 4.2
    );
    if (controlsRef.current) {
      controlsRef.current.target.set(
        spawn.x + Math.cos(hRad) * 2.2,
        spawn.y + 1.15,
        spawn.z + Math.sin(hRad) * 2.2
      );
      controlsRef.current.update();
    }
  }, [spawn.x, spawn.y, spawn.z, spawn.headingDeg, generationId, camera]);

  useFrame((_, delta) => {
    const rb = rbRef.current;
    const ctrl = controllerRef.current;
    if (!rb || !ctrl) return;

    const collider = rb.collider(0);
    if (!collider) return;

    if (running) {
      accumulatorRef.current.advance(delta, simSpeedMultiplier, (fixedDt) => {
        const curPos = rb.translation();
        let desiredSpeed = 0;
        let cmdOmega = 0;

        if (!completedRef.current && waypoints.length > 0) {
          if (wpIdxRef.current >= waypoints.length) {
            wpIdxRef.current = waypoints.length - 1;
          }
          const [tx, tz] = waypoints[wpIdxRef.current];
          const dist = Math.hypot(tx - curPos.x, tz - curPos.z);

          if (dist < 0.5) {
            if (wpIdxRef.current < waypoints.length - 1) {
              wpIdxRef.current += 1;
            } else {
              completedRef.current = true;
            }
          }

          if (!completedRef.current) {
            const [curTx, curTz] = waypoints[wpIdxRef.current];
            // The indoor digital twin provides a static floor-plan prior for walls AND mapped
            // furniture. Perceived tracks remain responsible for moving/unmapped objects.
            const mappedStaticObstacles = obstaclesRef.current.filter(
              (o) => o.category === 'static' || o.category === 'ground_hazard'
            );

            const plan = dwaRef.current.plan({
              x: curPos.x,
              z: curPos.z,
              yawRad: yawRef.current,
              currentSpeedMps: speedRef.current,
              currentOmegaRad: omegaRef.current,
              targetX: curTx,
              targetZ: curTz,
              desiredMaxSpeedMps: walkingSpeedMps,
              architecturalWalls: mappedStaticObstacles,
              perceivedTracks: tracksRef.current,
              dropoffBlocked: dropoffRef.current,
            });
            lastPlanRef.current = plan;
            desiredSpeed = plan.cmdSpeedMps;
            cmdOmega = plan.cmdOmegaRadPerSec;
          }
        }

        // Smooth angular & linear velocity application
        omegaRef.current = cmdOmega;
        yawRef.current += cmdOmega * fixedDt;
        speedRef.current = THREE.MathUtils.lerp(
          speedRef.current,
          desiredSpeed,
          Math.min(1, fixedDt * 8)
        );

        const grounded = ctrl.computedGrounded();
        if (grounded && velYRef.current < 0) {
          velYRef.current = -0.5;
        } else {
          velYRef.current = Math.max(-18, velYRef.current - 9.81 * fixedDt);
        }

        const moveX = Math.cos(yawRef.current) * speedRef.current * fixedDt;
        const moveZ = Math.sin(yawRef.current) * speedRef.current * fixedDt;

        ctrl.computeColliderMovement(collider, {
          x: moveX,
          y: velYRef.current * fixedDt,
          z: moveZ,
        });
        const corrected = ctrl.computedMovement();
        const nextX = curPos.x + corrected.x;
        const nextY = curPos.y + corrected.y;
        const nextZ = curPos.z + corrected.z;
        rb.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });

        const actualHorizSpeed = Math.hypot(corrected.x, corrected.z) / fixedDt;
        speedRef.current = actualHorizSpeed;

        const activeWp = waypoints[wpIdxRef.current] ?? [nextX, nextZ];
        const intent =
          completedRef.current
            ? 'AT_DESTINATION'
            : lastPlanRef.current?.pathBlocked
            ? 'WAITING'
            : 'MOVING';

        const stuckRec = stuckService.updateAgent({
          agentId: 'participant',
          simTimeSec: accumulatorRef.current.simTimeSec,
          pos: { x: nextX, y: nextY - 0.85, z: nextZ },
          targetPos: { x: activeWp[0], z: activeWp[1] },
          remainingPathDistM: Math.hypot(activeWp[0] - nextX, activeWp[1] - nextZ),
          actualSpeedMps: actualHorizSpeed,
          desiredSpeedMps: desiredSpeed,
          grounded,
          intent,
          currentSegmentIdx: wpIdxRef.current,
          collisionOccurred: ctrl.numComputedCollisions() > 0,
        });

        if (stuckRec.isStuck) {
          const action = recoveryMachine.determineRecovery(
            stuckRec,
            accumulatorRef.current.simTimeSec,
            obstaclesRef.current
          );
          if (action.clearVelocity) speedRef.current = 0;
          if (action.relocateTo) {
            rb.setNextKinematicTranslation({
              x: action.relocateTo.x,
              y: nextY,
              z: action.relocateTo.z,
            });
          }
          stuckService.recordRecoveryOutcome(
            'participant',
            action.level,
            action.level !== 'RECOVERY_FAILED',
            action.level,
            accumulatorRef.current.simTimeSec
          );
        }
      });
    } else {
      speedRef.current = 0;
    }

    if (modelGroupRef.current) {
      modelGroupRef.current.rotation.y = -yawRef.current;
    }

    const nextPos = rb.translation();
    const feetY = nextPos.y - 0.85;
    const headingDeg = Math.round(((yawRef.current * 180) / Math.PI) % 360);

    onTelemetry({
      x: Number(nextPos.x.toFixed(3)),
      y: Number(feetY.toFixed(3)),
      z: Number(nextPos.z.toFixed(3)),
      headingDeg,
      speedMps: Number(speedRef.current.toFixed(2)),
      grounded: ctrl.computedGrounded(),
      waypointIndex: wpIdxRef.current,
      routeCompleted: completedRef.current,
      plannerStatus: lastPlanRef.current?.statusMessage,
      timelineEvents: lastPlanRef.current?.timelineEvents,
    });

    if (followParticipant && controlsRef.current) {
      const hRad = yawRef.current;
      const targetLook = new THREE.Vector3(
        nextPos.x + Math.cos(hRad) * 1.8,
        feetY + 1.2,
        nextPos.z + Math.sin(hRad) * 1.8
      );
      const idealCam = new THREE.Vector3(
        nextPos.x - Math.cos(hRad) * 4.1,
        feetY + 2.4,
        nextPos.z - Math.sin(hRad) * 4.1
      );

      const dir = idealCam.clone().sub(targetLook);
      const maxLen = dir.length();
      if (maxLen > 0.2) {
        dir.normalize();
        const ray = new rapier.Ray(targetLook, dir);
        const hit = world.castRay(ray, maxLen, true, undefined, undefined, collider);
        if (hit && hit.timeOfImpact < maxLen - 0.2) {
          idealCam.copy(targetLook).addScaledVector(dir, Math.max(1.0, hit.timeOfImpact - 0.2));
        }
      }

      const alpha = Math.min(1, delta * 3.5);
      camera.position.lerp(idealCam, alpha);
      controlsRef.current.target.lerp(targetLook, alpha);
      controlsRef.current.update();
    }
  });

  const plan = lastPlanRef.current;

  return (
    <>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2 - 0.05}
        minDistance={1.8}
        maxDistance={32}
      />
      <RigidBody
        ref={rbRef}
        type="kinematicPosition"
        colliders={false}
        position={[spawn.x, spawn.y + 0.85, spawn.z]}
        enabledRotations={[false, false, false]}
      >
        <CapsuleCollider args={[0.58, 0.27]} />
        <group ref={modelGroupRef} position={[0, -0.85, 0]}>
          <RiggedHumanGLB
            variant="xbot"
            getSpeedMps={() => speedRef.current}
            isParticipant={true}
            canePhaseGetter={() => canePhaseRef.current}
            tintColor="#3c6670"
          />
        </group>
      </RigidBody>

      {/* Developer Debug: DWA Candidate & Chosen Trajectories + Inflated Boundaries */}
      {showDiagnostics && plan && (
        <group name="dwa-debug-trajectories">
          {plan.candidates
            .filter((_, idx) => idx % 3 === 0)
            .map((c, idx) => (
              <Line
                key={idx}
                points={c.points.map(([px, pz]) => [px, 0.05, pz])}
                color={c.valid ? '#64748b' : '#E47771'}
                lineWidth={1}
                transparent
                opacity={0.35}
              />
            ))}
          {plan.chosenCandidate && (
            <Line
              points={plan.chosenCandidate.points.map(([px, pz]) => [px, 0.08, pz])}
              color="#79C8CE"
              lineWidth={3}
            />
          )}
          {plan.inflatedObstacles.map((inf) => (
            <mesh key={`inf-${inf.id}`} position={[inf.x, 0.03, inf.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[inf.halfW * 2, inf.halfD * 2]} />
              <meshBasicMaterial
                color={inf.isDynamic ? '#E7B76A' : '#E47771'}
                wireframe
                transparent
                opacity={0.45}
              />
            </mesh>
          ))}
        </group>
      )}
    </>
  );
};
