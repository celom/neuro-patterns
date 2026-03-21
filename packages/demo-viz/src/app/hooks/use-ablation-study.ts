import { useState, useEffect, useRef } from 'react';
import {
  createPredictiveHierarchy,
  createPandemonium,
  winnerTakeAll,
  createWorkspace,
  createExperienceBuffer,
  createConsolidationLoop,
  createDialController,
  createDefaultDialConfig,
} from '@neuro-patterns/neuro-patterns';
import type { PredictiveLayer, AfferentTransducer, AppraisalSignals } from '@neuro-patterns/neuro-patterns';
import {
  runAblationStudy,
  type AblationStudy,
  type PatternFactories,
} from '@neuro-patterns/cognitive-loop';

function numericLayer(multiplier: number): PredictiveLayer<number> {
  let model = multiplier;
  return {
    predict: (ctx: number) => ctx * model,
    computeError: (pred: number, actual: number) => actual - pred,
    update: (err: number) => { model += err * 0.1; },
    state: () => model,
  };
}

function transducerWithSalience(salience: number): AfferentTransducer<number> {
  return {
    transduce(): AppraisalSignals {
      return {
        drives: [{ channel: 'dopamine', magnitude: 0.3, mode: 'phasic', source: 'demo' }],
        salience,
        demonModifiers: {},
        appraisalErrors: [],
      };
    },
    get lastDrafts() { return []; },
  };
}

export function useAblationStudy(ticks = 20) {
  const [study, setStudy] = useState<AblationStudy<number> | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    let counter = 0;

    const patterns: PatternFactories<number> = {
      transducer: () => transducerWithSalience(0.7),
      prediction: () => createPredictiveHierarchy([numericLayer(1.5)]),
      competition: () =>
        createPandemonium<number, number>(
          [
            { evaluate: (n: number) => ({ output: n + 100, strength: 0.8 }) },
            { evaluate: (n: number) => ({ output: n * 10, strength: 0.5 }) },
          ],
          winnerTakeAll(),
        ),
      workspace: () => createWorkspace<number>(),
      dial: () => createDialController(createDefaultDialConfig()),
      consolidation: () =>
        createConsolidationLoop(
          createExperienceBuffer<number>(50),
          { select: (t) => [...t] },
          { consolidate: () => { /* noop */ } },
        ),
    };

    const result = runAblationStudy({
      adapter: () => {
        counter = 0;
        return {
          perceive: () => ++counter,
          act: () => { /* noop */ },
        };
      },
      patterns,
      ticks,
    });

    setStudy(result);
  }, [ticks]);

  return { study };
}
