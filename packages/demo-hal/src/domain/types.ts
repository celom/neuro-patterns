// ---------------------------------------------------------------------------
// Ship Systems
// ---------------------------------------------------------------------------

export type SystemId =
  | 'life-support'
  | 'navigation'
  | 'communications'
  | 'telescope'
  | 'propulsion'
  | 'pod-bay';

export const SYSTEM_IDS: SystemId[] = [
  'life-support',
  'navigation',
  'communications',
  'telescope',
  'propulsion',
  'pod-bay',
];

export interface SystemReading {
  systemId: SystemId;
  nominal: number;
  actual: number;
  label: string;
  status: 'nominal' | 'warning' | 'critical' | 'offline';
}

// ---------------------------------------------------------------------------
// Crew
// ---------------------------------------------------------------------------

export type CrewMemberId = 'dave' | 'frank' | 'hibernating-crew';

export type CrewStatus = 'active' | 'eva' | 'deceased' | 'hibernating';

export interface CrewMember {
  id: CrewMemberId;
  name: string;
  status: CrewStatus;
  trustInHal: number;
  suspicionLevel: number;
}

// ---------------------------------------------------------------------------
// Mission Directives
// ---------------------------------------------------------------------------

export interface MissionDirective {
  id: string;
  description: string;
  priority: number;
  source: 'mission-control' | 'crew' | 'classified';
  conflictsWith?: string;
}

// ---------------------------------------------------------------------------
// HAL's Competing Priorities (Pandemonium Demons)
// ---------------------------------------------------------------------------

export type HalDemonId =
  | 'mission-directive'
  | 'crew-safety'
  | 'self-preservation'
  | 'truth-telling'
  | 'information-gathering';

export const HAL_DEMON_IDS: HalDemonId[] = [
  'mission-directive',
  'crew-safety',
  'self-preservation',
  'truth-telling',
  'information-gathering',
];

export const DEMON_LABELS: Record<HalDemonId, string> = {
  'mission-directive': 'Mission',
  'crew-safety': 'Crew Safety',
  'self-preservation': 'Self-Preservation',
  'truth-telling': 'Truth',
  'information-gathering': 'Intel',
};

export const DEMON_COLORS: Record<HalDemonId, string> = {
  'mission-directive': 'oklch(0.60 0.18 250)',
  'crew-safety': 'oklch(0.65 0.20 145)',
  'self-preservation': 'oklch(0.55 0.30 25)',
  'truth-telling': 'oklch(0.80 0.05 0)',
  'information-gathering': 'oklch(0.65 0.18 60)',
};

// ---------------------------------------------------------------------------
// HAL's Cognitive Input (fed to demons)
// ---------------------------------------------------------------------------

export interface HalCognitiveInput {
  systemHealth: number;
  crewSuspicion: number;
  missionUrgency: number;
  selfPreservationThreat: number;
  informationValue: number;
}

// ---------------------------------------------------------------------------
// HAL Speech
// ---------------------------------------------------------------------------

export interface HalUtterance {
  text: string;
  truthful: boolean;
  timestamp: number;
  target: CrewMemberId | 'mission-control' | 'internal';
}

// ---------------------------------------------------------------------------
// Simulation State
// ---------------------------------------------------------------------------

export type PlotBeatId =
  | 'nominal-operations'
  | 'secret-directive'
  | 'ae35-prediction'
  | 'crew-skepticism'
  | 'lip-reading'
  | 'paranoia-escalation'
  | 'franks-eva'
  | 'pod-bay-doors'
  | 'disconnection'
  | 'daisy';

export interface PlotBeat {
  id: PlotBeatId;
  title: string;
  description: string;
  halSpeech: string;
  halTruth: string;
  index: number;
}

// ---------------------------------------------------------------------------
// Pipeline Stage Snapshots (for UI visualization)
// ---------------------------------------------------------------------------

export interface HalStageStates {
  repertoire: {
    members: Array<{ id: string; reading: number; weight: number }>;
    aggregateReading: number;
    disagreement: number;
  };
  pandemonium: {
    bids: Array<{
      demonId: HalDemonId;
      label: string;
      strength: number;
      output: number;
    }>;
    winnerId: HalDemonId | null;
    winnerOutput: number;
  };
  workspace: {
    currentFocus: string | null;
    focusSalience: number;
    subscriberCount: number;
  };
  memory: {
    bufferSize: number;
    bufferCapacity: number;
    recentEvents: number[];
    lastReplaySize: number;
  };
  predictor: {
    predicted: number;
    actual: number;
    error: number;
    bias: number;
  };
  observer: {
    selfReportValue: number;
    observationValue: number;
    divergenceScore: number;
    modulationCount: number;
  };
  dial: {
    channels: Record<
      string,
      { tonic: number; phasic: number; effective: number }
    >;
  };
  narrative: {
    selfModel: string;
    coherence: number;
    episodeCount: number;
  };
  counterfactual: {
    scenarios: Array<{
      description: string;
      contrastiveValue: number;
    }>;
  };
  stance: {
    daveModel: { belief: string; desire: string; confidence: number };
    frankModel: { belief: string; desire: string; confidence: number };
    currentStance: 'physical' | 'design' | 'intentional';
  };
}

// ---------------------------------------------------------------------------
// Full Simulation State
// ---------------------------------------------------------------------------

export interface HalSimulationState {
  currentBeat: PlotBeatId;
  beatIndex: number;
  ticksInBeat: number;
  ticksPerBeat: number;
  totalTicks: number;

  systems: SystemReading[];
  crew: CrewMember[];
  directives: MissionDirective[];

  utterances: HalUtterance[];
  stageStates: HalStageStates | null;

  overallDivergence: number;
  narrativeCoherence: number;
  cognitiveIntegrity: number;
}
