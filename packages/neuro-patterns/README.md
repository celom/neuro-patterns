# @celom/neuro-patterns

Neuroscience-inspired design patterns for composable cognitive architectures, in the tradition of the Gang of Four.

## Install

```bash
npm install @celom/neuro-patterns
```

## What this is

A TypeScript library that catalogs 11 design patterns for cognitive and neural architectures. Each pattern is a composable, substrate-independent building block grounded in neuroscience, philosophy of mind, and distributed systems theory.

## Patterns

| Pattern | Inspired by |
|---------|-------------|
| **Predictive Loop** | Predictive coding (Rao & Ballard 1999) |
| **Pandemonium Engine** | Selfridge's Pandemonium (1959), Mixture of Experts |
| **Global Workspace Broadcast** | Global Workspace Theory (Baars 1988) |
| **Memory Consolidation Loop** | Complementary Learning Systems (McClelland et al. 1995) |
| **Heterophenomenological Observer** | Dennett's heterophenomenology |
| **Adaptive Repertoire** | Population coding, neural ensembles |
| **Neuromodulatory Dial** | Neuromodulatory systems (dopamine, serotonin, etc.) |
| **Narrative Self Aggregator** | Dennett's narrative self, autobiographical memory |
| **Repertoire of Counterfactuals** | Prefrontal counterfactual reasoning |
| **Intentional Stance Adapter** | Dennett's intentional stance |
| **Afferent Transducer** | Sensory transduction, Damasio's somatic markers |

## Usage

```typescript
import {
  createPandemonium,
  createPredictiveHierarchy,
  softmax,
  type Demon,
  type PredictiveLayer,
} from '@celom/neuro-patterns';

// A layer whose state is its estimate of the input level
function levelLayer(rate: number): PredictiveLayer<number> {
  let level = 0;
  return {
    predict: (state) => state,
    computeError: (prediction, signal) => signal - prediction,
    update(errorBelow, _errorAbove, precision) {
      level += errorBelow * rate * precision;
    },
    state: () => level,
  };
}

// Predictive Loop: predictions flow top-down, errors bottom-up
const hierarchy = createPredictiveHierarchy([levelLayer(0.5)]);
hierarchy.setPrecision(0.8); // weight on prediction errors
hierarchy.process(10); // 4: one sweep moved the level toward 10

// Pandemonium Engine: demons bid, an inhibition strategy resolves the competition
const demons: Demon<number, string>[] = [
  { evaluate: (n) => ({ output: 'even', strength: n % 2 === 0 ? 0.9 : 0.1 }) },
  { evaluate: (n) => ({ output: 'odd', strength: n % 2 === 0 ? 0.1 : 0.9 }) },
];
const strategy = softmax<string>(0.5);
const pandemonium = createPandemonium(demons, strategy);
pandemonium.compete(4); // both bids; 'even' holds 0.83 of the strength
strategy.setTemperature(0.1); // the next compete() gives 'even' over 0.99
```

All patterns compose through TypeScript generics — see the [full documentation](https://github.com/celom/neuro-patterns) for composition examples.

## License

Apache-2.0
