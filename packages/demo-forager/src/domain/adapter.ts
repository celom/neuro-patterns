// ---------------------------------------------------------------------------
// Domain Adapter — bridges World simulation to the cognitive loop
// ---------------------------------------------------------------------------

import type { DomainAdapter } from '@celom/cognitive-loop';
import type { World } from '../simulation/world';
import type { EnvironmentTheory, ForagerState, PredictedBehavior } from '../simulation/types';

/**
 * Maps ForagerState actions back to world operations.
 *
 * The cognitive loop produces a ForagerState as its action output.
 * We extract the `lastAction` field and apply it to the world.
 */
export function createForagerAdapter(world: World): DomainAdapter<ForagerState> {
  let currentTheory: EnvironmentTheory = createInitialTheory();
  let theoryCandidates: EnvironmentTheory[] = [];
  let lastPredictionError = 0;

  return {
    perceive(): ForagerState {
      const c = world.creature;
      const visibleCells = world.getVisibleCells();

      return {
        energy: c.energy,
        arousal: c.arousal,
        stress: c.stress,
        position: [...c.position],
        heading: c.heading,
        visibleCells,
        lastAction: 'wait',
        activeTheory: currentTheory,
        theoryCandidates,
        predictionError: lastPredictionError,
        tick: world.tick,
      };
    },

    act(action: ForagerState): void {
      // Extract the action decision from the state
      const chosenAction = action.lastAction ?? 'wait';
      world.applyAction(chosenAction);
      world.step();

      // Update theory tracking from the action state
      if (action.activeTheory) {
        currentTheory = action.activeTheory;
      }
      if (action.theoryCandidates) {
        theoryCandidates = action.theoryCandidates;
      }
      lastPredictionError = action.predictionError ?? 0;
    },
  };
}

function createInitialTheory(): EnvironmentTheory {
  return {
    rules: new Map([
      ['nutrient', { effect: 'beneficial', magnitude: 0.3 } as PredictedBehavior],
      ['toxin', { effect: 'harmful', magnitude: 0.4 } as PredictedBehavior],
      ['neutral', { effect: 'neutral', magnitude: 0 } as PredictedBehavior],
      ['agent', { effect: 'neutral', magnitude: 0 } as PredictedBehavior],
    ]),
    confidence: 0.5,
    formationTick: 0,
    refutationCount: 0,
  };
}
