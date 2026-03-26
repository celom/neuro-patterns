// ---------------------------------------------------------------------------
// Topology Factory — wire all patterns into a cognitive loop for the forager
// ---------------------------------------------------------------------------

import {
  createCognitiveLoop,
  createTopology,
  type CognitiveLoop,
  type TickTrace,
} from '@celom/cognitive-loop';
import type { World } from '../simulation/world';
import type { ForagerState } from '../simulation/types';
import { createForagerAdapter } from './adapter';
import {
  createForagerConsolidation,
  createForagerCounterfactuals,
  createForagerDial,
  createForagerIntentionalStance,
  createForagerNarrative,
  createForagerObserver,
  createForagerPandemonium,
  createForagerPrediction,
  createForagerRepertoire,
  createForagerTransducer,
  createForagerWorkspace,
} from './patterns';

export interface ForagerLoop {
  loop: CognitiveLoop<ForagerState>;
  world: World;
}

export function createForagerLoop(
  world: World,
  onTick?: (trace: TickTrace<ForagerState>) => void,
): ForagerLoop {
  const adapter = createForagerAdapter(world);

  const builder = createTopology(adapter)
    .withTransducer(createForagerTransducer())
    .withPrediction(createForagerPrediction())
    .withCompetition(createForagerPandemonium())
    .withWorkspace(createForagerWorkspace())
    .withDial(createForagerDial())
    .withObserver(createForagerObserver())
    .withNarrative(createForagerNarrative())
    .withConsolidation(createForagerConsolidation())
    .withCounterfactuals(createForagerCounterfactuals())
    .withIntentionalStance(createForagerIntentionalStance())
    .withRepertoire(createForagerRepertoire());

  if (onTick) {
    builder.withOnTick(onTick);
  }

  const loop = createCognitiveLoop(builder.build());

  return { loop, world };
}
