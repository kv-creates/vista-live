import {
  FaultInjectionState,
  ScenarioId,
  SensorId,
  SimulationConfig,
  SimulationSnapshot,
  UserState,
  WorldObstacle,
} from '../../types/simulation';
import { DEFAULT_SIM_CONFIG } from '../config';
import { FeedbackEngine } from '../feedback/feedbackEngine';
import { LocalEnvironmentMapper } from '../mapping/occupancy';
import { IndoorNavigationService } from '../navigation/indoorNav';
import { simulateCameraPerception } from '../perception/cameraModel';
import { predictCollisions } from '../prediction/collision';
import { evaluateRisks } from '../risk/riskEngine';
import { simulateSensorSuite } from '../sensors/sensorSuite';
import { ObjectTracker } from '../tracking/tracker';
import { SeededRNG, clamp, degToRad } from '../utils/rng';
import { SCENARIOS, generateRandomizedObstacles } from '../world/scenarios';

export class VistaSimulationEngine {
  private config: SimulationConfig;
  private rng: SeededRNG;
  private tracker = new ObjectTracker();
  private mapper = new LocalEnvironmentMapper();
  private feedback = new FeedbackEngine();
  private nav = new IndoorNavigationService();

  private scenarioId: ScenarioId = 'static_corridor';
  private frame = 0;
  private simTimeSec = 0;
  private user!: UserState;
  private obstacles: WorldObstacle[] = [];
  private faults: FaultInjectionState = {
    failedSensors: [],
    cameraOccluded: false,
    poorLighting: false,
    disabledBeacons: [],
  };
  private lastSnapshot!: SimulationSnapshot;

  constructor(initialScenario: ScenarioId = 'static_corridor', config?: Partial<SimulationConfig>) {
    this.config = { ...DEFAULT_SIM_CONFIG, ...config };
    this.rng = new SeededRNG(this.config.seed);
    this.loadScenario(initialScenario, this.config.seed);
  }

  loadScenario(scenarioId: ScenarioId, seed = this.config.seed): SimulationSnapshot {
    const def = SCENARIOS[scenarioId];
    this.scenarioId = scenarioId;
    this.config.seed = seed;
    this.config.worldWidthM = def.worldWidthM;
    this.config.worldHeightM = def.worldHeightM;
    this.rng = new SeededRNG(seed);

    this.frame = 0;
    this.simTimeSec = 0;
    this.user = {
      ...def.initialUser,
      trail: [{ x: def.initialUser.x, y: def.initialUser.y }],
    };
    this.obstacles = def.obstacles.map((o) => ({ ...o }));
    this.faults = {
      failedSensors: [...(def.initialFaults?.failedSensors ?? [])],
      cameraOccluded: def.initialFaults?.cameraOccluded ?? false,
      poorLighting: def.initialFaults?.poorLighting ?? false,
      disabledBeacons: [...(def.initialFaults?.disabledBeacons ?? [])],
    };

    this.tracker.reset();
    this.mapper.reset();
    this.feedback.reset();
    this.nav.reset();

    return this.evaluateFrame(0);
  }

  addRandomizedObstacles(seed: number, count = 4): SimulationSnapshot {
    const extra = generateRandomizedObstacles(seed, count);
    // Keep base walls/hazards and replace previous random ones
    this.obstacles = [
      ...this.obstacles.filter((o) => !o.id.startsWith('rand-obs-')),
      ...extra,
    ];
    return this.evaluateFrame(0);
  }

  setUserSpeed(speedMps: number): void {
    this.user.speedMps = clamp(speedMps, 0, 2.2);
    this.evaluateFrame(0);
  }

  setUserHeading(headingDeg: number): void {
    this.user.headingDeg = headingDeg;
    this.evaluateFrame(0);
  }

  toggleSensorFailure(sensorId: SensorId): void {
    if (this.faults.failedSensors.includes(sensorId)) {
      this.faults.failedSensors = this.faults.failedSensors.filter((s) => s !== sensorId);
    } else {
      this.faults.failedSensors = [...this.faults.failedSensors, sensorId];
    }
    this.evaluateFrame(0);
  }

  setCameraOccluded(occluded: boolean): void {
    this.faults.cameraOccluded = occluded;
    this.evaluateFrame(0);
  }

  setPoorLighting(poor: boolean): void {
    this.faults.poorLighting = poor;
    this.evaluateFrame(0);
  }

  toggleBeaconDisabled(beaconId: string): void {
    if (this.faults.disabledBeacons.includes(beaconId)) {
      this.faults.disabledBeacons = this.faults.disabledBeacons.filter((b) => b !== beaconId);
    } else {
      this.faults.disabledBeacons = [...this.faults.disabledBeacons, beaconId];
    }
    this.evaluateFrame(0);
  }

  setNavigationTarget(waypointId: string): void {
    this.nav.setTarget(waypointId);
    this.evaluateFrame(0);
  }

  triggerNfcScan(tagId: string): void {
    this.nav.triggerNfcScan(tagId, this.simTimeSec);
    this.evaluateFrame(0);
  }

  getConfig(): SimulationConfig {
    return this.config;
  }

  getSnapshot(): SimulationSnapshot {
    return this.lastSnapshot;
  }

  /**
   * Advances simulation by one deterministic frame (dtSec = 0.1s by default).
   */
  step(): SimulationSnapshot {
    const dt = this.config.dtSec;
    this.frame += 1;
    this.simTimeSec = Number((this.frame * dt).toFixed(2));

    // 1. Advance user along heading (stop if reaching world boundary)
    const hRad = degToRad(this.user.headingDeg);
    const nextX = this.user.x + Math.cos(hRad) * this.user.speedMps * dt;
    const nextY = this.user.y + Math.sin(hRad) * this.user.speedMps * dt;
    if (
      nextX >= 0.6 &&
      nextX <= this.config.worldWidthM - 0.6 &&
      nextY >= 0.6 &&
      nextY <= this.config.worldHeightM - 0.6
    ) {
      this.user.x = Number(nextX.toFixed(3));
      this.user.y = Number(nextY.toFixed(3));
    }

    if (this.frame % 3 === 0) {
      this.user.trail = [
        ...this.user.trail.slice(-60),
        { x: this.user.x, y: this.user.y },
      ];
    }

    // 2. Advance dynamic obstacles with patrol-bound reversal
    for (const obs of this.obstacles) {
      if (obs.vx === 0 && obs.vy === 0) continue;
      obs.x = Number((obs.x + obs.vx * dt).toFixed(3));
      obs.y = Number((obs.y + obs.vy * dt).toFixed(3));

      if (obs.patrolBounds) {
        if (obs.x <= obs.patrolBounds.minX || obs.x >= obs.patrolBounds.maxX) {
          obs.vx = -obs.vx;
          obs.x = clamp(obs.x, obs.patrolBounds.minX, obs.patrolBounds.maxX);
        }
        if (obs.y <= obs.patrolBounds.minY || obs.y >= obs.patrolBounds.maxY) {
          obs.vy = -obs.vy;
          obs.y = clamp(obs.y, obs.patrolBounds.minY, obs.patrolBounds.maxY);
        }
      }
    }

    return this.evaluateFrame(dt);
  }

  private evaluateFrame(dtSec: number): SimulationSnapshot {
    const t0 = performance.now();

    // 1. ENVIRONMENT CAPTURE: 5-direction sensors + IMU
    const { readings, imu } = simulateSensorSuite(
      this.simTimeSec,
      this.user,
      this.obstacles,
      this.config,
      this.faults,
      this.rng
    );

    // 2. OBJECT RECOGNITION (Simulated edge-AI abstraction)
    const cameraObs = simulateCameraPerception(
      this.simTimeSec,
      this.frame,
      this.user,
      this.obstacles,
      this.config,
      this.faults,
      this.rng
    );

    // 3. OBJECT TRACKING & DISTANCE ESTIMATION
    const tracks = this.tracker.update(
      this.simTimeSec,
      dtSec || this.config.dtSec,
      this.user,
      cameraObs,
      readings,
      this.obstacles,
      this.config
    );

    // 4. LOCAL ENVIRONMENT MODEL & WALKABLE-SPACE ASSESSMENT
    const mapping = this.mapper.update(
      this.simTimeSec,
      this.user,
      readings,
      imu,
      cameraObs,
      tracks,
      this.faults,
      this.config
    );

    // 5. TRAJECTORY PREDICTION & TTC/CPA
    const predictions = predictCollisions(this.user, tracks, this.config);

    // 6. INDOOR NAVIGATION (BLE + NFC)
    const navigation = this.nav.update(this.user, this.faults);

    // 7. RISK ASSESSMENT (7-tier priority)
    const alerts = evaluateRisks(
      this.simTimeSec,
      predictions,
      mapping,
      readings,
      this.faults,
      navigation
    );
    const activeTopAlert = alerts.length > 0 ? alerts[0] : null;

    // 8. HAPTIC / AUDIO GUIDANCE
    const haptic = this.feedback.computeFeedback(
      this.simTimeSec,
      activeTopAlert,
      mapping.zoneStates
    );

    const computeTimeMs = Number((performance.now() - t0).toFixed(2));

    this.lastSnapshot = {
      frame: this.frame,
      simTimeSec: this.simTimeSec,
      scenarioId: this.scenarioId,
      seed: this.config.seed,
      user: { ...this.user, trail: [...this.user.trail] },
      obstacles: this.obstacles.map((o) => ({ ...o })),
      sensorReadings: readings,
      imu,
      cameraObservations: cameraObs,
      trackedObjects: tracks.map((t) => ({ ...t })),
      occupancyGrid: mapping.occupancyGrid,
      zoneStates: mapping.zoneStates,
      corridors: mapping.corridors,
      predictions,
      alerts,
      activeTopAlert,
      haptic,
      feedbackLog: [...this.feedback.getLog()],
      navigation,
      faults: {
        failedSensors: [...this.faults.failedSensors],
        cameraOccluded: this.faults.cameraOccluded,
        poorLighting: this.faults.poorLighting,
        disabledBeacons: [...this.faults.disabledBeacons],
      },
      computeTimeMs,
    };

    return this.lastSnapshot;
  }
}
