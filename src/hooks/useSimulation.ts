import { useCallback, useEffect, useRef, useState } from 'react';
import { VistaSimulationEngine } from '../simulator/engine/VistaSimulationEngine';
import { ScenarioId, SensorId, SimulationSnapshot } from '../types/simulation';

export function useSimulation(initialScenario: ScenarioId = 'static_corridor') {
  const engineRef = useRef<VistaSimulationEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new VistaSimulationEngine(initialScenario);
  }

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    engineRef.current!.getSnapshot()
  );
  const [isRunning, setIsRunning] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.5 | 1 | 2>(1);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const lastSpokenIdRef = useRef<string>('');

  const sync = useCallback(() => {
    setSnapshot(engineRef.current!.getSnapshot());
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const intervalMs = Math.round(100 / speedMultiplier);
    const timer = window.setInterval(() => {
      const next = engineRef.current!.step();
      setSnapshot(next);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isRunning, speedMultiplier]);

  // Optional browser-native speech synthesis for critical alerts
  useEffect(() => {
    if (!speechEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const latest = snapshot.feedbackLog[0];
    if (latest && latest.id !== lastSpokenIdRef.current && latest.priority <= 5) {
      lastSpokenIdRef.current = latest.id;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(latest.audioMessage);
        utter.rate = 1.08;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore if speech synthesis is blocked
      }
    }
  }, [snapshot.feedbackLog, speechEnabled]);

  const start = useCallback(() => setIsRunning(true), []);
  const pause = useCallback(() => setIsRunning(false), []);
  const resume = useCallback(() => setIsRunning(true), []);

  const stepOnce = useCallback(() => {
    setIsRunning(false);
    setSnapshot(engineRef.current!.step());
  }, []);

  const reset = useCallback(
    (seed?: number) => {
      setIsRunning(false);
      setSnapshot(engineRef.current!.loadScenario(snapshot.scenarioId, seed ?? snapshot.seed));
    },
    [snapshot.scenarioId, snapshot.seed]
  );

  const selectScenario = useCallback((id: ScenarioId, seed?: number) => {
    setIsRunning(false);
    setSnapshot(engineRef.current!.loadScenario(id, seed));
  }, []);

  const randomizeObstacles = useCallback((seed: number) => {
    setSnapshot(engineRef.current!.addRandomizedObstacles(seed, 4));
  }, []);

  const setUserSpeed = useCallback(
    (speedMps: number) => {
      engineRef.current!.setUserSpeed(speedMps);
      sync();
    },
    [sync]
  );

  const setUserHeading = useCallback(
    (headingDeg: number) => {
      engineRef.current!.setUserHeading(headingDeg);
      sync();
    },
    [sync]
  );

  const toggleSensorFailure = useCallback(
    (sensorId: SensorId) => {
      engineRef.current!.toggleSensorFailure(sensorId);
      sync();
    },
    [sync]
  );

  const setCameraOccluded = useCallback(
    (occluded: boolean) => {
      engineRef.current!.setCameraOccluded(occluded);
      sync();
    },
    [sync]
  );

  const setPoorLighting = useCallback(
    (poor: boolean) => {
      engineRef.current!.setPoorLighting(poor);
      sync();
    },
    [sync]
  );

  const toggleBeaconDisabled = useCallback(
    (beaconId: string) => {
      engineRef.current!.toggleBeaconDisabled(beaconId);
      sync();
    },
    [sync]
  );

  const setNavigationTarget = useCallback(
    (waypointId: string) => {
      engineRef.current!.setNavigationTarget(waypointId);
      sync();
    },
    [sync]
  );

  const triggerNfcScan = useCallback(
    (tagId: string) => {
      engineRef.current!.triggerNfcScan(tagId);
      sync();
    },
    [sync]
  );

  return {
    snapshot,
    isRunning,
    speedMultiplier,
    speechEnabled,
    setSpeedMultiplier,
    setSpeechEnabled,
    start,
    pause,
    resume,
    stepOnce,
    reset,
    selectScenario,
    randomizeObstacles,
    setUserSpeed,
    setUserHeading,
    toggleSensorFailure,
    setCameraOccluded,
    setPoorLighting,
    toggleBeaconDisabled,
    setNavigationTarget,
    triggerNfcScan,
  };
}
