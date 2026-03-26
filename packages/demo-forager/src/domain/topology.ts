// ---------------------------------------------------------------------------
// Topology Factory — wire all patterns into a cognitive loop for the forager
// ---------------------------------------------------------------------------
// Fix #3: Ablation support via enabledSlots
// Fix #1: Shared ModulatorGains between Dial and Pandemonium
// Fix #4: Consolidation buffer feeds Narrative Self

import {
  createCognitiveLoop,
  createTopology,
  type CognitiveLoop,
  type PatternSlot,
  type TickTrace,
} from '@celom/cognitive-loop';
import { createExperienceBuffer } from '@celom/neuro-patterns';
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
  createModulatorGains,
} from './patterns';

export interface ForagerLoop {
  loop: CognitiveLoop<ForagerState>;
  world: World;
}

export function createForagerLoop(
  world: World,
  onTick?: (trace: TickTrace<ForagerState>) => void,
  disabledSlots?: Set<PatternSlot>,
): ForagerLoop {
  const adapter = createForagerAdapter(world);
  const disabled = disabledSlots ?? new Set<PatternSlot>();
  const isEnabled = (slot: PatternSlot) => !disabled.has(slot);

  // Shared state: Dial writes gains, Pandemonium reads them (Fix #1)
  const gains = createModulatorGains();

  // Shared consolidation buffer: feeds both consolidation and narrative (Fix #4)
  const consolidationBuffer = createExperienceBuffer<ForagerState>(50);

  // Shared percept ref: intentional stance reads actual creature state
  const latestPercept: { current: ForagerState | null } = { current: null };

  const builder = createTopology(adapter);

  if (isEnabled('transducer')) builder.withTransducer(createForagerTransducer());
  if (isEnabled('prediction')) builder.withPrediction(createForagerPrediction());
  if (isEnabled('competition')) builder.withCompetition(createForagerPandemonium(gains));
  if (isEnabled('workspace')) builder.withWorkspace(createForagerWorkspace());
  if (isEnabled('dial')) builder.withDial(createForagerDial(gains));
  if (isEnabled('observer')) builder.withObserver(createForagerObserver());
  if (isEnabled('narrative')) builder.withNarrative(createForagerNarrative(() => consolidationBuffer.traces()));
  if (isEnabled('consolidation')) builder.withConsolidation(createForagerConsolidation(consolidationBuffer));
  if (isEnabled('counterfactuals')) builder.withCounterfactuals(createForagerCounterfactuals());
  if (isEnabled('intentionalStance')) builder.withIntentionalStance(createForagerIntentionalStance(latestPercept));
  if (isEnabled('repertoire')) builder.withRepertoire(createForagerRepertoire());

  // Wire onTick: feed observer divergences back into adapter,
  // and update percept ref for intentional stance
  builder.withOnTick((trace) => {
    adapter.lastDivergenceCount = trace.divergences.length;
    latestPercept.current = trace.percept;
    if (onTick) onTick(trace);
  });

  const loop = createCognitiveLoop(builder.build());

  return { loop, world };
}
