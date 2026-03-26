// ---------------------------------------------------------------------------
// Adaptive Forager — Domain Types
// ---------------------------------------------------------------------------
// Three strata: Body (Damasio), World (Dennett), Knowledge (Deutsch)

// ---- Cell & World Types ----------------------------------------------------

export type CellType = 'nutrient' | 'toxin' | 'neutral' | 'agent';

export type Action =
  | 'move-forward'
  | 'turn-left'
  | 'turn-right'
  | 'eat'
  | 'flee'
  | 'wait';

export interface CellObservation {
  type: CellType;
  position: [number, number];
  distance: number;
  direction: number;
}

export interface PredictedBehavior {
  effect: 'beneficial' | 'harmful' | 'neutral';
  magnitude: number;
}

export interface EnvironmentTheory {
  rules: Map<CellType, PredictedBehavior>;
  confidence: number;
  formationTick: number;
  refutationCount: number;
}

// ---- Regime ----------------------------------------------------------------

export interface Regime {
  /** Maps cell types to their actual effects (the ground truth). */
  effects: Map<CellType, PredictedBehavior>;
  /** Nutrient spawn rate (cells per tick). */
  nutrientSpawnRate: number;
  /** Whether threats are mobile. */
  threatsMove: boolean;
}

// ---- ForagerState — the T type for the cognitive loop ----------------------

export interface ForagerState {
  // Body (Damasio) — homeostatic grounding
  energy: number; // 0-1, depletes over time, restored by nutrients
  arousal: number; // 0-1, spikes on surprise/threat, decays to baseline
  stress: number; // accumulated prediction error

  // World (Dennett) — behavioral grounding
  position: [number, number];
  heading: number; // radians
  visibleCells: CellObservation[];
  lastAction: Action;

  // Knowledge (Deutsch) — epistemic grounding
  activeTheory: EnvironmentTheory;
  theoryCandidates: EnvironmentTheory[];
  predictionError: number;

  // Meta
  tick: number;
  /** Which demon/mechanism claims responsibility for the action (set by pandemonium winner). */
  _attribution?: string;
}

// ---- Shared Modulator Gains ------------------------------------------------
// Mutable state bridging the Neuromodulatory Dial to the Pandemonium demons.
// The Dial's gain functions write here; demons read to scale their bids.

export interface ModulatorGains {
  /** DA → exploration/foraging temperature */
  explorationDrive: number;
  /** NE → alertness/threat sensitivity */
  alertness: number;
  /** ACh → attentional focus / learning rate */
  attentionFocus: number;
  /** 5-HT → behavioral inhibition / patience */
  patience: number;
}

// ---- World Configuration ---------------------------------------------------

export interface WorldConfig {
  width: number;
  height: number;
  nutrientCount: number;
  toxinCount: number;
  agentCount: number;
  visionRange: number;
  visionAngle: number; // radians, full cone angle
  energyDecayRate: number;
  arousalDecayRate: number;
  stressDecayRate: number;
  regimeChangeInterval: [number, number]; // min/max ticks between changes
}

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  width: 15,
  height: 15,
  nutrientCount: 6,
  toxinCount: 3,
  agentCount: 2,
  visionRange: 5,
  visionAngle: Math.PI / 2, // 90 degrees
  energyDecayRate: 0.008,
  arousalDecayRate: 0.05,
  stressDecayRate: 0.02,
  regimeChangeInterval: [80, 200],
};

// ---- Grid Cell -------------------------------------------------------------

export interface GridCell {
  type: CellType | 'empty';
  position: [number, number];
  /** For nutrients: ticks until regeneration. 0 = present. */
  regenTimer: number;
}

// ---- Agent (NPC) -----------------------------------------------------------

export type AgentStrategy = 'greedy' | 'random' | 'oscillating';

export interface NPCAgent {
  id: string;
  position: [number, number];
  heading: number;
  strategy: AgentStrategy;
}

// ---- Creature (the player) -------------------------------------------------

export interface Creature {
  position: [number, number];
  heading: number;
  energy: number;
  arousal: number;
  stress: number;
  alive: boolean;
}
