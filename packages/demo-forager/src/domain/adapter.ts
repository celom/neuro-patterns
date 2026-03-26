// ---------------------------------------------------------------------------
// Domain Adapter — bridges World simulation to the cognitive loop
// ---------------------------------------------------------------------------
// Fix #2: Theory conjecture-and-refutation on regime changes

import type { DomainAdapter } from '@celom/cognitive-loop';
import type { World } from '../simulation/world';
import type {
  CellType,
  EnvironmentTheory,
  ForagerState,
  PredictedBehavior,
} from '../simulation/types';

/** Track what the creature ate and what happened. */
interface FeedbackEvent {
  cellType: CellType;
  actualEffect: 'beneficial' | 'harmful' | 'neutral';
  tick: number;
}

export interface ForagerAdapter extends DomainAdapter<ForagerState> {
  /** Set by onTick callback — feeds observer divergence back into theory revision. */
  lastDivergenceCount: number;
}

export function createForagerAdapter(world: World): ForagerAdapter {
  let currentTheory: EnvironmentTheory = createInitialTheory(0);
  let theoryCandidates: EnvironmentTheory[] = [];
  let accumulatedError = 0;
  let recentFeedback: FeedbackEvent[] = [];

  const adapterState: ForagerAdapter = {
    lastDivergenceCount: 0,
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
        predictionError: accumulatedError,
        tick: world.tick,
      };
    },

    act(action: ForagerState): void {
      const chosenAction = action.lastAction ?? 'wait';
      const prevEnergy = world.creature.energy;

      world.applyAction(chosenAction);
      world.step();

      // --- Theory revision (Fix #2) ---
      // After eating, compare what theory predicted vs what actually happened
      if (chosenAction === 'eat') {
        const energyDelta = world.creature.energy - prevEnergy;
        const actualEffect: 'beneficial' | 'harmful' | 'neutral' =
          energyDelta > 0.01
            ? 'beneficial'
            : energyDelta < -0.01
              ? 'harmful'
              : 'neutral';

        // Determine which cell type was consumed (from visible cells at distance 0)
        const eatenType = action.visibleCells.find(
          (c) => c.distance === 0 && (c.type === 'nutrient' || c.type === 'toxin'),
        )?.type;

        if (eatenType) {
          const predicted = currentTheory.rules.get(eatenType)?.effect ?? 'neutral';
          const isCorrect = predicted === actualEffect;

          recentFeedback.push({
            cellType: eatenType,
            actualEffect,
            tick: world.tick,
          });
          // Keep only recent feedback
          if (recentFeedback.length > 20) recentFeedback.shift();

          if (!isCorrect) {
            // Prediction error: theory was wrong
            accumulatedError = Math.min(
              1,
              accumulatedError + 0.3,
            );
            currentTheory.confidence = Math.max(
              0,
              currentTheory.confidence - 0.2,
            );

            // Generate candidate theory based on recent feedback
            const candidate = conjectureTheory(
              recentFeedback,
              world.tick,
              currentTheory.refutationCount,
            );
            theoryCandidates = [candidate];
          } else {
            // Correct prediction: increase confidence, reduce error
            accumulatedError = Math.max(0, accumulatedError - 0.1);
            currentTheory.confidence = Math.min(
              1,
              currentTheory.confidence + 0.05,
            );
          }

          // Refute and replace if confidence is too low
          if (currentTheory.confidence < 0.2 && theoryCandidates.length > 0) {
            const newTheory = theoryCandidates[0];
            newTheory.refutationCount = currentTheory.refutationCount + 1;
            currentTheory = newTheory;
            theoryCandidates = [];
            accumulatedError = Math.max(0, accumulatedError - 0.2);
          }
        }
      }

      // Observer feedback loop (Fix #3 from re-review):
      // High divergence between narrative and behavior erodes theory confidence
      // and increases stress — the creature's self-model is incoherent
      const divergences = adapterState.lastDivergenceCount;
      if (divergences > 0) {
        currentTheory.confidence = Math.max(
          0,
          currentTheory.confidence - divergences * 0.03,
        );
        world.creature.stress = Math.min(
          1,
          world.creature.stress + divergences * 0.05,
        );
        accumulatedError = Math.min(1, accumulatedError + divergences * 0.05);
      }

      // Slow confidence decay from prediction error even without eating
      if (accumulatedError > 0.3) {
        currentTheory.confidence = Math.max(
          0,
          currentTheory.confidence - 0.01,
        );
      }
      // Slow error decay
      accumulatedError = Math.max(0, accumulatedError - 0.005);
    },
  };

  return adapterState;
}

/**
 * Initial theory: everything is neutral (unknown).
 * The creature must discover the first regime through experience,
 * not start with accidentally-correct beliefs.
 */
function createInitialTheory(tick: number): EnvironmentTheory {
  return {
    rules: new Map<CellType, PredictedBehavior>([
      ['nutrient', { effect: 'neutral', magnitude: 0 }],
      ['toxin', { effect: 'neutral', magnitude: 0 }],
      ['neutral', { effect: 'neutral', magnitude: 0 }],
      ['agent', { effect: 'neutral', magnitude: 0 }],
    ]),
    confidence: 0.2,
    formationTick: tick,
    refutationCount: 0,
  };
}

/**
 * Conjecture a new theory from recent feedback events.
 * This is genuine conjecture-and-refutation: the new theory is formed
 * from observations, not from a priori knowledge of the regime.
 */
/**
 * Conjecture a new theory from recent feedback events.
 * Unobserved cell types default to neutral (unknown), not to regime-0 truth.
 * The creature must earn every belief through experience.
 */
function conjectureTheory(
  feedback: FeedbackEvent[],
  tick: number,
  priorRefutations: number,
): EnvironmentTheory {
  // Default: everything unknown
  const rules = new Map<CellType, PredictedBehavior>([
    ['nutrient', { effect: 'neutral', magnitude: 0 }],
    ['toxin', { effect: 'neutral', magnitude: 0 }],
    ['neutral', { effect: 'neutral', magnitude: 0 }],
    ['agent', { effect: 'neutral', magnitude: 0 }],
  ]);

  // Override rules based on recent observations
  // Weight more recent feedback higher
  const recent = feedback.slice(-10);
  const observations = new Map<CellType, { beneficial: number; harmful: number; neutral: number }>();

  for (const fb of recent) {
    if (!observations.has(fb.cellType)) {
      observations.set(fb.cellType, { beneficial: 0, harmful: 0, neutral: 0 });
    }
    observations.get(fb.cellType)![fb.actualEffect]++;
  }

  for (const [cellType, counts] of observations) {
    const total = counts.beneficial + counts.harmful + counts.neutral;
    if (total === 0) continue;

    let bestEffect: 'beneficial' | 'harmful' | 'neutral' = 'neutral';
    let bestCount = counts.neutral;
    if (counts.beneficial > bestCount) {
      bestEffect = 'beneficial';
      bestCount = counts.beneficial;
    }
    if (counts.harmful > bestCount) {
      bestEffect = 'harmful';
    }

    rules.set(cellType, {
      effect: bestEffect,
      magnitude: bestEffect === 'neutral' ? 0 : 0.3,
    });
  }

  return {
    rules,
    confidence: 0.4,
    formationTick: tick,
    refutationCount: priorRefutations,
  };
}
