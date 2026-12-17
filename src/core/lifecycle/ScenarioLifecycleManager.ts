import { IndoorScenarioDef } from '../../indoor/indoorScenarios';

export interface LifecycleHooks {
  onPause: () => void;
  onCleanupTemporaryResources: () => void;
  onResetSensorsAndRisk: () => void;
  onResetCrowd: (scenario: IndoorScenarioDef) => void;
  onValidateNavigation: (scenario: IndoorScenarioDef) => boolean;
}

export interface LifecycleTransitionResult {
  generationId: number;
  scenarioId: string;
  navigationValid: boolean;
  initializedAtMs: number;
}

/**
 * Centralized ScenarioLifecycleManager with monotonic generation tokens.
 * Guarantees clean teardown, zero duplicate agents, zero stale callbacks,
 * and deterministic reset across rapid scenario transitions.
 */
export class ScenarioLifecycleManager {
  private generationId = 0;
  private activeScenarioId: string | null = null;
  private pendingTimers = new Set<number>();
  private transitionLog: LifecycleTransitionResult[] = [];

  getGenerationId(): number {
    return this.generationId;
  }

  getActiveScenarioId(): string | null {
    return this.activeScenarioId;
  }

  isTokenCurrent(token: number): boolean {
    return token === this.generationId;
  }

  registerTimer(timerId: number): void {
    this.pendingTimers.add(timerId);
  }

  clearAllTimers(): void {
    for (const id of this.pendingTimers) {
      if (typeof window !== 'undefined') {
        window.clearTimeout(id);
        window.clearInterval(id);
      } else {
        clearTimeout(id);
        clearInterval(id);
      }
    }
    this.pendingTimers.clear();
  }

  beginScenario(
    scenario: IndoorScenarioDef,
    hooks: LifecycleHooks
  ): LifecycleTransitionResult {
    // 1. Pause current simulation
    hooks.onPause();

    // 2. Increment generation token so any in-flight async callbacks become stale
    this.generationId += 1;

    // 3. Clear pending timers & async callbacks
    this.clearAllTimers();

    // 4-6. Cleanup temporary agents, colliders, destinations & resources
    hooks.onCleanupTemporaryResources();

    // 7-8. Reset sensors, tracker & risk engine
    hooks.onResetSensorsAndRisk();

    // 9-10. Spawn new agents & assign valid destinations
    hooks.onResetCrowd(scenario);

    // 11. Validate navigation
    const navigationValid = hooks.onValidateNavigation(scenario);

    this.activeScenarioId = scenario.id;
    const result: LifecycleTransitionResult = {
      generationId: this.generationId,
      scenarioId: scenario.id,
      navigationValid,
      initializedAtMs: Date.now(),
    };

    this.transitionLog.unshift(result);
    if (this.transitionLog.length > 25) this.transitionLog.length = 25;

    return result;
  }

  getTransitionLog(): LifecycleTransitionResult[] {
    return this.transitionLog;
  }
}
