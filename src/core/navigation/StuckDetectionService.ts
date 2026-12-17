export type AgentIntentState =
  | 'MOVING'
  | 'YIELDING'
  | 'WAITING'
  | 'AT_DESTINATION'
  | 'STATIONARY_BY_DESIGN';

export type StuckReasonCode =
  | 'NONE'
  | 'NO_PROGRESS_AGAINST_OBSTACLE'
  | 'DEADLOCK_OR_CORNER'
  | 'OFF_GROUND_OR_UNSTABLE';

export type RecoveryLevel =
  | 'NONE'
  | 'LEVEL_1_MOVEMENT_RESET'
  | 'LEVEL_2_LOCAL_REPLAN'
  | 'LEVEL_3_AVOIDANCE_RESET'
  | 'LEVEL_4_CONTROLLED_RELOCATION'
  | 'RECOVERY_FAILED';

export interface AgentProgressRecord {
  agentId: string;
  currentPos: { x: number; y: number; z: number };
  previousPos: { x: number; y: number; z: number };
  anchorPos: { x: number; z: number };
  targetPos: { x: number; z: number };
  remainingPathDistM: number;
  actualSpeedMps: number;
  desiredSpeedMps: number;
  grounded: boolean;
  currentSegmentIdx: number;
  navPolyId: number | null;
  lastProgressTimeSec: number;
  collisionCount: number;
  stuckDurationSec: number;
  isStuck: boolean;
  reasonCode: StuckReasonCode;
  recoveryAttempts: number;
  currentRecoveryLevel: RecoveryLevel;
  lastRecoveryResult: string;
}

export interface StuckConfig {
  progressWindowSec: number; // default 2.0s
  minProgressDisplacementM: number; // default 0.18m over window
  minDesiredSpeedMps: number; // default 0.15 m/s
  destinationArrivalRadiusM: number; // default 0.45m
}

export const DEFAULT_STUCK_CONFIG: StuckConfig = {
  progressWindowSec: 2.0,
  minProgressDisplacementM: 0.18,
  minDesiredSpeedMps: 0.15,
  destinationArrivalRadiusM: 0.45,
};

/**
 * Reusable StuckDetectionService for all moving participants and pedestrian agents.
 * Uses progress-window displacement rather than instantaneous speed, and never
 * misclassifies intentional waiting, yielding, or arrival as a stuck failure.
 */
export class StuckDetectionService {
  private records = new Map<string, AgentProgressRecord>();
  private config: StuckConfig;

  constructor(config: Partial<StuckConfig> = {}) {
    this.config = { ...DEFAULT_STUCK_CONFIG, ...config };
  }

  reset(): void {
    this.records.clear();
  }

  removeAgent(agentId: string): void {
    this.records.delete(agentId);
  }

  getRecord(agentId: string): AgentProgressRecord | undefined {
    return this.records.get(agentId);
  }

  getAllRecords(): AgentProgressRecord[] {
    return Array.from(this.records.values());
  }

  getStuckAgents(): AgentProgressRecord[] {
    return this.getAllRecords().filter((r) => r.isStuck);
  }

  updateAgent(params: {
    agentId: string;
    simTimeSec: number;
    pos: { x: number; y: number; z: number };
    targetPos: { x: number; z: number };
    remainingPathDistM: number;
    actualSpeedMps: number;
    desiredSpeedMps: number;
    grounded: boolean;
    intent: AgentIntentState;
    currentSegmentIdx?: number;
    navPolyId?: number | null;
    collisionOccurred?: boolean;
  }): AgentProgressRecord {
    const {
      agentId,
      simTimeSec,
      pos,
      targetPos,
      remainingPathDistM,
      actualSpeedMps,
      desiredSpeedMps,
      grounded,
      intent,
      currentSegmentIdx = 0,
      navPolyId = null,
      collisionOccurred = false,
    } = params;

    let rec = this.records.get(agentId);
    if (!rec) {
      rec = {
        agentId,
        currentPos: { ...pos },
        previousPos: { ...pos },
        anchorPos: { x: pos.x, z: pos.z },
        targetPos: { ...targetPos },
        remainingPathDistM,
        actualSpeedMps,
        desiredSpeedMps,
        grounded,
        currentSegmentIdx,
        navPolyId,
        lastProgressTimeSec: simTimeSec,
        collisionCount: collisionOccurred ? 1 : 0,
        stuckDurationSec: 0,
        isStuck: false,
        reasonCode: 'NONE',
        recoveryAttempts: 0,
        currentRecoveryLevel: 'NONE',
        lastRecoveryResult: 'Nominal',
      };
      this.records.set(agentId, rec);
      return rec;
    }

    rec.previousPos = { ...rec.currentPos };
    rec.currentPos = { ...pos };
    rec.targetPos = { ...targetPos };
    rec.remainingPathDistM = remainingPathDistM;
    rec.actualSpeedMps = actualSpeedMps;
    rec.desiredSpeedMps = desiredSpeedMps;
    rec.grounded = grounded;
    rec.currentSegmentIdx = currentSegmentIdx;
    rec.navPolyId = navPolyId;
    if (collisionOccurred) rec.collisionCount += 1;

    const distToTarget = Math.hypot(targetPos.x - pos.x, targetPos.z - pos.z);

    // Exclude intentional pauses, yielding, waiting, or arrival
    if (
      intent === 'AT_DESTINATION' ||
      intent === 'WAITING' ||
      intent === 'YIELDING' ||
      intent === 'STATIONARY_BY_DESIGN' ||
      distToTarget <= this.config.destinationArrivalRadiusM ||
      desiredSpeedMps < this.config.minDesiredSpeedMps
    ) {
      rec.anchorPos = { x: pos.x, z: pos.z };
      rec.lastProgressTimeSec = simTimeSec;
      rec.stuckDurationSec = 0;
      rec.isStuck = false;
      rec.reasonCode = 'NONE';
      return rec;
    }

    // Measure net displacement from anchor position
    const displacement = Math.hypot(pos.x - rec.anchorPos.x, pos.z - rec.anchorPos.z);
    if (displacement >= this.config.minProgressDisplacementM) {
      rec.anchorPos = { x: pos.x, z: pos.z };
      rec.lastProgressTimeSec = simTimeSec;
      rec.stuckDurationSec = 0;
      rec.isStuck = false;
      rec.reasonCode = 'NONE';
      rec.currentRecoveryLevel = 'NONE';
      rec.recoveryAttempts = 0;
      return rec;
    }

    const elapsedWithoutProgress = simTimeSec - rec.lastProgressTimeSec;
    rec.stuckDurationSec = Number(Math.max(0, elapsedWithoutProgress).toFixed(2));

    if (elapsedWithoutProgress >= this.config.progressWindowSec) {
      rec.isStuck = true;
      rec.reasonCode = !grounded
        ? 'OFF_GROUND_OR_UNSTABLE'
        : rec.collisionCount > 0
        ? 'NO_PROGRESS_AGAINST_OBSTACLE'
        : 'DEADLOCK_OR_CORNER';
    }

    return rec;
  }

  recordRecoveryOutcome(
    agentId: string,
    level: RecoveryLevel,
    success: boolean,
    note: string,
    simTimeSec: number
  ): void {
    const rec = this.records.get(agentId);
    if (!rec) return;
    rec.recoveryAttempts += 1;
    rec.currentRecoveryLevel = level;
    rec.lastRecoveryResult = `${level}: ${success ? 'OK' : 'FAILED'} (${note})`;
    if (success) {
      rec.lastProgressTimeSec = simTimeSec;
      rec.anchorPos = { x: rec.currentPos.x, z: rec.currentPos.z };
      rec.isStuck = false;
      rec.stuckDurationSec = 0;
    }
  }
}
