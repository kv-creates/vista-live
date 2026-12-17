import {
  FeedbackEvent,
  HapticState,
  RiskAlert,
  ZoneState,
} from '../../types/simulation';

export class FeedbackEngine {
  private log: FeedbackEvent[] = [];
  private lastSpokenAt = -10;
  private lastSpokenMessage = '';

  reset(): void {
    this.log = [
      {
        id: 'evt-startup',
        timestamp: 0,
        priority: 7,
        hapticPattern: 'STARTUP_OK',
        leftIntensity: 35,
        rightIntensity: 35,
        audioMessage: 'VISTA LIVE operational. Complement with white cane.',
        source: 'sensor_health',
      },
    ];
    this.lastSpokenAt = -10;
    this.lastSpokenMessage = '';
  }

  getLog(): FeedbackEvent[] {
    return this.log;
  }

  computeFeedback(
    simTimeSec: number,
    topAlert: RiskAlert | null,
    zoneStates: {
      left: ZoneState;
      center: ZoneState;
      right: ZoneState;
      overhead: ZoneState;
      floor: ZoneState;
    }
  ): HapticState {
    if (!topAlert) {
      return {
        leftMotorIntensity: 0,
        rightMotorIntensity: 0,
        pattern: 'NONE',
        pulseDurationMs: 0,
        pulseFrequencyHz: 0,
        priority: 7,
        message: 'Standby',
      };
    }

    let haptic: HapticState;

    if (topAlert.category === 'DROP_OFF') {
      haptic = {
        leftMotorIntensity: 100,
        rightMotorIntensity: 100,
        pattern: 'THREE_LONG_PULSES',
        pulseDurationMs: 450,
        pulseFrequencyHz: 1.5,
        priority: 1,
        message: topAlert.message,
      };
    } else if (topAlert.category === 'SENSOR_FAULT') {
      haptic = {
        leftMotorIntensity: 65,
        rightMotorIntensity: 65,
        pattern: 'FAULT_REPEATED',
        pulseDurationMs: 180,
        pulseFrequencyHz: 2.0,
        priority: topAlert.priority,
        message: topAlert.message,
      };
    } else if (
      topAlert.category === 'IMMINENT_FRONTAL' ||
      (topAlert.category === 'IMMINENT_MOVING' && topAlert.direction === 'center')
    ) {
      const rapid = (topAlert.ttcSec ?? 2.0) < 1.8;
      haptic = {
        leftMotorIntensity: rapid ? 95 : 70,
        rightMotorIntensity: rapid ? 95 : 70,
        pattern: rapid ? 'BOTH_RAPID_PULSE' : 'BOTH_SLOW_PULSE',
        pulseDurationMs: rapid ? 100 : 250,
        pulseFrequencyHz: rapid ? 6.0 : 2.0,
        priority: topAlert.priority,
        message: topAlert.message,
      };
    } else if (topAlert.direction === 'left') {
      haptic = {
        leftMotorIntensity: 80,
        rightMotorIntensity: 0,
        pattern: 'LEFT_PULSE',
        pulseDurationMs: 200,
        pulseFrequencyHz: 3.0,
        priority: topAlert.priority,
        message: topAlert.message,
      };
    } else if (topAlert.direction === 'right') {
      haptic = {
        leftMotorIntensity: 0,
        rightMotorIntensity: 80,
        pattern: 'RIGHT_PULSE',
        pulseDurationMs: 200,
        pulseFrequencyHz: 3.0,
        priority: topAlert.priority,
        message: topAlert.message,
      };
    } else if (topAlert.category === 'HEAD_CHEST_HAZARD') {
      haptic = {
        leftMotorIntensity: 65,
        rightMotorIntensity: 65,
        pattern: 'BOTH_SLOW_PULSE',
        pulseDurationMs: 260,
        pulseFrequencyHz: 2.0,
        priority: topAlert.priority,
        message: topAlert.message,
      };
    } else if (
      zoneStates.center === 'UNKNOWN' ||
      zoneStates.floor === 'UNKNOWN' ||
      zoneStates.overhead === 'UNKNOWN'
    ) {
      haptic = {
        leftMotorIntensity: 45,
        rightMotorIntensity: 45,
        pattern: 'ALTERNATING_UNCERTAIN',
        pulseDurationMs: 220,
        pulseFrequencyHz: 2.5,
        priority: 5,
        message: 'Uncertain sensing zone ahead. Verify with white cane.',
      };
    } else {
      haptic = {
        leftMotorIntensity: 0,
        rightMotorIntensity: 0,
        pattern: 'NONE',
        pulseDurationMs: 0,
        pulseFrequencyHz: 0,
        priority: topAlert.priority,
        message: topAlert.message,
      };
    }

    // Record to event log with priority queue throttling (avoid spamming identical cue every 0.1s)
    const shouldLog =
      topAlert.priority <= 5 &&
      (topAlert.message !== this.lastSpokenMessage || simTimeSec - this.lastSpokenAt >= 2.0);

    if (shouldLog) {
      this.lastSpokenAt = simTimeSec;
      this.lastSpokenMessage = topAlert.message;
      this.log.unshift({
        id: `evt-${Math.round(simTimeSec * 10)}-${topAlert.priority}`,
        timestamp: Number(simTimeSec.toFixed(1)),
        priority: topAlert.priority,
        hapticPattern: haptic.pattern,
        leftIntensity: haptic.leftMotorIntensity,
        rightIntensity: haptic.rightMotorIntensity,
        audioMessage: topAlert.message,
        source:
          topAlert.category === 'SENSOR_FAULT'
            ? 'sensor_health'
            : topAlert.category === 'ROUTE_INFO'
            ? 'navigation'
            : 'safety',
      });
      if (this.log.length > 40) {
        this.log.length = 40;
      }
    }

    return haptic;
  }
}
