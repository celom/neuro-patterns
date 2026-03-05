export interface PatternEntry {
  id: string;
  number: number;
  name: string;
  shortName: string;
  module: string;
  description: string;
}

export const patterns: PatternEntry[] = [
  {
    id: 'predictive-loop',
    number: 2,
    name: 'Predictive Loop',
    shortName: 'Predictive',
    module: 'predictive-loop',
    description:
      'Vertical error-correction: top-down predictions, bottom-up errors',
  },
  {
    id: 'pandemonium',
    number: 3,
    name: 'Pandemonium Engine',
    shortName: 'Pandemonium',
    module: 'pandemonium',
    description:
      'Horizontal competition: demons bid, inhibition resolves',
  },
  {
    id: 'global-workspace',
    number: 4,
    name: 'Global Workspace Broadcast',
    shortName: 'Workspace',
    module: 'global-workspace',
    description:
      'Information integration: salience competition, broadcast to all',
  },
  {
    id: 'memory-consolidation',
    number: 5,
    name: 'Memory Consolidation Loop',
    shortName: 'Memory',
    module: 'memory-consolidation',
    description:
      'Temporal persistence: fast buffer, selective replay, slow consolidation',
  },
  {
    id: 'heterophenomenological-observer',
    number: 6,
    name: 'Heterophenomenological Observer',
    shortName: 'Observer',
    module: 'heterophenomenological-observer',
    description:
      'Meta-level monitoring: self-reports vs observations, divergence detection',
  },
  {
    id: 'adaptive-repertoire',
    number: 7,
    name: 'Adaptive Repertoire',
    shortName: 'Repertoire',
    module: 'adaptive-repertoire',
    description:
      'Cooperative population coding: differently-wrong members cross-check to cancel errors',
  },
  {
    id: 'neuromodulatory-dial',
    number: 8,
    name: 'Neuromodulatory Dial',
    shortName: 'Dial',
    module: 'neuromodulatory-dial',
    description:
      'Four-channel gain modulation: DA/NE/ACh/5-HT cross-cutting meta-control',
  },
  {
    id: 'narrative-self',
    number: 9,
    name: 'Narrative Self Aggregator',
    shortName: 'Narrative',
    module: 'narrative-self',
    description:
      'Event-sourced identity: episode segmentation, editorial strategies, Multiple Drafts',
  },
  {
    id: 'counterfactual-engine',
    number: 10,
    name: 'Repertoire of Counterfactuals',
    shortName: 'Counterfactual',
    module: 'counterfactual-engine',
    description:
      'Decoupled modal reasoning: interventions, simulation without update, contrastive ranking',
  },
  {
    id: 'intentional-stance',
    number: 11,
    name: 'Intentional Stance Adapter',
    shortName: 'Intentional',
    module: 'intentional-stance',
    description:
      'Attributed belief-desire interface: behavior observation, stance demotion',
  },
  {
    id: 'afferent-transducer',
    number: 12,
    name: 'Afferent Transducer',
    shortName: 'Transducer',
    module: 'afferent-transducer',
    description:
      'Sensory boundary: independent dimension checks, appraisal routing',
  },
];
