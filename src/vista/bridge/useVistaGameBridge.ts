import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SIM_CONFIG } from '../../simulator/config';
import { FeedbackEngine } from '../../simulator/feedback/feedbackEngine';
import { LocalEnvironmentMapper } from '../../simulator/mapping/occupancy';
import { IndoorNavigationService } from '../../simulator/navigation/indoorNav';
import { simulateCameraPerception } from '../../simulator/perception/cameraModel';
import { predictCollisions } from '../../simulator/prediction/collision';
import { evaluateRisks } from '../../simulator/risk/riskEngine';
import { simulateSensorSuite } from '../../simulator/sensors/sensorSuite';
import { ObjectTracker } from '../../simulator/tracking/tracker';
import { SeededRNG } from '../../simulator/utils/rng';
import {
  FaultInjectionState,
  SensorId,
  SimulationSnapshot,
  UserState,
  WorldObstacle,
} from '../../types/simulation';
import { INDOOR_WINGS, IndoorWingId, findWingAtPosition } from '../../indoor/complexZones';
import { ParticipantTelemetry } from '../../indoor/ParticipantController';

/**
 * Connects the 3D Rapier Indoor Digital Twin (participant position, heading, speed,
 * indoor wing obstacles, and live pedestrian agents) to the VISTA LIVE 10 Hz
 * perception, tracking, CPA/TTC, occupancy, and 7-tier risk engine.
 */
export function useVistaIndoorBridge(initialWingId: IndoorWingId = 'central_atrium') {
  const trackerRef = useRef(new ObjectTracker());
  const mapperRef = useRef(new LocalEnvironmentMapper());
  const feedbackRef = useRef(new FeedbackEngine());
  const navRef = useRef(new IndoorNavigationService());
  const rngRef = useRef(new SeededRNG(202705));

  const participantRef = useRef<ParticipantTelemetry>({
    x: INDOOR_WINGS[initialWingId].spawn.x,
    y: INDOOR_WINGS[initialWingId].spawn.y,
    z: INDOOR_WINGS[initialWingId].spawn.z,
    headingDeg: INDOOR_WINGS[initialWingId].spawn.headingDeg,
    speedMps: 0,
    grounded: true,
    waypointIndex: 0,
    routeCompleted: false,
  });

  const pedsRef = useRef<WorldObstacle[]>([]);
  const faultsRef = useRef<FaultInjectionState>({
    failedSensors: [],
    cameraOccluded: false,
    poorLighting: false,
    disabledBeacons: [],
  });

  const frameRef = useRef(0);

  const evaluateNow = useCallback((): SimulationSnapshot => {
    const t0 = performance.now();
    const p = participantRef.current;
    const frame = (frameRef.current += 1);
    const simTimeSec = Number((frame * 0.1).toFixed(2));
    const wing = findWingAtPosition(p.x, p.z);

    const nearbyObstacles: WorldObstacle[] = [
      ...wing.obstacles,
      ...pedsRef.current,
    ].filter((o) => Math.hypot(o.x - p.x, o.y - p.z) <= 16.0);

    const userState: UserState = {
      x: p.x,
      y: p.z,
      headingDeg: p.headingDeg,
      speedMps: p.speedMps,
      corridorHalfWidthM: 0.45,
      projectedHorizonSec: 3.5,
      trail: [],
    };

    const { readings, imu } = simulateSensorSuite(
      simTimeSec,
      userState,
      nearbyObstacles,
      DEFAULT_SIM_CONFIG,
      faultsRef.current,
      rngRef.current
    );

    const cameraObs = simulateCameraPerception(
      simTimeSec,
      frame,
      userState,
      nearbyObstacles,
      DEFAULT_SIM_CONFIG,
      faultsRef.current,
      rngRef.current
    );

    const tracks = trackerRef.current.update(
      simTimeSec,
      0.1,
      userState,
      cameraObs,
      readings,
      nearbyObstacles,
      DEFAULT_SIM_CONFIG
    );

    const mapping = mapperRef.current.update(
      simTimeSec,
      userState,
      readings,
      imu,
      cameraObs,
      tracks,
      faultsRef.current,
      DEFAULT_SIM_CONFIG
    );

    const predictions = predictCollisions(userState, tracks, DEFAULT_SIM_CONFIG);
    const navigation = navRef.current.update(userState, faultsRef.current);
    const alerts = evaluateRisks(
      simTimeSec,
      predictions,
      mapping,
      readings,
      faultsRef.current,
      navigation
    );
    const activeTopAlert = alerts[0] ?? null;
    const haptic = feedbackRef.current.computeFeedback(
      simTimeSec,
      activeTopAlert,
      mapping.zoneStates
    );

    return {
      frame,
      simTimeSec,
      scenarioId: 'static_corridor',
      seed: 202705,
      user: userState,
      obstacles: nearbyObstacles,
      sensorReadings: readings,
      imu,
      cameraObservations: cameraObs,
      trackedObjects: tracks,
      occupancyGrid: mapping.occupancyGrid,
      zoneStates: mapping.zoneStates,
      corridors: mapping.corridors,
      predictions,
      alerts,
      activeTopAlert,
      haptic,
      feedbackLog: [...feedbackRef.current.getLog()],
      navigation,
      faults: { ...faultsRef.current },
      computeTimeMs: Number((performance.now() - t0).toFixed(2)),
    };
  }, []);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => evaluateNow());

  useEffect(() => {
    const id = window.setInterval(() => {
      setSnapshot(evaluateNow());
    }, 100);
    return () => window.clearInterval(id);
  }, [evaluateNow]);

  const updateParticipantTelemetry = useCallback((t: ParticipantTelemetry) => {
    participantRef.current = t;
  }, []);

  const updatePedestrianObstacles = useCallback((obs: WorldObstacle[]) => {
    pedsRef.current = obs;
  }, []);

  const setFaults = useCallback(
    (updater: (prev: FaultInjectionState) => FaultInjectionState) => {
      faultsRef.current = updater(faultsRef.current);
    },
    []
  );

  const toggleSensorFailure = useCallback(
    (sensorId: SensorId) => {
      setFaults((prev) => ({
        ...prev,
        failedSensors: prev.failedSensors.includes(sensorId)
          ? prev.failedSensors.filter((s) => s !== sensorId)
          : [...prev.failedSensors, sensorId],
      }));
    },
    [setFaults]
  );

  const resetBridge = useCallback(() => {
    trackerRef.current.reset();
    mapperRef.current.reset();
    feedbackRef.current.reset();
    navRef.current.reset();
    frameRef.current = 0;
  }, []);

  return {
    snapshot,
    updateParticipantTelemetry,
    updatePedestrianObstacles,
    setFaults,
    toggleSensorFailure,
    resetBridge,
  };
}
