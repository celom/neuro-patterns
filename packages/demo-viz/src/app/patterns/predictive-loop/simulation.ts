/**
 * Predictive Loop Simulation Engine
 *
 * Built on top of the real `createPredictiveHierarchy` and `PredictiveLayer`
 * from @neuro-patterns/neuro-patterns. Three concrete PredictiveLayer<BeliefMatrix>
 * implementations resolve degraded text through iterated conjecture-and-refutation:
 *
 *   Layer 0 (Features)  — conjectures glyph features from pixel evidence
 *   Layer 1 (Letters)   — conjectures letter identities from feature evidence
 *   Layer 2 (Words)     — conjectures words from letter evidence + context
 */

import {
  createPredictiveHierarchy,
  type PredictiveLayer,
  type PredictiveHierarchy,
  type CycleTrace,
} from '@neuro-patterns/neuro-patterns';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Belief matrix: [charPosition][charsetIndex] — probability per char per position */
export type BeliefMatrix = number[][];

export interface LayerState {
  /** What the layer currently conjectures (argmax per position). */
  conjecture: number[];
  /** The evidence arriving from below (argmax per position). */
  evidence: number[];
  /** Mismatch between conjecture and evidence (the refutation signal). */
  error: number[];
  /** Per-position hardness: 0 = easy to vary, 1 = hard to vary. */
  hardness: number[];
  /** Cumulative error magnitude for this layer (scalar). */
  totalError: number;
}

export interface CycleSnapshot {
  cycle: number;
  layers: [LayerState, LayerState, LayerState];
  /** The resolved characters (viewer's interpretation). */
  resolvedText: string;
  /** Per-layer total error history up to this cycle. */
  errorHistory: [number[], number[], number[]];
  /** The raw CycleTrace from the library (for the source panel). */
  libraryTrace: CycleTrace<BeliefMatrix> | null;
}

export interface SimulationConfig {
  /** The target sentence (what the degraded text should resolve to). */
  sentence: string;
  /** 0–1 how much noise to apply. */
  noiseLevel: number;
}

// ---------------------------------------------------------------------------
// Character encoding — simple 26-letter + space + punctuation
// ---------------------------------------------------------------------------

const CHARSET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789!@#$%&?.,-\'';

function charToIndex(c: string): number {
  const idx = CHARSET.indexOf(c.toUpperCase());
  return idx >= 0 ? idx : 0;
}

function indexToChar(i: number): string {
  return CHARSET[Math.round(Math.max(0, Math.min(i, CHARSET.length - 1)))];
}

/** Turn a character into a feature vector (one-hot-ish with some spread). */
function charToFeatures(c: string): number[] {
  const idx = charToIndex(c);
  const features = new Array(CHARSET.length).fill(0);
  features[idx] = 1.0;
  const similar = getSimilarChars(idx);
  for (const s of similar) {
    features[s] = 0.15;
  }
  return features;
}

function getSimilarChars(idx: number): number[] {
  const similars: Record<number, number[]> = {
    [ci('B')]: [ci('8'), ci('R'), ci('D')],
    [ci('O')]: [ci('0'), ci('Q'), ci('D')],
    [ci('I')]: [ci('1'), ci('!'), ci('L')],
    [ci('S')]: [ci('5'), ci('$')],
    [ci('A')]: [ci('4')],
    [ci('E')]: [ci('3')],
    [ci('G')]: [ci('6')],
    [ci('T')]: [ci('7')],
    [ci('Z')]: [ci('2')],
    [ci('0')]: [ci('O'), ci('Q')],
    [ci('1')]: [ci('I'), ci('L'), ci('!')],
    [ci('5')]: [ci('S')],
  };
  return similars[idx] ?? [];
}

function ci(c: string): number {
  return charToIndex(c);
}

// ---------------------------------------------------------------------------
// Text degradation
// ---------------------------------------------------------------------------

const SUBSTITUTION_MAP: Record<string, string[]> = {
  A: ['@', '4', 'A'],
  B: ['8', 'B', '6'],
  E: ['3', 'E', '€'],
  G: ['6', 'G', '9'],
  I: ['!', '1', 'I'],
  O: ['0', 'O', 'Q'],
  S: ['$', '5', 'S'],
  T: ['7', 'T', '+'],
  L: ['1', 'L', '!'],
  R: ['R', '2'],
  Z: ['2', 'Z'],
};

export function degradeText(
  sentence: string,
  noiseLevel: number,
  seed = 0,
): string {
  let rng = mulberry32(seed);
  return sentence
    .toUpperCase()
    .split('')
    .map((c) => {
      if (c === ' ') return ' ';
      const r = rng();
      rng = mulberry32(Math.floor(r * 1e9));
      if (r < noiseLevel) {
        const subs = SUBSTITUTION_MAP[c];
        if (subs) {
          const pick = Math.floor(rng() * subs.length);
          rng = mulberry32(Math.floor(rng() * 1e9));
          return subs[pick];
        }
        const ri = Math.floor(rng() * 10) + 27;
        rng = mulberry32(Math.floor(rng() * 1e9));
        return CHARSET[Math.min(ri, CHARSET.length - 1)];
      }
      return c;
    })
    .join('');
}

function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Word-level context (simple dictionary priors for disambiguation)
// ---------------------------------------------------------------------------

const COMMON_WORDS = new Set([
  'THE', 'BRAIN', 'PREDICTS', 'ITSELF', 'WHAT', 'YOU', 'SEE', 'IS',
  'NOT', 'REAL', 'YOUR', 'MODEL', 'OF', 'WORLD', 'A', 'EVERY',
  'PERCEPTION', 'HALLUCINATION', 'THAT', 'HAPPENS', 'TO', 'BE', 'RIGHT',
  'BANK', 'STEEP', 'RIVER', 'RUNS', 'DEEP', 'INTO', 'NIGHT', 'ERRORS',
  'DRIVE', 'LEARNING', 'EACH', 'LAYER', 'CONJECTURES', 'AND', 'TESTS',
  'SIGNAL', 'NOISE', 'FROM', 'ABOVE', 'BELOW', 'PREDICTIONS', 'FLOW', 'DOWN',
]);

function wordScore(candidate: string): number {
  if (COMMON_WORDS.has(candidate)) return 1.0;
  for (const word of COMMON_WORDS) {
    if (editDistance1(candidate, word)) return 0.6;
  }
  return 0.1;
}

function editDistance1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let diffs = 0;
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i++) {
    if (a[i] !== b[i]) diffs++;
    if (diffs > 1) return false;
  }
  return diffs === 1;
}

// ---------------------------------------------------------------------------
// Concrete PredictiveLayer implementations using the library interface
// ---------------------------------------------------------------------------

/** Internal state exposed for visualization instrumentation. */
interface InstrumentedLayer extends PredictiveLayer<BeliefMatrix> {
  /** Direct access to the layer's current beliefs for visualization. */
  getBeliefs(): BeliefMatrix;
  /** Resize beliefs to match a new sentence length. */
  resize(n: number): void;
}

function createBeliefLayer(lr: number, numPositions: number): InstrumentedLayer {
  const beliefs: BeliefMatrix = uniformBeliefs(numPositions);

  return {
    predict(_context: BeliefMatrix): BeliefMatrix {
      // The layer's prediction IS its current beliefs —
      // "here is what I conjecture the input looks like"
      return beliefs;
    },

    computeError(prediction: BeliefMatrix, actual: BeliefMatrix): BeliefMatrix {
      // Error = element-wise difference between actual evidence and our conjecture.
      // Positive error means actual > prediction (evidence exceeds expectation).
      return prediction.map((predRow, i) => {
        const actRow = actual[i];
        if (!actRow) return predRow.map(() => 0);
        return predRow.map((p, c) => (actRow[c] ?? 0) - p);
      });
    },

    update(error: BeliefMatrix): void {
      // Revise beliefs proportional to error, gated by learning rate.
      // This is the conjecture-revision step.
      for (let i = 0; i < beliefs.length; i++) {
        const errRow = error[i];
        if (!errRow) continue;
        for (let c = 0; c < CHARSET.length; c++) {
          beliefs[i][c] += lr * (errRow[c] ?? 0);
        }
        normalize(beliefs[i]);
      }
    },

    getBeliefs() {
      return beliefs;
    },

    resize(n: number) {
      const uniform = () => new Array(CHARSET.length).fill(1 / CHARSET.length);
      while (beliefs.length < n) beliefs.push(uniform());
      beliefs.length = n;
    },
  };
}

/**
 * Word-level layer that extends the base belief layer with dictionary priors.
 * Before each prediction, it biases its beliefs toward known words using
 * the letter layer's current output as context.
 */
function createWordLayer(
  lr: number,
  numPositions: number,
  getLetterBeliefs: () => BeliefMatrix,
): InstrumentedLayer {
  const base = createBeliefLayer(lr, numPositions);

  return {
    ...base,

    predict(context: BeliefMatrix): BeliefMatrix {
      // Apply word-level priors before predicting
      applyWordPriors(base.getBeliefs(), getLetterBeliefs());
      return base.predict(context);
    },
  };
}

function applyWordPriors(beliefs: BeliefMatrix, letterBeliefs: BeliefMatrix) {
  const currentLetters = letterBeliefs.map((b) => indexToChar(argmax(b)));
  const text = currentLetters.join('');
  const words = text.split(' ');
  let pos = 0;

  for (const word of words) {
    let bestWord = word;
    let bestScore = wordScore(word);

    for (const known of COMMON_WORDS) {
      if (known.length === word.length) {
        const score = wordScore(known);
        let matches = 0;
        for (let i = 0; i < word.length; i++) {
          if (word[i] === known[i]) matches++;
        }
        const combined = score * 0.6 + (matches / word.length) * 0.4;
        if (combined > bestScore) {
          bestScore = combined;
          bestWord = known;
        }
      }
    }

    if (bestScore > 0.5) {
      for (let i = 0; i < word.length; i++) {
        const globalPos = pos + i;
        if (globalPos < beliefs.length) {
          beliefs[globalPos][charToIndex(bestWord[i])] += 0.3;
          normalize(beliefs[globalPos]);
        }
      }
    }

    pos += word.length + 1;
  }
}

// ---------------------------------------------------------------------------
// Simulation — wraps createPredictiveHierarchy from the library
// ---------------------------------------------------------------------------

export interface Simulation {
  config: SimulationConfig;
  degradedText: string;
  cycle: number;
  snapshot: CycleSnapshot;
  /** The library hierarchy — exposed so the source panel can reference it. */
  hierarchy: PredictiveHierarchy<BeliefMatrix>;
  step(): CycleSnapshot;
  reset(config?: Partial<SimulationConfig>): void;
  injectSurprise(newSentence: string): void;
}

export function createSimulation(initialConfig: SimulationConfig): Simulation {
  let config = { ...initialConfig };
  let degraded = '';
  let cycle = 0;
  let errorHistory: [number[], number[], number[]] = [[], [], []];

  // Create three concrete PredictiveLayer<BeliefMatrix> instances
  const initLen = initialConfig.sentence.length;
  let featureLayer = createBeliefLayer(0.4, initLen);
  let letterLayer = createBeliefLayer(0.2, initLen);
  let wordLayer = createWordLayer(0.08, initLen, () => letterLayer.getBeliefs());

  // Wire them into the library's createPredictiveHierarchy
  let hierarchy = createPredictiveHierarchy<BeliefMatrix>([
    featureLayer,
    letterLayer,
    wordLayer,
  ]);

  function reset(newConfig?: Partial<SimulationConfig>) {
    if (newConfig) config = { ...config, ...newConfig };
    const clean = config.sentence.toUpperCase();
    degraded = degradeText(clean, config.noiseLevel, Date.now() % 1e6);
    cycle = 0;
    errorHistory = [[], [], []];

    featureLayer = createBeliefLayer(0.4, clean.length);
    letterLayer = createBeliefLayer(0.2, clean.length);
    wordLayer = createWordLayer(0.08, clean.length, () => letterLayer.getBeliefs());
    hierarchy = createPredictiveHierarchy<BeliefMatrix>([
      featureLayer,
      letterLayer,
      wordLayer,
    ]);
  }

  function step(): CycleSnapshot {
    cycle++;
    const clean = config.sentence.toUpperCase();
    const n = clean.length;

    // Convert degraded text to feature vectors — this is the raw input
    const inputFeatures: BeliefMatrix = [];
    for (let i = 0; i < n; i++) {
      const c = i < degraded.length ? degraded[i] : ' ';
      inputFeatures.push(charToFeatures(c));
    }

    // Run one full cycle through the library hierarchy.
    // This calls predict → computeError → update on each layer
    // in the standard bottom-up-then-top-down sweep.
    const trace = hierarchy.processWithTrace(inputFeatures);

    // Additional top-down refinement pass:
    // Higher layers' beliefs constrain lower layers (the hallmark of
    // predictive coding — top-down expectations shape bottom-up processing).
    const wordBeliefs = wordLayer.getBeliefs();
    const letterBeliefs = letterLayer.getBeliefs();
    const featureBeliefs = featureLayer.getBeliefs();

    for (let i = 0; i < n; i++) {
      // Word → Letter influence
      for (let c = 0; c < CHARSET.length; c++) {
        letterBeliefs[i][c] =
          letterBeliefs[i][c] * 0.85 + (wordBeliefs[i]?.[c] ?? 0) * 0.15;
      }
      normalize(letterBeliefs[i]);

      // Letter → Feature influence
      for (let c = 0; c < CHARSET.length; c++) {
        featureBeliefs[i][c] =
          featureBeliefs[i][c] * 0.9 + letterBeliefs[i][c] * 0.1;
      }
      normalize(featureBeliefs[i]);
    }

    // Build visualization-specific layer states from the instrumented layers
    const featureState = buildLayerState(featureBeliefs, inputFeatures);
    const letterState = buildLayerState(letterBeliefs, featureBeliefs);
    const wordState = buildLayerState(wordBeliefs, letterBeliefs);

    errorHistory[0].push(featureState.totalError);
    errorHistory[1].push(letterState.totalError);
    errorHistory[2].push(wordState.totalError);

    const resolvedText = wordState.conjecture
      .map((idx) => indexToChar(idx))
      .join('');

    return {
      cycle,
      layers: [featureState, letterState, wordState],
      resolvedText,
      errorHistory: [
        [...errorHistory[0]],
        [...errorHistory[1]],
        [...errorHistory[2]],
      ],
      libraryTrace: trace,
    };
  }

  function injectSurprise(newSentence: string) {
    config.sentence = newSentence;
    const clean = newSentence.toUpperCase();
    degraded = degradeText(clean, config.noiseLevel, Date.now() % 1e6);
    featureLayer.resize(clean.length);
    letterLayer.resize(clean.length);
    wordLayer.resize(clean.length);
  }

  function buildInitialSnapshot(): CycleSnapshot {
    const uniformEvidence = uniformBeliefs(config.sentence.length);
    return {
      cycle: 0,
      layers: [
        buildLayerState(featureLayer.getBeliefs(), uniformEvidence),
        buildLayerState(letterLayer.getBeliefs(), uniformEvidence),
        buildLayerState(wordLayer.getBeliefs(), uniformEvidence),
      ],
      resolvedText: degraded,
      errorHistory: [[], [], []],
      libraryTrace: null,
    };
  }

  // Initialize
  reset();

  return {
    get config() { return config; },
    get degradedText() { return degraded; },
    get cycle() { return cycle; },
    get hierarchy() { return hierarchy; },
    snapshot: buildInitialSnapshot(),
    step() {
      const s = step();
      this.snapshot = s;
      return s;
    },
    reset(newConfig?: Partial<SimulationConfig>) {
      reset(newConfig);
      this.snapshot = buildInitialSnapshot();
    },
    injectSurprise,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildLayerState(
  beliefs: BeliefMatrix,
  evidenceBeliefs: BeliefMatrix,
): LayerState {
  const n = beliefs.length;
  const conjecture = new Array(n);
  const evidence = new Array(n);
  const error = new Array(n);
  const hardness = new Array(n);
  let totalError = 0;

  for (let i = 0; i < n; i++) {
    conjecture[i] = argmax(beliefs[i]);
    evidence[i] = argmax(evidenceBeliefs[i]);
    const evidIdx = evidence[i];
    error[i] = 1 - beliefs[i][evidIdx];
    totalError += Math.abs(error[i]);
    hardness[i] = Math.max(...beliefs[i]);
  }

  return { conjecture, evidence, error, hardness, totalError: totalError / n };
}

function uniformBeliefs(n: number): BeliefMatrix {
  return Array.from({ length: n }, () =>
    new Array(CHARSET.length).fill(1 / CHARSET.length),
  );
}

function argmax(arr: number[]): number {
  let maxIdx = 0;
  let maxVal = arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > maxVal) {
      maxVal = arr[i];
      maxIdx = i;
    }
  }
  return maxIdx;
}

function normalize(arr: number[]) {
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  if (sum === 0) {
    const uniform = 1 / arr.length;
    for (let i = 0; i < arr.length; i++) arr[i] = uniform;
    return;
  }
  for (let i = 0; i < arr.length; i++) arr[i] /= sum;
}

// ---------------------------------------------------------------------------
// Preset sentences
// ---------------------------------------------------------------------------

export const SENTENCES = {
  primary: 'THE BRAIN PREDICTS',
  surprise1: 'EVERY PERCEPTION IS A HALLUCINATION',
  surprise2: 'ERRORS DRIVE LEARNING',
  surprise3: 'THE RIVER BANK IS STEEP',
} as const;
