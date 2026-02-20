import type {
  Bid,
  Demon,
  InhibitionStrategy,
} from '@neuro-patterns/neuro-patterns';
import {
  createPandemonium,
  softmax as libSoftmax,
  topK,
  winnerTakeAll,
} from '@neuro-patterns/neuro-patterns';

// ── Types ──────────────────────────────────────────────────────────────────

export type Phase = 'broadcast' | 'compete' | 'resolve';
export type StrategyId = 'wta' | 'top3' | 'softmax';
export type BehaviorId =
  | 'fight'
  | 'flee'
  | 'forage'
  | 'rest'
  | 'socialize'
  | 'explore';

export interface Environment {
  threat: number; // 0-100
  hunger: number; // 0-100
  energy: number; // 0-100
  social: number; // 0-100
}

export interface BehaviorDemonDefinition {
  id: BehaviorId;
  name: string;
  color: string;
  response: (env: Environment) => number;
}

export interface Scenario {
  name: string;
  label: string;
  base: Environment;
  duration: number;
}

export interface DemonBidState {
  id: BehaviorId;
  name: string;
  bid: number;
  color: string;
  isWinner: boolean;
  softmaxWeight: number;
}

export interface State {
  phase: Phase;
  demons: DemonBidState[];
  environment: Environment;
  scenarioIndex: number;
  scenarioStep: number;
  winnerHistory: BehaviorId[];
  ambiguityHistory: number[];
  ambiguity: number;
  time: number;
  cycleCount: number;
}

// ── Math helpers ───────────────────────────────────────────────────────────

function gaussian(x: number, center: number, spread: number): number {
  return Math.exp(-0.5 * ((x - center) / spread) ** 2);
}

function sigmoid(x: number, threshold: number): number {
  return 1 / (1 + Math.exp(-0.1 * (x - threshold)));
}

function inverseSigmoid(x: number, threshold: number): number {
  return 1 - sigmoid(x, threshold);
}

// ── Constants ──────────────────────────────────────────────────────────────

export const DEMON_SPECS: BehaviorDemonDefinition[] = [
  {
    // Fight: stand ground against moderate threat when energized.
    // Peaks at threat ~55 (doesn't pick fights with overwhelming odds).
    // Boosted by hunger (defending a food source) and pack presence
    // (social confidence). Collapses when energy is too low to sustain a fight.
    id: 'fight',
    name: 'Fight',
    color: 'rgb(249, 115, 22)',
    response: (env) => {
      const threatWindow = gaussian(env.threat, 55, 22);
      const canSustain = sigmoid(env.energy, 35);
      const hungerAggression = 1 + 0.3 * sigmoid(env.hunger, 60);
      const packBoldness = 1 + 0.2 * sigmoid(env.social, 50);
      return threatWindow * canSustain * hungerAggression * packBoldness * 0.5;
    },
  },
  {
    // Flee: primary survival response — activates above moderate threat.
    // Unlike fight's gaussian peak, flee uses a sigmoid: once threat is high
    // enough, fleeing is always urgent. Modulated by energy — an exhausted
    // creature can still try to flee (0.3 floor) but is less effective.
    // Boosted when alone (no pack backup to rely on).
    id: 'flee',
    name: 'Flee',
    color: 'rgb(239, 68, 68)',
    response: (env) => {
      const threatUrgency = sigmoid(env.threat, 60);
      const canFlee = 0.3 + 0.7 * sigmoid(env.energy, 25);
      const aloneVulnerability = 1 + 0.2 * inverseSigmoid(env.social, 40);
      return threatUrgency * canFlee * aloneVulnerability * 0.7;
    },
  },
  {
    // Forage: seek food when hungry and safe enough to search.
    // Requires some energy (foraging is active work — scavenging, digging,
    // stalking prey). Safety is gated hard: even starving, a creature
    // won't forage in high danger. This creates the core tension in
    // "Hungry Near Danger" — forage bids high but threat suppresses it.
    id: 'forage',
    name: 'Forage',
    color: 'rgb(34, 197, 94)',
    response: (env) => {
      const hungerDrive = sigmoid(env.hunger, 50);
      const isSafe = inverseSigmoid(env.threat, 45);
      const canSearch = sigmoid(env.energy, 30);
      return hungerDrive * isSafe * canSearch * 0.8;
    },
  },
  {
    // Rest: conserve energy when exhausted and safe.
    // Boosted by social proximity — resting near allies is safer
    // (sentinel behavior in social animals). Completely suppressed
    // by threat. In "Exhausted in Open" this creates the key dilemma:
    // energy is critical but moderate threat makes resting dangerous.
    id: 'rest',
    name: 'Rest',
    color: 'rgb(96, 165, 250)',
    response: (env) => {
      const exhaustion = sigmoid(100 - env.energy, 60);
      const isSafe = inverseSigmoid(env.threat, 35);
      const socialSafety = 1 + 0.25 * sigmoid(env.social, 50);
      return exhaustion * isSafe * socialSafety * 0.7;
    },
  },
  {
    // Socialize: engage with nearby allies when safe and capable.
    // Requires energy (social interaction is metabolically costly)
    // and low hunger (satiated creatures are more social — post-prandial
    // grooming is widespread in primates). In "Pack Gathering" this
    // dominates because all conditions align: allies present, safe, fed.
    id: 'socialize',
    name: 'Socialize',
    color: 'rgb(34, 211, 238)',
    response: (env) => {
      const alliesNearby = sigmoid(env.social, 55);
      const isSafe = inverseSigmoid(env.threat, 40);
      const canEngage = sigmoid(env.energy, 30);
      const satiated = 1 + 0.2 * inverseSigmoid(env.hunger, 50);
      return alliesNearby * isSafe * canEngage * satiated * 0.6;
    },
  },
  {
    // Explore: wander and discover when nothing is urgent.
    // The "curiosity" behavior — requires safety, satiation, and energy.
    // Mildly boosted when alone (lone wanderer instinct — less social
    // anchoring). This is the weakest peak by design: exploration is
    // what an animal does when no other drive is pressing, the baseline
    // of an organism with no immediate needs.
    id: 'explore',
    name: 'Explore',
    color: 'rgb(168, 85, 247)',
    response: (env) => {
      const noThreat = inverseSigmoid(env.threat, 30);
      const notHungry = inverseSigmoid(env.hunger, 45);
      const hasEnergy = sigmoid(env.energy, 40);
      const loneWanderer = 1 + 0.15 * inverseSigmoid(env.social, 40);
      return noThreat * notHungry * hasEnergy * loneWanderer * 0.35;
    },
  },
];

export const SCENARIOS: Scenario[] = [
  {
    name: 'calmMeadow',
    label: 'Calm Meadow',
    base: { threat: 10, hunger: 30, energy: 80, social: 20 },
    duration: 8,
  },
  {
    name: 'growingHunger',
    label: 'Growing Hunger',
    base: { threat: 15, hunger: 75, energy: 60, social: 10 },
    duration: 8,
  },
  {
    name: 'predatorSpotted',
    label: 'Predator Spotted',
    base: { threat: 75, hunger: 20, energy: 70, social: 15 },
    duration: 10,
  },
  {
    name: 'hungryNearDanger',
    label: 'Hungry Near Danger',
    base: { threat: 55, hunger: 70, energy: 50, social: 25 },
    duration: 12,
  },
  {
    name: 'packGathering',
    label: 'Pack Gathering',
    base: { threat: 10, hunger: 25, energy: 50, social: 85 },
    duration: 8,
  },
  {
    name: 'exhaustedInOpen',
    label: 'Exhausted in Open',
    base: { threat: 45, hunger: 60, energy: 15, social: 10 },
    duration: 10,
  },
];

export const PHASE_META: Record<
  Phase,
  { label: string; badge: string; mechanism: string }
> = {
  broadcast: {
    label: 'BROADCAST',
    badge: 'bg-violet-500/15 border-violet-500/30 text-violet-400',
    mechanism:
      'The environment is sensed and broadcast to all behavioral drives simultaneously.',
  },
  compete: {
    label: 'COMPETE',
    badge: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    mechanism:
      'Each drive evaluates the environment independently and bids with urgency.',
  },
  resolve: {
    label: 'RESOLVE',
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    mechanism:
      'The inhibition strategy resolves the competition \u2014 survivors become the action plan.',
  },
};

export const STRATEGY_META: Record<
  StrategyId,
  { label: string; subtitle: string }
> = {
  wta: { label: 'Decisive', subtitle: 'Commits fully to one behavior' },
  top3: { label: 'Strategic', subtitle: 'Keeps a layered plan of three' },
  softmax: {
    label: 'Adaptive',
    subtitle: 'Weights all options proportionally',
  },
};

// ── Environment computation ────────────────────────────────────────────────

function getEnvironment(scenario: Scenario, step: number): Environment {
  const drift = (dim: number) =>
    dim + Math.sin(step * 0.4) * 4 + (Math.random() - 0.5) * 6;
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  return {
    threat: clamp(drift(scenario.base.threat)),
    hunger: clamp(drift(scenario.base.hunger)),
    energy: clamp(drift(scenario.base.energy)),
    social: clamp(drift(scenario.base.social)),
  };
}

// ── Strategy builder ───────────────────────────────────────────────────────

function buildStrategy<O>(id: StrategyId): InhibitionStrategy<O> {
  switch (id) {
    case 'wta':
      return winnerTakeAll<O>();
    case 'top3':
      return topK<O>(3);
    case 'softmax':
      // Temperature must match the bid magnitude range (~0–0.8).
      // At T=10, bids/T ≈ 0–0.08 → exp() is near-uniform (looks like averaging).
      // At T=0.15, a bid of 0.6 vs 0.1 → exp(4) vs exp(0.67) → ~87% vs ~3%.
      return libSoftmax<O>(0.15);
  }
}

// ── Ambiguity computation ──────────────────────────────────────────────────

function computeAmbiguity(bids: number[]): number {
  const max = Math.max(...bids);
  if (max < 0.01) return 0;
  const normalized = bids.map((b) => b / max);
  const above = normalized.filter((n) => n > 0.4);
  if (above.length <= 1) return 0;
  const variance =
    above.reduce((sum, v) => {
      const diff = v - 1;
      return sum + diff * diff;
    }, 0) / above.length;
  return Math.min(1, (above.length / bids.length) * (1 - variance));
}

// ── State machine ──────────────────────────────────────────────────────────

const DEFAULT_ENV: Environment = { threat: 0, hunger: 0, energy: 0, social: 0 };

export function initState(): State {
  return {
    phase: 'broadcast',
    demons: DEMON_SPECS.map((d) => ({
      id: d.id,
      name: d.name,
      bid: 0,
      color: d.color,
      isWinner: false,
      softmaxWeight: 1 / DEMON_SPECS.length,
    })),
    environment: DEFAULT_ENV,
    scenarioIndex: 0,
    scenarioStep: 0,
    winnerHistory: [],
    ambiguityHistory: [],
    ambiguity: 0,
    time: 0,
    cycleCount: 0,
  };
}

export function stepState(s: State, strategyId: StrategyId): State {
  const time = s.time + 1;

  // ── BROADCAST: advance scenario, compute environment ──
  if (s.phase === 'broadcast') {
    let scenarioIndex = s.scenarioIndex;
    let scenarioStep = s.scenarioStep + 1;
    const currentDuration =
      SCENARIOS[scenarioIndex % SCENARIOS.length].duration;
    if (scenarioStep >= currentDuration) {
      scenarioIndex++;
      scenarioStep = 0;
    }

    const scenario = SCENARIOS[scenarioIndex % SCENARIOS.length];
    const environment = getEnvironment(scenario, scenarioStep);

    return {
      ...s,
      phase: 'compete',
      environment,
      scenarioIndex,
      scenarioStep,
      time,
    };
  }

  // ── COMPETE: create Demons, run pandemonium ──
  if (s.phase === 'compete') {
    const env = s.environment;

    const demons: Demon<Environment, BehaviorId>[] = DEMON_SPECS.map(
      (demon) => ({
        evaluate(input: Environment): Bid<BehaviorId> {
          const raw = demon.response(input);
          // Add some noise to bids to prevent ties and create ambiguity. This makes the
          // visualization more interesting — without noise, many scenarios have clear
          // winners and low ambiguity, which doesn't showcase the dynamics as well.
          const noise = (Math.random() - 0.5) * 0.08;
          return { output: demon.id, strength: Math.max(0, raw + noise) };
        },
      }),
    );

    const strategy = buildStrategy<BehaviorId>(strategyId);
    const pandemonium = createPandemonium(demons, strategy);
    const { rawBids, selected } = pandemonium.competeWit  hTrace(env);

    const winnerSet = new Set(selected.map((b) => b.output));

    const softmaxWeightMap = new Map<BehaviorId, number>();
    if (strategyId === 'softmax') {
      for (const bid of selected) {
        softmaxWeightMap.set(bid.output, bid.strength);
      }
    }

    const demonStates: DemonBidState[] = DEMON_SPECS.map((def, i) => ({
      id: def.id,
      name: def.name,
      bid: rawBids[i].strength,
      color: def.color,
      isWinner: winnerSet.has(def.id),
      softmaxWeight: softmaxWeightMap.get(def.id) ?? 0,
    }));

    const bidValues = rawBids.map((b) => b.strength);
    const ambiguity = computeAmbiguity(bidValues);

    return {
      ...s,
      phase: 'resolve',
      demons: demonStates,
      ambiguity,
      time,
    };
  }

  // ── RESOLVE: record history, cycle back ──
  const topWinner = [...s.demons].sort((a, b) => b.bid - a.bid)[0];
  const winnerHistory = [...s.winnerHistory, topWinner.id].slice(-30);
  const ambiguityHistory = [...s.ambiguityHistory, s.ambiguity].slice(-30);

  return {
    ...s,
    phase: 'broadcast',
    winnerHistory,
    ambiguityHistory,
    cycleCount: s.cycleCount + 1,
    time,
  };
}

// ── Narrative generators ───────────────────────────────────────────────────

function currentScenario(s: State): Scenario {
  return SCENARIOS[s.scenarioIndex % SCENARIOS.length];
}

function topDemon(s: State): DemonBidState {
  return [...s.demons].sort((a, b) => b.bid - a.bid)[0];
}

function topDemonsAbove(s: State, threshold: number): DemonBidState[] {
  const max = Math.max(...s.demons.map((d) => d.bid));
  if (max < 0.01) return [];
  return s.demons
    .filter((d) => d.bid / max > threshold)
    .sort((a, b) => b.bid - a.bid);
}

export function getWhat(s: State): string {
  if (s.cycleCount < 1) {
    return 'A creature surveys its environment. Six behavioral drives are standing by.';
  }

  const scenario = currentScenario(s);
  const top = topDemon(s);
  const contenders = topDemonsAbove(s, 0.5);

  if (contenders.length >= 3) {
    const names = contenders
      .slice(0, 3)
      .map((d) => d.name)
      .join(', ');
    return `${scenario.label} \u2014 ${names} are deadlocked. The situation is genuinely ambiguous.`;
  }
  if (s.environment.threat > 60) {
    return `${scenario.label} \u2014 ${top.name} takes the lead. Danger dominates the environment.`;
  }
  if (s.environment.hunger > 60 && s.environment.threat < 30) {
    return `${scenario.label} \u2014 hunger is rising. ${top.name} bids ${top.bid.toFixed(2)}.`;
  }
  return `${scenario.label}. ${top.name} bids ${top.bid.toFixed(2)}.`;
}

export function getWhy(s: State, strategyId: StrategyId): string {
  if (s.phase === 'broadcast') {
    return 'All six drives evaluate the environment independently. No drive knows what the others recommend.';
  }

  if (s.phase === 'compete') {
    const scenario = currentScenario(s);
    if (s.ambiguity > 0.5) {
      return `${scenario.label} creates genuine ambiguity \u2014 multiple drives respond strongly to the same environment.`;
    }
    return 'Each drive computes its urgency based on threat, hunger, energy, and social proximity.';
  }

  // resolve phase — explain strategy-specific behavior
  const top = topDemon(s);
  switch (strategyId) {
    case 'wta':
      return `Decisive: ${top.name} takes over \u2014 fast but ignores all other drives.`;
    case 'top3': {
      const winners = s.demons.filter((d) => d.isWinner).map((d) => d.name);
      return `Strategic: ${winners.join(', ')} survive \u2014 a layered plan with fallback behaviors.`;
    }
    case 'softmax':
      return 'Adaptive: every drive gets a proportional weight \u2014 the creature can hedge across actions.';
  }
}

export function getCompetitionInsight(s: State): string {
  if (s.ambiguityHistory.length < 3) {
    return 'Gathering data\u2026 watch how competition intensity changes across scenarios.';
  }

  const recent = s.ambiguityHistory.slice(-5);
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;

  if (avg > 0.6) {
    return 'Competition is intensifying \u2014 multiple drives are deadlocked. The environment is genuinely ambiguous.';
  }
  if (avg < 0.2) {
    const top = topDemon(s);
    return `Clear consensus \u2014 ${top.name} dominates. The environment strongly favors one behavior.`;
  }
  return 'Moderate competition. Several drives are viable but one has an edge.';
}
