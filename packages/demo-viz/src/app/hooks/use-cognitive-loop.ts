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
import type { PredictiveLayer } from '@neuro-patterns/neuro-patterns';
import {
  createTopology,
  createCognitiveLoop,
  type TickTrace,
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

export function useCognitiveLoop(ticks = 20) {
  const [traces, setTraces] = useState<TickTrace<number>[]>([]);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    let counter = 0;
    const adapter = {
      perceive: () => ++counter,
      act: () => { /* no-op in demo */ },
    };

    const topology = createTopology(adapter)
      .withPrediction(createPredictiveHierarchy([numericLayer(1.5)]))
      .withCompetition(
        createPandemonium<number, number>(
          [
            { evaluate: (n: number) => ({ output: n + 100, strength: 0.8 }) },
            { evaluate: (n: number) => ({ output: n * 10, strength: 0.5 }) },
            { evaluate: (n: number) => ({ output: n + 50, strength: 0.3 }) },
          ],
          winnerTakeAll(),
        ),
      )
      .withWorkspace(createWorkspace())
      .withDial(createDialController(createDefaultDialConfig()))
      .withConsolidation(
        createConsolidationLoop(
          createExperienceBuffer<number>(50),
          { select: (t) => [...t] },
          { consolidate: () => { /* noop */ } },
        ),
      )
      .build();

    const loop = createCognitiveLoop(topology);
    setTraces(loop.run(ticks));
  }, [ticks]);

  return { traces };
}
