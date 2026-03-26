// ---------------------------------------------------------------------------
// Pattern Wiring — instantiate all 11 neuro-patterns for ForagerState
// ---------------------------------------------------------------------------
// Fixes applied:
//   #1  Dial → Competition: shared ModulatorGains + gain functions
//   #5  Theory-mediated demons: consult activeTheory, not hardcoded cell types
//   #6  Interoceptive transducer: body-state-primary checks
//   #7  Observer divergence: compare demon winner vs narrative attribution
//   #10 Replace duplicate eat with approach-agent demon

import {
  createAfferentTransducer,
  createConsolidationLoop,
  createCounterfactualEngine,
  createDefaultDialConfig,
  createDefaultSignalRouter,
  createDialController,
  createNarrativeSelf,
  createObserver,
  createPandemonium,
  createPredictiveHierarchy,
  createRepertoire,
  createWorkspace,
  dualRouteDraftStrategy,
  recencyEditorial,
  temporalSegmentation,
  tagCoherence,
  winnerTakeAll,
  prioritizedReplay,
  errorDrivenGenerator,
  latestOutputBelief,
  errorMinimizationDesire,
  linearRationalizer,
  createIntentionalStanceAdapter,
  majorityCrossCheck,
  daNEReciprocal,
  ne5HTAntagonism,
  da5HTOpponency,
  type AfferentTransducer,
  type ConsolidationLoop,
  type CounterfactualEngine,
  type DialController,
  type ExperienceBuffer,
  type GainFunction,
  type IntentionalStanceAdapter,
  type NarrativeSelf,
  type Observer,
  type Pandemonium,
  type PredictiveHierarchy,
  type Repertoire,
  type Workspace,
  type PredictiveLayer,
  type Demon,
  type DivergenceStrategy,
  type Trace,
} from '@celom/neuro-patterns';
import type { Action, CellType, ForagerState, ModulatorGains } from '../simulation/types';

// ---- Shared state factory --------------------------------------------------

export function createModulatorGains(): ModulatorGains {
  return {
    explorationDrive: 0.5,
    alertness: 0.5,
    attentionFocus: 0.5,
    patience: 0.5,
  };
}

// ---- Predictive Hierarchy --------------------------------------------------

function createForagerPredictionLayer(): PredictiveLayer<ForagerState> {
  return {
    predict(context: ForagerState): ForagerState {
      const dx = Math.round(Math.cos(context.heading));
      const dy = Math.round(Math.sin(context.heading));
      return {
        ...context,
        energy: Math.max(0, context.energy - 0.008),
        position: [context.position[0] + dx, context.position[1] + dy],
        tick: context.tick + 1,
      };
    },
    computeError(prediction: ForagerState, actual: ForagerState): ForagerState {
      return {
        ...actual,
        energy: actual.energy - prediction.energy,
        arousal: actual.arousal - prediction.arousal,
        stress: actual.stress - prediction.stress,
        predictionError:
          Math.abs(actual.energy - prediction.energy) +
          Math.abs(actual.arousal - prediction.arousal),
      };
    },
    update(): void {
      // Stateless — learning happens through theory revision
    },
  };
}

export function createForagerPrediction(): PredictiveHierarchy<ForagerState> {
  return createPredictiveHierarchy([createForagerPredictionLayer()]);
}

// ---- Helpers ---------------------------------------------------------------

function steerToward(heading: number, targetDir: number): Action {
  const diff =
    (((targetDir - heading) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) -
    Math.PI;
  if (Math.abs(diff) < Math.PI / 3) return 'move-forward';
  return diff > 0 ? 'turn-right' : 'turn-left';
}

/** Consult the creature's theory about a cell type (Fix #5). */
function theoryPredicts(
  theory: ForagerState['activeTheory'],
  cellType: CellType,
): 'beneficial' | 'harmful' | 'neutral' {
  return theory.rules.get(cellType)?.effect ?? 'neutral';
}

// ---- Pandemonium (Fix #1 + #5 + #10) --------------------------------------

export function createForagerPandemonium(
  gains: ModulatorGains,
): Pandemonium<ForagerState, ForagerState> {
  const demons: Demon<ForagerState, ForagerState>[] = [
    // forage-known: steer toward nearest PREDICTED-beneficial cell, eat if on it
    // Also approaches neutral (unknown) cells — hunger drives willingness to try unknowns
    {
      evaluate(s: ForagerState) {
        // Eat anything on our cell that's predicted beneficial or unknown (when hungry)
        const eatableOnCell = s.visibleCells.find((c) => {
          if (c.distance !== 0) return false;
          const pred = theoryPredicts(s.activeTheory, c.type);
          return pred === 'beneficial' || (pred === 'neutral' && s.energy < 0.6);
        });
        if (eatableOnCell) {
          const pred = theoryPredicts(s.activeTheory, eatableOnCell.type);
          return {
            output: { ...s, lastAction: 'eat' as Action, _attribution: 'forage-known' },
            strength: (pred === 'beneficial' ? 0.95 : 0.6) * (1 - s.energy) * (0.5 + gains.explorationDrive * 0.5),
          };
        }
        // Steer toward nearest beneficial or unknown cell
        const targets = s.visibleCells
          .filter((c) => {
            const pred = theoryPredicts(s.activeTheory, c.type);
            return pred === 'beneficial' || (pred === 'neutral' && s.energy < 0.6);
          })
          .sort((a, b) => a.distance - b.distance);
        const nearest = targets[0];
        if (!nearest) {
          return {
            output: { ...s, lastAction: 'move-forward' as Action, _attribution: 'forage-known' },
            strength: 0.1,
          };
        }
        const action = steerToward(s.heading, nearest.direction);
        return {
          output: { ...s, lastAction: action, _attribution: 'forage-known' },
          strength:
            (1 - s.energy) *
            (1 / (nearest.distance + 1)) *
            0.8 *
            (0.5 + gains.explorationDrive * 0.5),
        };
      },
    },

    // explore: move forward when nothing beneficial is visible
    {
      evaluate(s: ForagerState) {
        const hasBeneficial = s.visibleCells.some(
          (c) => theoryPredicts(s.activeTheory, c.type) === 'beneficial',
        );
        // DA drives exploration; high NE suppresses it (Fix #1)
        const driveScale = gains.explorationDrive * (1 - gains.alertness * 0.3);
        const baseStrength = hasBeneficial ? 0.1 : 0.4 + s.energy * 0.2;
        return {
          output: { ...s, lastAction: 'move-forward' as Action, _attribution: 'explore' },
          strength: baseStrength * (0.3 + driveScale * 0.7),
        };
      },
    },

    // flee: steer away from nearest PREDICTED-harmful cell
    {
      evaluate(s: ForagerState) {
        const nearestHarmful = s.visibleCells
          .filter(
            (c) => theoryPredicts(s.activeTheory, c.type) === 'harmful',
          )
          .sort((a, b) => a.distance - b.distance)[0];
        if (!nearestHarmful) {
          return {
            output: { ...s, lastAction: 'wait' as Action, _attribution: 'flee' },
            strength: 0,
          };
        }
        const awayDir = nearestHarmful.direction + Math.PI;
        const action = steerToward(s.heading, awayDir);
        // NE (alertness) amplifies flee; 5-HT (patience) dampens it (Fix #1)
        const threatGain = gains.alertness * (1 - gains.patience * 0.3);
        return {
          output: { ...s, lastAction: action, _attribution: 'flee' },
          strength:
            (1 / (nearestHarmful.distance + 0.5)) *
            0.9 *
            (0.3 + threatGain * 0.7),
        };
      },
    },

    // rest: conserve energy — 5-HT (patience) amplifies
    {
      evaluate(s: ForagerState) {
        const base = s.energy > 0.7 ? 0.2 : 0.05;
        return {
          output: { ...s, lastAction: 'wait' as Action, _attribution: 'rest' },
          strength: base * (0.5 + gains.patience * 0.5),
        };
      },
    },

    // test-theory: probe uncertain cells — ACh (attention) drives this
    // Eats unknown cells to gather data; moves toward unknowns otherwise
    {
      evaluate(s: ForagerState) {
        // If standing on an unknown cell, eat it to learn
        const unknownOnCell = s.visibleCells.find(
          (c) => c.distance === 0 && theoryPredicts(s.activeTheory, c.type) === 'neutral',
        );
        if (unknownOnCell) {
          return {
            output: { ...s, lastAction: 'eat' as Action, _attribution: 'test-theory' },
            strength: 0.7 * (0.3 + gains.attentionFocus * 0.7),
          };
        }
        // Steer toward nearest unknown cell
        const nearestUnknown = s.visibleCells
          .filter((c) => theoryPredicts(s.activeTheory, c.type) === 'neutral')
          .sort((a, b) => a.distance - b.distance)[0];
        if (nearestUnknown) {
          const action = steerToward(s.heading, nearestUnknown.direction);
          return {
            output: { ...s, lastAction: action, _attribution: 'test-theory' },
            strength: (s.activeTheory.confidence < 0.4 ? 0.5 : 0.15) * (0.3 + gains.attentionFocus * 0.7),
          };
        }
        const base = s.activeTheory.confidence < 0.4 ? 0.3 : 0.05;
        return {
          output: { ...s, lastAction: 'move-forward' as Action, _attribution: 'test-theory' },
          strength: base * (0.3 + gains.attentionFocus * 0.7),
        };
      },
    },

    // approach-agent: model other agents, approach if beneficial (Fix #10)
    {
      evaluate(s: ForagerState) {
        const nearestAgent = s.visibleCells
          .filter((c) => c.type === 'agent')
          .sort((a, b) => a.distance - b.distance)[0];
        if (!nearestAgent) {
          return {
            output: { ...s, lastAction: 'wait' as Action, _attribution: 'approach-agent' },
            strength: 0,
          };
        }
        // Approach agents that are near food (they may know something)
        const agentNearFood = s.visibleCells.some(
          (c) =>
            c.type !== 'agent' &&
            theoryPredicts(s.activeTheory, c.type) === 'beneficial' &&
            Math.abs(c.position[0] - nearestAgent.position[0]) <= 2 &&
            Math.abs(c.position[1] - nearestAgent.position[1]) <= 2,
        );
        const action = steerToward(s.heading, nearestAgent.direction);
        return {
          output: { ...s, lastAction: action, _attribution: 'approach-agent' },
          strength: agentNearFood ? 0.4 : 0.15,
        };
      },
    },
  ];

  return createPandemonium(demons, winnerTakeAll());
}

// ---- Workspace -------------------------------------------------------------

export function createForagerWorkspace(): Workspace<ForagerState> {
  return createWorkspace<ForagerState>();
}

// ---- Afferent Transducer (Fix #6: interoceptive-primary) -------------------

export function createForagerTransducer(): AfferentTransducer<ForagerState> {
  return createAfferentTransducer<ForagerState>({
    checks: [
      {
        // Valence — body-primary: energy level IS the valence signal
        dimension: 'valence',
        check: (s: ForagerState) => Math.max(0, Math.min(1, s.energy)),
      },
      {
        // Arousal — body-primary: s.arousal + stress, theory-predicted threats secondary
        dimension: 'arousal',
        check: (s: ForagerState) => {
          const bodyArousal = s.arousal * 0.6 + s.stress * 0.3;
          const perceivedThreats = s.visibleCells.filter(
            (c) => s.activeTheory.rules.get(c.type)?.effect === 'harmful',
          );
          const threatBoost = perceivedThreats.length > 0 ? 0.1 : 0;
          return Math.min(1, bodyArousal + threatBoost);
        },
      },
      {
        // Novelty — epistemic: prediction error is a body-felt surprise
        dimension: 'novelty',
        check: (s: ForagerState) =>
          Math.min(1, Math.max(0, s.predictionError + s.stress * 0.2)),
      },
      {
        // Goal-relevance — body-mediated: energy deficit drives urgency
        dimension: 'goal-relevance',
        check: (s: ForagerState) => {
          const deficit = 1 - s.energy;
          return Math.min(1, deficit * 0.7 + s.stress * 0.3);
        },
      },
      {
        // Conflict — body: simultaneous arousal + goal-relevance = conflict
        dimension: 'conflict',
        check: (s: ForagerState) => {
          return Math.min(1, s.arousal * s.stress + (1 - s.energy) * s.arousal);
        },
      },
    ],
    draftStrategy: dualRouteDraftStrategy(),
    router: createDefaultSignalRouter(),
    interactions: [],
  });
}

// ---- Neuromodulatory Dial (Fix #1: gain functions + cross-channel) ---------

export function createForagerDial(gains: ModulatorGains): DialController {
  const config = createDefaultDialConfig();

  const gainFunctions: GainFunction[] = [
    {
      channel: 'dopamine',
      targetParam: 'explorationDrive',
      apply(effective: number) {
        gains.explorationDrive = effective;
      },
    },
    {
      channel: 'norepinephrine',
      targetParam: 'alertness',
      apply(effective: number) {
        gains.alertness = effective;
      },
    },
    {
      channel: 'acetylcholine',
      targetParam: 'attentionFocus',
      apply(effective: number) {
        gains.attentionFocus = effective;
      },
    },
    {
      channel: 'serotonin',
      targetParam: 'patience',
      apply(effective: number) {
        gains.patience = effective;
      },
    },
  ];

  return createDialController({
    ...config,
    gains: gainFunctions,
    interactions: [daNEReciprocal(), ne5HTAntagonism(), da5HTOpponency()],
  });
}

// ---- Observer (Fix #7: compare demon winner vs narrative attribution) ------

function foragerDivergenceStrategy(): DivergenceStrategy<ForagerState> {
  return {
    compare(report, observation) {
      // Compare the attribution (who claims responsibility) vs actual action
      const reportAttribution = report.content._attribution;
      const observedAttribution = observation.content._attribution;
      if (
        reportAttribution &&
        observedAttribution &&
        reportAttribution !== observedAttribution
      ) {
        return 0.7; // High divergence: different demons claim the action
      }
      // Also check action mismatch
      if (report.content.lastAction !== observation.content.lastAction) {
        return 0.5;
      }
      return null;
    },
  };
}

export function createForagerObserver(): Observer<ForagerState> {
  return createObserver<ForagerState>({
    strategy: foragerDivergenceStrategy(),
  });
}

// ---- Narrative Self (Fix #4: real traceSource) -----------------------------

export function createForagerNarrative(
  traceSource: () => readonly Trace<ForagerState>[],
): NarrativeSelf<ForagerState> {
  return createNarrativeSelf<ForagerState>({
    traceSource,
    segmentation: temporalSegmentation<ForagerState>(
      5,
      (contents) =>
        contents[contents.length - 1] ?? ({} as ForagerState),
    ),
    editorial: recencyEditorial(0.1),
    coherence: tagCoherence<ForagerState>(),
  });
}

// ---- Memory Consolidation --------------------------------------------------

export function createForagerConsolidation(
  buffer: ExperienceBuffer<ForagerState>,
): ConsolidationLoop<ForagerState> {
  return createConsolidationLoop<ForagerState>(buffer, prioritizedReplay(5), {
    consolidate() {
      /* store high-salience experiences */
    },
  });
}

// ---- Counterfactual Engine -------------------------------------------------

export function createForagerCounterfactuals(): CounterfactualEngine<ForagerState> {
  return createCounterfactualEngine<ForagerState>({
    generators: [
      errorDrivenGenerator<ForagerState>(
        (_actual, errorIdx) => ({
          variable: `action-${errorIdx}`,
          apply: (s: ForagerState) => ({
            ...s,
            lastAction: (['turn-left', 'turn-right', 'flee'] as const)[
              errorIdx % 3
            ],
          }),
        }),
        3,
      ),
    ],
    simulator: {
      simulate(hypothetical: ForagerState): ForagerState {
        // Apply theory predictions: simulate what would happen if we took
        // the hypothetical action based on the creature's current beliefs
        const cellAtPos = hypothetical.visibleCells.find(
          (c) => c.distance === 0,
        );
        if (cellAtPos && hypothetical.lastAction === 'eat') {
          const predicted = hypothetical.activeTheory.rules.get(cellAtPos.type);
          if (predicted) {
            const sign = predicted.effect === 'beneficial' ? 1 : predicted.effect === 'harmful' ? -1 : 0;
            return {
              ...hypothetical,
              energy: Math.max(0, Math.min(1, hypothetical.energy + sign * predicted.magnitude)),
            };
          }
        }
        // For movement actions, simulate energy decay
        return {
          ...hypothetical,
          energy: Math.max(0, hypothetical.energy - 0.008),
        };
      },
    },
    evaluator: {
      contrast(simulated: ForagerState, actual: ForagerState): number {
        return Math.abs(simulated.energy - actual.energy);
      },
    },
    maxScenarios: 5,
  });
}

// ---- Intentional Stance Adapter --------------------------------------------

/**
 * Accepts a shared ref to the latest percept so the intentional stance
 * can observe actual creature state instead of a static dummy.
 */
export function createForagerIntentionalStance(
  latestPercept: { current: ForagerState | null },
): IntentionalStanceAdapter<ForagerState> {
  const defaultState: ForagerState = {
    energy: 0.5,
    arousal: 0,
    stress: 0,
    position: [0, 0] as [number, number],
    heading: 0,
    visibleCells: [],
    lastAction: 'wait' as const,
    activeTheory: {
      rules: new Map(),
      confidence: 0.5,
      formationTick: 0,
      refutationCount: 0,
    },
    theoryCandidates: [],
    predictionError: 0,
    tick: 0,
  };

  return createIntentionalStanceAdapter<ForagerState>({
    tap: {
      observe(): ForagerState {
        return latestPercept.current ?? defaultState;
      },
    },
    beliefStrategy: latestOutputBelief(),
    desireStrategy: errorMinimizationDesire<ForagerState>(
      (s) => 1 - s.energy,
    ),
    rationalizer: linearRationalizer<ForagerState>(
      (a, b, t) => ({
        ...a,
        energy: a.energy + (b.energy - a.energy) * t,
      }),
      0.5,
    ),
    accuracy: (predicted: ForagerState, actual: ForagerState) =>
      1 - Math.abs(predicted.energy - actual.energy),
    demotionThreshold: 0.3,
    windowSize: 10,
  });
}

// ---- Adaptive Repertoire ---------------------------------------------------

export function createForagerRepertoire(): Repertoire<ForagerState, ForagerState> {
  return createRepertoire<ForagerState, ForagerState>({
    members: [
      {
        id: 'cautious',
        contribute(input: ForagerState) {
          return {
            output: {
              ...input,
              lastAction: (input.energy < 0.3 ? 'flee' : 'wait') as Action,
            },
            weight: 1 - input.energy,
            memberId: 'cautious',
          };
        },
      },
      {
        id: 'bold',
        contribute(input: ForagerState) {
          return {
            output: { ...input, lastAction: 'move-forward' as const },
            weight: input.energy,
            memberId: 'bold',
          };
        },
      },
      {
        id: 'curious',
        contribute(input: ForagerState) {
          return {
            output: { ...input, lastAction: 'move-forward' as const },
            weight: input.activeTheory.confidence < 0.5 ? 0.8 : 0.2,
            memberId: 'curious',
          };
        },
      },
    ],
    aggregator: majorityCrossCheck<ForagerState>(),
  });
}
