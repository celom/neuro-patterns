/**
 * Predictive Loop Simulation Engine
 *
 * Drives the text-disambiguation visualization. Three layers resolve
 * degraded text through iterated conjecture-and-refutation:
 *
 *   Layer 0 (Features)  — conjectures glyph features from pixel evidence
 *   Layer 1 (Letters)   — conjectures letter identities from feature evidence
 *   Layer 2 (Words)     — conjectures words from letter evidence + context
 *
 * Each cycle: bottom-up actuals → top-down conjectures → error → update.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface LayerState {
  /** What the layer currently conjectures. */
  conjecture: number[];
  /** The evidence arriving from below. */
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
  // Add slight activation to visually similar characters
  const similar = getSimilarChars(idx);
  for (const s of similar) {
    features[s] = 0.15;
  }
  return features;
}

/** Get indices of characters that look similar (for realistic ambiguity). */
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

/** Degrade a clean sentence into a noisy version. */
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
        // Random substitution for chars without a map
        const ri = Math.floor(rng() * 10) + 27; // pick a digit/symbol
        rng = mulberry32(Math.floor(rng() * 1e9));
        return CHARSET[Math.min(ri, CHARSET.length - 1)];
      }
      return c;
    })
    .join('');
}

// Simple seeded PRNG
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
// Word-level context (simple bigram priors for disambiguation)
// ---------------------------------------------------------------------------

const COMMON_WORDS = new Set([
  'THE',
  'BRAIN',
  'PREDICTS',
  'ITSELF',
  'WHAT',
  'YOU',
  'SEE',
  'IS',
  'NOT',
  'REAL',
  'YOUR',
  'MODEL',
  'OF',
  'WORLD',
  'A',
  'EVERY',
  'PERCEPTION',
  'HALLUCINATION',
  'THAT',
  'HAPPENS',
  'TO',
  'BE',
  'RIGHT',
  'BANK',
  'STEEP',
  'RIVER',
  'RUNS',
  'DEEP',
  'INTO',
  'NIGHT',
  'ERRORS',
  'DRIVE',
  'LEARNING',
  'EACH',
  'LAYER',
  'CONJECTURES',
  'AND',
  'TESTS',
  'SIGNAL',
  'NOISE',
  'FROM',
  'ABOVE',
  'BELOW',
  'PREDICTIONS',
  'FLOW',
  'DOWN',
]);

/** Score how likely a word candidate is (simple dictionary + edit distance). */
function wordScore(candidate: string): number {
  if (COMMON_WORDS.has(candidate)) return 1.0;
  // Check edit distance 1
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
// Simulation State
// ---------------------------------------------------------------------------

export interface Simulation {
  config: SimulationConfig;
  /** The degraded input text. */
  degradedText: string;
  /** Current cycle number. */
  cycle: number;
  /** Current snapshot of all three layers. */
  snapshot: CycleSnapshot;
  /** Process one cycle. Returns the new snapshot. */
  step(): CycleSnapshot;
  /** Reset to initial state with optional new config. */
  reset(config?: Partial<SimulationConfig>): void;
  /** Inject a surprise: swap the target sentence mid-stream. */
  injectSurprise(newSentence: string): void;
}

interface InternalLayerModel {
  /** Per-character position: probability distribution over CHARSET. */
  beliefs: number[][];
  /** Learning rate for this layer. */
  lr: number;
  /** Accumulated confidence per position. */
  confidence: number[];
}

export function createSimulation(initialConfig: SimulationConfig): Simulation {
  let config = { ...initialConfig };
  let degraded = '';
  let cycle = 0;
  let errorHistory: [number[], number[], number[]] = [[], [], []];

  // Three layers with different learning rates
  function makeLayer(numChars: number, lr: number): InternalLayerModel {
    const uniform = () =>
      new Array(CHARSET.length).fill(1 / CHARSET.length);
    return {
      beliefs: Array.from({ length: numChars }, uniform),
      lr,
      confidence: new Array(numChars).fill(0),
    };
  }

  const initLen = initialConfig.sentence.length;
  let featureLayer = makeLayer(initLen, 0.4);
  let letterLayer = makeLayer(initLen, 0.2);
  let wordLayer = makeLayer(initLen, 0.08);

  function reset(newConfig?: Partial<SimulationConfig>) {
    if (newConfig) config = { ...config, ...newConfig };
    const clean = config.sentence.toUpperCase();
    degraded = degradeText(clean, config.noiseLevel, Date.now() % 1e6);
    cycle = 0;
    errorHistory = [[], [], []];
    featureLayer = makeLayer(clean.length, 0.4);
    letterLayer = makeLayer(clean.length, 0.2);
    wordLayer = makeLayer(clean.length, 0.08);
  }

  function buildLayerState(
    model: InternalLayerModel,
    evidenceBeliefs: number[][],
  ): LayerState {
    const n = model.beliefs.length;
    const conjecture = new Array(n);
    const evidence = new Array(n);
    const error = new Array(n);
    const hardness = new Array(n);

    let totalError = 0;

    for (let i = 0; i < n; i++) {
      // Conjecture = argmax of belief
      conjecture[i] = argmax(model.beliefs[i]);
      // Evidence = argmax of evidence beliefs
      evidence[i] = argmax(evidenceBeliefs[i]);
      // Error = 1 - belief at the evidence position
      const evidIdx = evidence[i];
      error[i] = 1 - model.beliefs[i][evidIdx];
      totalError += Math.abs(error[i]);
      // Hardness = max belief (high = concentrated = hard to vary)
      hardness[i] = Math.max(...model.beliefs[i]);
    }

    return {
      conjecture,
      evidence,
      error,
      hardness,
      totalError: totalError / n,
    };
  }

  function step(): CycleSnapshot {
    cycle++;
    const clean = config.sentence.toUpperCase();
    const n = clean.length;

    // Phase 1: Bottom-up — compute feature evidence from degraded input
    const inputFeatures: number[][] = [];
    for (let i = 0; i < n; i++) {
      const c = i < degraded.length ? degraded[i] : ' ';
      inputFeatures.push(charToFeatures(c));
    }

    // Phase 2: Feature layer conjectures, compared against raw input
    updateLayer(featureLayer, inputFeatures);

    // Phase 3: Letter layer conjectures, using feature layer as evidence
    // Letter layer also gets a hint from its own priors
    updateLayer(letterLayer, featureLayer.beliefs);

    // Phase 4: Word layer conjectures, using letter layer + word context
    // First, apply word-level context priors to word layer beliefs
    applyWordContext(wordLayer, letterLayer, clean);
    updateLayer(wordLayer, letterLayer.beliefs);

    // Phase 5: Top-down — word layer predictions refine letter layer
    for (let i = 0; i < n; i++) {
      const wordInfluence = 0.15;
      for (let c = 0; c < CHARSET.length; c++) {
        letterLayer.beliefs[i][c] =
          letterLayer.beliefs[i][c] * (1 - wordInfluence) +
          wordLayer.beliefs[i][c] * wordInfluence;
      }
      normalize(letterLayer.beliefs[i]);
    }

    // Phase 6: Letter predictions refine feature layer
    for (let i = 0; i < n; i++) {
      const letterInfluence = 0.1;
      for (let c = 0; c < CHARSET.length; c++) {
        featureLayer.beliefs[i][c] =
          featureLayer.beliefs[i][c] * (1 - letterInfluence) +
          letterLayer.beliefs[i][c] * letterInfluence;
      }
      normalize(featureLayer.beliefs[i]);
    }

    // Build layer states
    const featureState = buildLayerState(featureLayer, inputFeatures);
    const letterState = buildLayerState(letterLayer, featureLayer.beliefs);
    const wordState = buildLayerState(wordLayer, letterLayer.beliefs);

    errorHistory[0].push(featureState.totalError);
    errorHistory[1].push(letterState.totalError);
    errorHistory[2].push(wordState.totalError);

    // Resolved text = word layer's best guess
    const resolvedText = wordState.conjecture
      .map((idx) => indexToChar(idx))
      .join('');

    const snapshot: CycleSnapshot = {
      cycle,
      layers: [featureState, letterState, wordState],
      resolvedText,
      errorHistory: [
        [...errorHistory[0]],
        [...errorHistory[1]],
        [...errorHistory[2]],
      ],
    };

    return snapshot;
  }

  function updateLayer(
    model: InternalLayerModel,
    evidence: number[][],
  ) {
    const n = model.beliefs.length;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < CHARSET.length; c++) {
        // Bayesian-ish update: blend beliefs toward evidence
        model.beliefs[i][c] =
          model.beliefs[i][c] * (1 - model.lr) +
          evidence[i][c] * model.lr;
      }
      normalize(model.beliefs[i]);
      // Update confidence (exponential moving average of max belief)
      model.confidence[i] =
        model.confidence[i] * 0.8 + Math.max(...model.beliefs[i]) * 0.2;
    }
  }

  function applyWordContext(
    wLayer: InternalLayerModel,
    lLayer: InternalLayerModel,
    _clean: string,
  ) {
    // Extract current best-guess letters from letter layer
    const currentLetters = lLayer.beliefs.map((b) =>
      indexToChar(argmax(b)),
    );

    // Split into words by spaces and apply word priors
    const text = currentLetters.join('');
    const words = text.split(' ');
    let pos = 0;

    for (const word of words) {
      // Find best matching known word
      let bestWord = word;
      let bestScore = wordScore(word);

      for (const known of COMMON_WORDS) {
        if (known.length === word.length) {
          const score = wordScore(known);
          // Check how many letters already match
          let matches = 0;
          for (let i = 0; i < word.length; i++) {
            if (word[i] === known[i]) matches++;
          }
          const matchRatio = matches / word.length;
          const combined = score * 0.6 + matchRatio * 0.4;
          if (combined > bestScore) {
            bestScore = combined;
            bestWord = known;
          }
        }
      }

      // If we found a good word match, bias the word layer toward it
      if (bestScore > 0.5) {
        for (let i = 0; i < word.length; i++) {
          const globalPos = pos + i;
          if (globalPos < wLayer.beliefs.length) {
            const targetIdx = charToIndex(bestWord[i]);
            // Gentle bias toward the word-level conjecture
            wLayer.beliefs[globalPos][targetIdx] += 0.3;
            normalize(wLayer.beliefs[globalPos]);
          }
        }
      }

      pos += word.length + 1; // +1 for the space
    }
  }

  function injectSurprise(newSentence: string) {
    config.sentence = newSentence;
    const clean = newSentence.toUpperCase();
    degraded = degradeText(clean, config.noiseLevel, Date.now() % 1e6);

    // Keep existing layer models but resize if needed
    const n = clean.length;
    resizeLayer(featureLayer, n);
    resizeLayer(letterLayer, n);
    resizeLayer(wordLayer, n);
    // Don't reset error history — the spike is the point
  }

  function resizeLayer(model: InternalLayerModel, n: number) {
    const uniform = () =>
      new Array(CHARSET.length).fill(1 / CHARSET.length);
    while (model.beliefs.length < n) {
      model.beliefs.push(uniform());
      model.confidence.push(0);
    }
    model.beliefs.length = n;
    model.confidence.length = n;
  }

  function buildInitialSnapshot(): CycleSnapshot {
    const uniformEvidence = Array.from(
      { length: config.sentence.length },
      () => new Array(CHARSET.length).fill(1 / CHARSET.length),
    );
    return {
      cycle: 0,
      layers: [
        buildLayerState(featureLayer, uniformEvidence),
        buildLayerState(letterLayer, uniformEvidence),
        buildLayerState(wordLayer, uniformEvidence),
      ],
      resolvedText: degraded,
      errorHistory: [[], [], []],
    };
  }

  // Initialize
  reset();

  const initialSnapshot = buildInitialSnapshot();

  return {
    get config() {
      return config;
    },
    get degradedText() {
      return degraded;
    },
    get cycle() {
      return cycle;
    },
    snapshot: initialSnapshot,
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
// Preset sentences for the visualization
// ---------------------------------------------------------------------------

export const SENTENCES = {
  primary: 'THE BRAIN PREDICTS',
  surprise1: 'EVERY PERCEPTION IS A HALLUCINATION',
  surprise2: 'ERRORS DRIVE LEARNING',
  surprise3: 'THE RIVER BANK IS STEEP',
} as const;
