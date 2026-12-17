import { WorldObstacle } from '../../types/simulation';
import { AgentProgressRecord, RecoveryLevel } from './StuckDetectionService';

export interface RecoveryLogEntry {
  timestampSec: number;
  agentId: string;
  level: RecoveryLevel;
  reason: string;
  actionTaken: string;
  success: boolean;
}

export interface RecoveryAction {
  level: RecoveryLevel;
  clearVelocity: boolean;
  replanPath: boolean;
  reduceAvoidanceSec: number;
  relocateTo?: { x: number; z: number };
}

const MAX_RECOVERY_ATTEMPTS = 4;

/**
 * 4-Level Controlled Recovery State Machine:
 * 1. Movement Reset (clear stale velocity, re-evaluate grounding & segment)
 * 2. Local Replanning (reproject to nearest navigable polygon, bypass blocked segment)
 * 3. Temporary Avoidance Reset (briefly relax conflicting avoidance & yield)
 * 4. Controlled Local Relocation (minimal valid non-overlapping shift <= 1.2m; never teleports across corridors)
 */
export class RecoveryStateMachine {
  private logs: RecoveryLogEntry[] = [];

  reset(): void {
    this.logs = [];
  }

  getLogs(): RecoveryLogEntry[] {
    return this.logs;
  }

  determineRecovery(
    record: AgentProgressRecord,
    simTimeSec: number,
    obstacles: WorldObstacle[],
    findNearestValidPos?: (x: number, z: number) => { x: number; z: number } | null
  ): RecoveryAction {
    if (record.recoveryAttempts >= MAX_RECOVERY_ATTEMPTS) {
      this.pushLog(simTimeSec, record.agentId, 'RECOVERY_FAILED', record.reasonCode, 'Max recovery attempts reached', false);
      return {
        level: 'RECOVERY_FAILED',
        clearVelocity: true,
        replanPath: false,
        reduceAvoidanceSec: 0,
      };
    }

    const attempt = record.recoveryAttempts + 1;

    if (attempt === 1) {
      this.pushLog(simTimeSec, record.agentId, 'LEVEL_1_MOVEMENT_RESET', record.reasonCode, 'Cleared stale velocity & reset segment', true);
      return {
        level: 'LEVEL_1_MOVEMENT_RESET',
        clearVelocity: true,
        replanPath: false,
        reduceAvoidanceSec: 0,
      };
    }

    if (attempt === 2) {
      this.pushLog(simTimeSec, record.agentId, 'LEVEL_2_LOCAL_REPLAN', record.reasonCode, 'Reprojected to NavMesh & replanned path', true);
      return {
        level: 'LEVEL_2_LOCAL_REPLAN',
        clearVelocity: true,
        replanPath: true,
        reduceAvoidanceSec: 0,
      };
    }

    if (attempt === 3) {
      this.pushLog(simTimeSec, record.agentId, 'LEVEL_3_AVOIDANCE_RESET', record.reasonCode, 'Temporarily relaxed avoidance for 1.0s', true);
      return {
        level: 'LEVEL_3_AVOIDANCE_RESET',
        clearVelocity: false,
        replanPath: true,
        reduceAvoidanceSec: 1.0,
      };
    }

    // Level 4: Minimal controlled local relocation (<= 1.2m radial search, avoiding obstacles & drop-offs)
    const candidate = this.findSafeLocalShift(
      record.currentPos.x,
      record.currentPos.z,
      obstacles,
      findNearestValidPos
    );

    if (candidate) {
      this.pushLog(
        simTimeSec,
        record.agentId,
        'LEVEL_4_CONTROLLED_RELOCATION',
        record.reasonCode,
        `Shifted locally to (${candidate.x.toFixed(2)}, ${candidate.z.toFixed(2)})`,
        true
      );
      return {
        level: 'LEVEL_4_CONTROLLED_RELOCATION',
        clearVelocity: true,
        replanPath: true,
        reduceAvoidanceSec: 0.5,
        relocateTo: candidate,
      };
    }

    this.pushLog(simTimeSec, record.agentId, 'RECOVERY_FAILED', record.reasonCode, 'No safe non-overlapping local shift found', false);
    return {
      level: 'RECOVERY_FAILED',
      clearVelocity: true,
      replanPath: false,
      reduceAvoidanceSec: 0,
    };
  }

  private findSafeLocalShift(
    x: number,
    z: number,
    obstacles: WorldObstacle[],
    findNearestValidPos?: (x: number, z: number) => { x: number; z: number } | null
  ): { x: number; z: number } | null {
    const offsets = [
      [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6],
      [0.9, 0.6], [0.9, -0.6], [-0.9, 0.6], [-0.9, -0.6],
    ];

    for (const [dx, dz] of offsets) {
      const cx = x + dx;
      const cz = z + dz;
      const overlaps = obstacles.some((o) => {
        if (o.category === 'overhead') return false;
        const margin = o.category === 'ground_hazard' ? 0.9 : 0.42;
        return (
          Math.abs(cx - o.x) <= o.width / 2 + margin &&
          Math.abs(cz - o.y) <= o.height / 2 + margin
        );
      });
      if (!overlaps) {
        if (findNearestValidPos) {
          const snapped = findNearestValidPos(cx, cz);
          if (snapped && Math.hypot(snapped.x - x, snapped.z - z) <= 1.4) {
            return snapped;
          }
        } else {
          return { x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)) };
        }
      }
    }
    return null;
  }

  private pushLog(
    timestampSec: number,
    agentId: string,
    level: RecoveryLevel,
    reason: string,
    actionTaken: string,
    success: boolean
  ): void {
    this.logs.unshift({
      timestampSec: Number(timestampSec.toFixed(2)),
      agentId,
      level,
      reason,
      actionTaken,
      success,
    });
    if (this.logs.length > 50) this.logs.length = 50;
  }
}
