import {
  CollisionPrediction,
  CorridorAssessment,
  FaultInjectionState,
  NavigationState,
  RiskAlert,
  SensorId,
  SensorReading,
} from '../../types/simulation';
import { MappingResult } from '../mapping/occupancy';

/**
 * 7-Tier Safety-Prioritized Risk Engine:
 * 1. Confirmed or strongly suspected drop-off
 * 2. Imminent frontal collision
 * 3. Imminent moving-object collision
 * 4. Head-level and chest-level hazards
 * 5. Side obstacles
 * 6. Route information (never overrides safety)
 * 7. General scene descriptions
 */
export function evaluateRisks(
  simTimeSec: number,
  predictions: CollisionPrediction[],
  mapping: MappingResult,
  sensorReadings: Record<SensorId, SensorReading>,
  faults: FaultInjectionState,
  navigation: NavigationState
): RiskAlert[] {
  const alerts: RiskAlert[] = [];

  // Priority 1: Confirmed or strongly suspected drop-off
  if (mapping.dropoffSuspected || mapping.zoneStates.floor === 'BLOCKED') {
    alerts.push({
      id: `alert-dropoff-${Math.floor(simTimeSec * 10)}`,
      priority: 1,
      category: 'DROP_OFF',
      title: 'Possible Drop-Off / Staircase Ahead',
      message: 'Possible drop-off ahead. Stop and verify.',
      confidence: sensorReadings.downward_tof.confidence,
      ttcSec: 1.0,
      direction: 'floor',
      timestamp: simTimeSec,
    });
  }

  // Priority 2 & 3 & 4 & 5: Evaluate collision predictions
  for (const pred of predictions) {
    const isMoving =
      pred.objectClass.startsWith('pedestrian') || pred.objectClass === 'moving_cart';

    if (pred.direction === 'overhead' && pred.distanceM < 3.0) {
      alerts.push({
        id: `alert-overhead-${pred.objectId}`,
        priority: 4,
        category: 'HEAD_CHEST_HAZARD',
        title: 'Head-Level / Overhead Hazard',
        message: `Overhead ${pred.label} at ${pred.distanceM.toFixed(1)}m.`,
        confidence: pred.confidence,
        ttcSec: pred.ttcSec,
        direction: 'overhead',
        timestamp: simTimeSec,
      });
      continue;
    }

    if (
      isMoving &&
      pred.pathOverlap &&
      ((pred.ttcSec !== null && pred.ttcSec < 3.5) || pred.distanceM < 2.5)
    ) {
      const sideWord =
        pred.direction === 'left'
          ? 'from the left'
          : pred.direction === 'right'
          ? 'from the right'
          : 'ahead';
      alerts.push({
        id: `alert-moving-${pred.objectId}`,
        priority: 3,
        category: 'IMMINENT_MOVING',
        title: 'Approaching Moving Object',
        message: `${pred.objectClass === 'moving_cart' ? 'Cart' : 'Person'} approaching ${sideWord}${
          pred.ttcSec !== null ? ` (TTC ${pred.ttcSec.toFixed(1)}s)` : ''
        }.`,
        confidence: pred.confidence,
        ttcSec: pred.ttcSec,
        direction: pred.direction,
        timestamp: simTimeSec,
      });
      continue;
    }

    if (
      pred.direction === 'center' &&
      pred.pathOverlap &&
      ((pred.ttcSec !== null && pred.ttcSec < 2.8) || pred.distanceM < 2.2)
    ) {
      const rec = mapping.corridors.find((c) => c.recommended);
      const guidance = rec ? ` ${rec.advisoryText}` : '';
      alerts.push({
        id: `alert-frontal-${pred.objectId}`,
        priority: 2,
        category: 'IMMINENT_FRONTAL',
        title: 'Imminent Frontal Obstacle',
        message: `Obstacle ahead at ${pred.distanceM.toFixed(1)}m.${guidance}`,
        confidence: pred.confidence,
        ttcSec: pred.ttcSec,
        direction: 'center',
        timestamp: simTimeSec,
      });
      continue;
    }

    if (pred.direction === 'center' && pred.distanceM < 3.5) {
      alerts.push({
        id: `alert-chest-${pred.objectId}`,
        priority: 4,
        category: 'HEAD_CHEST_HAZARD',
        title: 'Chest-Level Obstacle Ahead',
        message: `${pred.label} ahead at ${pred.distanceM.toFixed(1)}m.`,
        confidence: pred.confidence,
        ttcSec: pred.ttcSec,
        direction: 'center',
        timestamp: simTimeSec,
      });
      continue;
    }

    if ((pred.direction === 'left' || pred.direction === 'right') && pred.distanceM < 2.4) {
      alerts.push({
        id: `alert-side-${pred.objectId}`,
        priority: 5,
        category: 'SIDE_OBSTACLE',
        title: `${pred.direction === 'left' ? 'Left' : 'Right'} Side Obstacle`,
        message: `${pred.label} on ${pred.direction} (${pred.distanceM.toFixed(1)}m).`,
        confidence: pred.confidence,
        ttcSec: pred.ttcSec,
        direction: pred.direction,
        timestamp: simTimeSec,
      });
    }
  }

  // Sensor health / fault alerts (Priority 4 so user is aware of blind zones)
  for (const r of Object.values(sensorReadings)) {
    if (r.sensorHealth === 'DISCONNECTED') {
      alerts.push({
        id: `alert-fault-${r.sensorId}`,
        priority: 4,
        category: 'SENSOR_FAULT',
        title: `${r.label} Unavailable`,
        message: `${r.label.split(' (')[0]} unavailable. Zone marked UNKNOWN.`,
        confidence: 1.0,
        ttcSec: null,
        direction: 'system',
        timestamp: simTimeSec,
      });
    }
  }

  if (faults.cameraOccluded) {
    alerts.push({
      id: 'alert-cam-occluded',
      priority: 5,
      category: 'SENSOR_FAULT',
      title: 'Camera Occluded',
      message: 'Camera occluded. Relying on ultrasonic and ToF sensing.',
      confidence: 1.0,
      ttcSec: null,
      direction: 'system',
      timestamp: simTimeSec,
    });
  }

  // Priority 6: Indoor navigation route cue (never overrides P1-P5)
  if (navigation.nextCue) {
    alerts.push({
      id: 'alert-nav-cue',
      priority: 6,
      category: 'ROUTE_INFO',
      title: 'Indoor Navigation Cue',
      message: navigation.nextCue,
      confidence: navigation.beaconConfidence,
      ttcSec: null,
      direction: 'system',
      timestamp: simTimeSec,
    });
  }

  // Priority 7: General scene status when clear
  if (alerts.filter((a) => a.priority <= 5).length === 0) {
    const recText = getBestClearanceSummary(mapping.corridors);
    alerts.push({
      id: 'alert-scene-clear',
      priority: 7,
      category: 'SCENE_INFO',
      title: 'Corridor Nominal',
      message: recText,
      confidence: 0.9,
      ttcSec: null,
      direction: 'center',
      timestamp: simTimeSec,
    });
  }

  return alerts.sort((a, b) => a.priority - b.priority);
}

function getBestClearanceSummary(corridors: CorridorAssessment[]): string {
  const center = corridors.find((c) => c.corridor === 'center');
  if (center && center.state === 'CLEAR') {
    return `Forward path measured clear to ${center.measuredClearanceM.toFixed(1)}m.`;
  }
  const unknownCount = corridors.filter((c) => c.state === 'UNKNOWN').length;
  if (unknownCount > 0) {
    return 'Partial sensor uncertainty. Proceed with white cane verification.';
  }
  return 'Monitoring local environment.';
}
