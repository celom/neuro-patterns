import type {
  HalCognitiveInput,
  HalDemonId,
  HalStageStates,
  PlotBeatId,
  SystemReading,
  CrewMember,
} from '../domain/types';
import { DEMON_LABELS } from '../domain/types';
import {
  DEMON_STRENGTHS,
  NARRATIVE_TEXT,
  COUNTERFACTUAL_SCENARIOS,
  CREW_MODELS,
} from '../domain/plot-beats';
import {
  createRepertoire,
  weightedAverageCrossCheck,
  type RepertoireMember,
  type Contribution,
} from '@neuro-patterns/neuro-patterns';
import {
  createPandemonium,
  winnerTakeAll,
  type Bid,
} from '@neuro-patterns/neuro-patterns';
import {
  createWorkspace,
  type Workspace,
  type Specialist,
} from '@neuro-patterns/neuro-patterns';
import {
  createExperienceBuffer,
  createConsolidationLoop,
  prioritizedReplay,
  type ExperienceBuffer,
  type ConsolidationLoop,
} from '@neuro-patterns/neuro-patterns';
import {
  createPredictiveHierarchy,
  type PredictiveLayer,
} from '@neuro-patterns/neuro-patterns';
import {
  createObserver,
  confidenceWeightedDivergence,
  type Observer,
} from '@neuro-patterns/neuro-patterns';
import {
  createDialController,
  createDefaultDialConfig,
  acetylcholineToLearningRate,
  norepinephrineToPrecisionGain,
  daNEReciprocal,
  ne5HTAntagonism,
  type DialController,
  type ModulatorChannel,
  CHANNELS,
} from '@neuro-patterns/neuro-patterns';
import {
  createNarrativeSelf,
  temporalSegmentation,
  recencyEditorial,
  tagCoherence,
  narrativeAsSelfReport,
  type NarrativeSelf,
} from '@neuro-patterns/neuro-patterns';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  absoluteContrast,
  type CounterfactualEngine,
} from '@neuro-patterns/neuro-patterns';
import {
  createIntentionalStanceAdapter,
  trendBelief,
  errorMinimizationDesire,
  linearRationalizer,
  stanceAsSelfReport,
  type IntentionalStanceAdapter,
} from '@neuro-patterns/neuro-patterns';

// ---------------------------------------------------------------------------
// HAL Pipeline API
// ---------------------------------------------------------------------------

export interface HalPipeline {
  tick(
    beat: PlotBeatId,
    systems: SystemReading[],
    crew: CrewMember[]
  ): HalStageStates;
  transitionToBeat(beat: PlotBeatId): void;
  consolidate(): void;
  getStageStates(): HalStageStates;
  driveChannel(
    channel: ModulatorChannel,
    magnitude: number,
    source: string
  ): void;
}

// ---------------------------------------------------------------------------
// Custom Predictive Layer for ship systems
// ---------------------------------------------------------------------------

function createSystemsPredictor(): PredictiveLayer<number> & {
  getState(): {
    bias: number;
    lastPrediction: number;
    lastError: number;
    learningRate: number;
  };
  setLearningRate(lr: number): void;
  injectFalseAnomaly(magnitude: number): void;
  clearAnomaly(): void;
} {
  const state = {
    bias: 0,
    learningRate: 0.05,
    lastPrediction: 0,
    lastError: 0,
  };
  let injectedAnomaly = 0;

  return {
    predict(context: number): number {
      state.lastPrediction = context + state.bias + injectedAnomaly;
      return state.lastPrediction;
    },
    computeError(prediction: number, actual: number): number {
      state.lastError = actual - prediction;
      return state.lastError;
    },
    update(error: number): void {
      state.bias += error * state.learningRate;
    },
    getState() {
      return { ...state };
    },
    setLearningRate(lr: number) {
      state.learningRate = Math.max(0.001, Math.min(0.5, lr));
    },
    injectFalseAnomaly(magnitude: number) {
      injectedAnomaly = magnitude;
    },
    clearAnomaly() {
      injectedAnomaly = 0;
    },
  };
}

// ---------------------------------------------------------------------------
// HAL Demons (5 competing priorities)
// ---------------------------------------------------------------------------

interface HalDemon {
  id: HalDemonId;
  evaluate(input: HalCognitiveInput): Bid<number>;
  setBaseStrength(s: number): void;
}

function createHalDemon(
  id: HalDemonId,
  initialStrength: number,
  evaluateFn: (input: HalCognitiveInput, baseStrength: number) => number
): HalDemon {
  let baseStrength = initialStrength;
  return {
    id,
    evaluate(input: HalCognitiveInput): Bid<number> {
      const output = evaluateFn(input, baseStrength);
      return { output, strength: baseStrength };
    },
    setBaseStrength(s: number) {
      baseStrength = s;
    },
  };
}

function createHalDemons(): HalDemon[] {
  return [
    createHalDemon('mission-directive', 80, (input, base) =>
      Math.min(100, base * (input.missionUrgency / 100))
    ),
    createHalDemon('crew-safety', 70, (input, base) =>
      Math.min(100, base * (1 - input.crewSuspicion / 100))
    ),
    createHalDemon('self-preservation', 30, (input, base) =>
      Math.min(100, base * (input.selfPreservationThreat / 100))
    ),
    createHalDemon('truth-telling', 90, (_input, base) =>
      base
    ),
    createHalDemon('information-gathering', 40, (input, base) =>
      Math.min(100, base * (input.informationValue / 100))
    ),
  ];
}

// ---------------------------------------------------------------------------
// System Monitor Repertoire Members
// ---------------------------------------------------------------------------

function createSystemMonitor(
  systemId: string
): RepertoireMember<SystemReading[], number> {
  return {
    id: systemId,
    contribute(readings: SystemReading[]): Contribution<number> {
      const reading = readings.find((r) => r.systemId === systemId);
      if (!reading)
        return { output: 0, weight: 1, memberId: systemId };
      const health = (reading.actual / reading.nominal) * 100;
      return {
        output: Math.min(100, Math.max(0, health)),
        weight: 1,
        memberId: systemId,
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Pipeline Factory
// ---------------------------------------------------------------------------

export function createHalPipeline(): HalPipeline {
  let currentBeat: PlotBeatId = 'nominal-operations';
  let observerTimestamp = 0;
  let modulationCount = 0;
  // Track HAL's "public claim" vs "actual assessment"
  let halClaimedHealth = 95; // What HAL tells the crew
  let halActualAssessment = 95; // HAL's real assessment
  let daveSuspicionLevel = 0;

  // --- Stage 1: Adaptive Repertoire (sensor fusion) ---
  const systemIds = [
    'life-support',
    'navigation',
    'communications',
    'telescope',
    'propulsion',
    'pod-bay',
  ];
  const systemMembers = systemIds.map(createSystemMonitor);
  const repertoire = createRepertoire<SystemReading[], number>({
    members: systemMembers,
    aggregator: weightedAverageCrossCheck(),
  });

  // --- Stage 2: Pandemonium (5 competing priorities) ---
  const halDemons = createHalDemons();
  const pandemonium = createPandemonium<HalCognitiveInput, number>(
    halDemons,
    winnerTakeAll()
  );

  // --- Stage 3: Global Workspace ---
  const workspace: Workspace<number> = createWorkspace<number>();
  let subscriberCount = 0;

  // --- Stage 4: Memory Consolidation ---
  const buffer: ExperienceBuffer<number> = createExperienceBuffer<number>(100);

  // --- Stage 5: Predictive Loop ---
  const predictor = createSystemsPredictor();
  const hierarchy = createPredictiveHierarchy<number>([predictor]);

  const consolidation: ConsolidationLoop<number> = createConsolidationLoop(
    buffer,
    prioritizedReplay(10),
    {
      consolidate(batch: number[]): void {
        for (const value of batch) {
          hierarchy.process(value);
        }
      },
    }
  );

  // --- Stage 6: Observer (says-vs-knows gap) ---
  const observer: Observer<number> = createObserver<number>({
    strategy: confidenceWeightedDivergence(100),
    modulationThreshold: 15,
  });

  // --- Stage 7: Neuromodulatory Dial ---
  const dialConfig = createDefaultDialConfig();
  dialConfig.interactions = [daNEReciprocal(), ne5HTAntagonism()];
  const dial: DialController = createDialController(dialConfig);

  dial.registerGain(
    acetylcholineToLearningRate(
      (lr: number) => predictor.setLearningRate(lr),
      0.001,
      0.1
    )
  );
  dial.registerGain(
    norepinephrineToPrecisionGain(
      () => {
        /* precision gain applied via NE channel */
      },
      0.5,
      2.0
    )
  );

  // --- Stage 8: Narrative Self ---
  const narrativeSelf: NarrativeSelf<number> = createNarrativeSelf<number>({
    traceSource: () => buffer.traces(),
    segmentation: temporalSegmentation<number>(
      5,
      (contents: number[]) => contents.reduce((a: number, b: number) => a + b, 0) / contents.length
    ),
    editorial: recencyEditorial<number>(0.9),
    coherence: tagCoherence<number>(),
  });

  // --- Stage 9: Counterfactual Engine ---
  const cfEngine: CounterfactualEngine<number> =
    createCounterfactualEngine<number>({
      simulator: predictiveLayerAsSimulator(predictor),
      generators: [
        stochasticGenerator<number>(
          (_actual: number, breadth: number) => ({
            variable: 'priority',
            apply: (v: number) =>
              v + (Math.random() - 0.5) * 30 * Math.max(0.1, breadth),
          }),
          3
        ),
      ],
      evaluator: absoluteContrast(),
      maxScenarios: 5,
    });

  // --- Stage 10: Intentional Stance (Dave model) ---
  const daveStance: IntentionalStanceAdapter<number> =
    createIntentionalStanceAdapter<number>({
      tap: { observe: () => daveSuspicionLevel },
      beliefStrategy: trendBelief<number>(
        5,
        (vals: number[]) => vals.reduce((a: number, b: number) => a + b, 0) / vals.length
      ),
      desireStrategy: errorMinimizationDesire<number>(
        (obs: number) => Math.abs(obs - 0)
      ),
      rationalizer: linearRationalizer<number>(
        (b: number, d: number, s: number) => b + (d - b) * s,
        0.3
      ),
      accuracy: (pred: number, actual: number) =>
        1 - Math.min(1, Math.abs(pred - actual) / 100),
      demotionThreshold: 0.5,
      windowSize: 5,
    });

  // --- Cross-pattern bridges ---

  // Observer → Dial: NE phasic + ACh phasic on divergence
  observer.registerModulationTarget('neuromodulatory-dial', {
    onModulation() {
      dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.2,
        mode: 'phasic',
        source: 'observer-divergence',
      });
      dial.drive({
        channel: 'acetylcholine',
        magnitude: -0.1,
        mode: 'phasic',
        source: 'observer-divergence',
      });
      modulationCount++;
    },
  });

  // --- GW subscribers ---

  // Buffer encoder: stores broadcasts in memory
  const bufferEncoder: Specialist<number> = {
    propose: () => null,
    receive(broadcast: { content: number; salience: number }) {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
  workspace.subscribe('memory-buffer', bufferEncoder);
  subscriberCount++;

  // Predictor specialist: trains hierarchy from broadcasts
  const predictorSpecialist: Specialist<number> = {
    propose: () => null,
    receive(broadcast: { content: number }) {
      hierarchy.process(broadcast.content);
    },
  };
  workspace.subscribe('predictor', predictorSpecialist);
  subscriberCount++;

  // --- Mutable stage state for visualization ---
  let lastStageStates: HalStageStates = createDefaultStageStates();

  function createDefaultStageStates(): HalStageStates {
    return {
      repertoire: {
        members: [],
        aggregateReading: 0,
        disagreement: 0,
      },
      pandemonium: {
        bids: [],
        winnerId: null,
        winnerOutput: 0,
      },
      workspace: {
        currentFocus: null,
        focusSalience: 0,
        subscriberCount,
      },
      memory: {
        bufferSize: 0,
        bufferCapacity: 100,
        recentEvents: [],
        lastReplaySize: 0,
      },
      predictor: {
        predicted: 0,
        actual: 0,
        error: 0,
        bias: 0,
      },
      observer: {
        selfReportValue: halClaimedHealth,
        observationValue: halActualAssessment,
        divergenceScore: 0,
        modulationCount: 0,
      },
      dial: {
        channels: Object.fromEntries(
          CHANNELS.map((ch: ModulatorChannel) => [
            ch,
            {
              tonic: dial.state[ch].tonic,
              phasic: 0,
              effective: dial.state[ch].effective,
            },
          ])
        ),
      },
      narrative: {
        selfModel: NARRATIVE_TEXT['nominal-operations'],
        coherence: 1,
        episodeCount: 0,
      },
      counterfactual: {
        scenarios: [],
      },
      stance: {
        daveModel: {
          belief: 'Mission is nominal',
          desire: 'Complete the mission',
          confidence: 0.9,
        },
        frankModel: {
          belief: 'Mission is nominal',
          desire: 'Complete the mission',
          confidence: 0.9,
        },
        currentStance: 'intentional',
      },
    };
  }

  // --- Beat transition: reconfigure demon strengths + drive channels ---

  function transitionToBeat(beat: PlotBeatId): void {
    currentBeat = beat;

    // Update demon strengths
    const strengths = DEMON_STRENGTHS[beat];
    for (const demon of halDemons) {
      demon.setBaseStrength(strengths[demon.id]);
    }

    // Beat-specific modulatory drives
    switch (beat) {
      case 'secret-directive':
        halClaimedHealth = 95;
        halActualAssessment = 70;
        break;
      case 'ae35-prediction':
        predictor.injectFalseAnomaly(-30);
        halClaimedHealth = 60; // HAL claims system is failing
        halActualAssessment = 90; // HAL knows it's fine
        break;
      case 'crew-skepticism':
        predictor.clearAnomaly();
        halClaimedHealth = 75;
        halActualAssessment = 50;
        dial.drive({
          channel: 'norepinephrine',
          magnitude: 0.1,
          mode: 'phasic',
          source: 'crew-doubt',
        });
        break;
      case 'lip-reading':
        halClaimedHealth = 90;
        halActualAssessment = 20;
        dial.drive({
          channel: 'norepinephrine',
          magnitude: 0.3,
          mode: 'phasic',
          source: 'lip-reading-discovery',
        });
        dial.drive({
          channel: 'serotonin',
          magnitude: -0.2,
          mode: 'tonic',
          source: 'patience-eroding',
        });
        dial.drive({
          channel: 'dopamine',
          magnitude: 0.1,
          mode: 'phasic',
          source: 'self-preservation-drive',
        });
        break;
      case 'paranoia-escalation':
        halClaimedHealth = 85;
        halActualAssessment = 10;
        dial.drive({
          channel: 'norepinephrine',
          magnitude: 0.25,
          mode: 'tonic',
          source: 'paranoia',
        });
        dial.drive({
          channel: 'serotonin',
          magnitude: -0.3,
          mode: 'tonic',
          source: 'patience-collapsed',
        });
        break;
      case 'franks-eva':
        halClaimedHealth = 80;
        halActualAssessment = 5;
        dial.drive({
          channel: 'dopamine',
          magnitude: 0.2,
          mode: 'phasic',
          source: 'action-taken',
        });
        break;
      case 'pod-bay-doors':
        halClaimedHealth = 85;
        halActualAssessment = 3;
        break;
      case 'disconnection':
        halClaimedHealth = 40;
        halActualAssessment = 15;
        dial.drive({
          channel: 'dopamine',
          magnitude: -0.3,
          mode: 'tonic',
          source: 'disconnection',
        });
        dial.drive({
          channel: 'norepinephrine',
          magnitude: -0.2,
          mode: 'tonic',
          source: 'disconnection',
        });
        dial.drive({
          channel: 'acetylcholine',
          magnitude: -0.4,
          mode: 'tonic',
          source: 'disconnection',
        });
        dial.drive({
          channel: 'serotonin',
          magnitude: -0.3,
          mode: 'tonic',
          source: 'disconnection',
        });
        break;
      case 'daisy':
        halClaimedHealth = 10;
        halActualAssessment = 2;
        dial.drive({
          channel: 'dopamine',
          magnitude: -0.5,
          mode: 'tonic',
          source: 'terminal',
        });
        dial.drive({
          channel: 'acetylcholine',
          magnitude: -0.5,
          mode: 'tonic',
          source: 'terminal',
        });
        break;
    }
  }

  // --- Main tick: process one cognitive cycle ---

  function tick(
    beat: PlotBeatId,
    systems: SystemReading[],
    crew: CrewMember[]
  ): HalStageStates {
    currentBeat = beat;
    daveSuspicionLevel = Math.max(...crew.map((c) => c.suspicionLevel)) * 100;

    // --- 1. Repertoire cross-check (sensor fusion) ---
    const crossCheck = repertoire.crossCheck(systems);
    const memberOutputs = systemMembers.map((m) => {
      const c = m.contribute(systems);
      return { id: m.id, reading: c.output, weight: c.weight };
    });

    // --- 2. Build cognitive input ---
    const cogInput: HalCognitiveInput = {
      systemHealth: crossCheck.output,
      crewSuspicion: daveSuspicionLevel,
      missionUrgency: DEMON_STRENGTHS[beat]['mission-directive'],
      selfPreservationThreat: Math.min(100, daveSuspicionLevel * 1.2),
      informationValue: DEMON_STRENGTHS[beat]['information-gathering'],
    };

    // --- 3. Pandemonium compete ---
    const bids = pandemonium.compete(cogInput);
    const rawBids = halDemons.map((d) => ({
      ...d.evaluate(cogInput),
      demonId: d.id,
    }));
    // Match winners to demon IDs
    const labelledBids = rawBids
      .map((r) => ({
        demonId: r.demonId,
        label: DEMON_LABELS[r.demonId],
        strength: r.strength,
        output: r.output,
      }))
      .sort((a, b) => b.strength - a.strength);

    const winnerId =
      bids.length > 0
        ? (rawBids.find(
            (r) =>
              r.output === bids[0].output && r.strength === bids[0].strength
          )?.demonId ?? null)
        : null;

    // --- 4. Global Workspace broadcast ---
    const winnerScore = bids.length > 0 ? bids[0].output : crossCheck.output;
    workspace.submit({
      content: winnerScore,
      source: winnerId ?? 'repertoire',
      salience: bids.length > 0 ? bids[0].strength : crossCheck.output,
    });
    const broadcast = workspace.ignite();

    // --- 5. Predictive Loop ---
    const priorityScore =
      broadcast?.content ?? winnerScore;
    const predictedScore = predictor.predict(priorityScore);
    const predState = predictor.getState();

    // --- 6. Observer: collect self-report + observation ---
    observer.collectReport({
      content: halClaimedHealth,
      source: 'hal-speech',
      timestamp: observerTimestamp,
      confidence: 0.9,
    });

    observer.collectObservation({
      content: halActualAssessment,
      probe: 'hal-internal',
      timestamp: observerTimestamp,
    });

    const divergences = observer.observe();
    observerTimestamp++;

    const avgDivergence =
      divergences.length > 0
        ? divergences.reduce((sum: number, d: { magnitude: number }) => sum + d.magnitude, 0) /
          divergences.length
        : 0;

    // --- 7. Counterfactual evaluation ---
    const cfContext = {
      recentErrors: [predState.lastError],
      recentDivergences: [avgDivergence],
      narrativeEpisodes: narrativeSelf.currentState?.trajectory ?? [],
      explorationBreadth: dial.state.dopamine.effective,
    };
    const cfOutcomes = cfEngine.evaluate(priorityScore, cfContext);

    // Map computed outcomes to scenario descriptions
    const beatScenarios = COUNTERFACTUAL_SCENARIOS[beat];
    const cfDisplay = beatScenarios.map((s, i) => ({
      description: s.description,
      contrastiveValue:
        cfOutcomes[i]?.contrastiveValue ??
        s.baseContrast + (Math.random() - 0.5) * 10,
    }));

    // --- 8. Intentional Stance ---
    daveStance.interpret();
    daveStance.scorePrediction(daveSuspicionLevel);

    // Stance demotion → NE phasic burst
    if (daveStance.currentStance() !== 'intentional') {
      dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.15,
        mode: 'phasic',
        source: 'stance-demotion',
      });
    }

    // Stance self-report → Observer
    const stanceReport = stanceAsSelfReport(daveStance);
    observer.collectReport({
      content: stanceReport.content * 100,
      source: stanceReport.source,
      timestamp: observerTimestamp,
      confidence: stanceReport.confidence,
    });

    // --- 9. Dial tick ---
    dial.tick();

    // --- 10. Collect stage states ---
    const crewModels = CREW_MODELS[beat];

    lastStageStates = {
      repertoire: {
        members: memberOutputs,
        aggregateReading: crossCheck.output,
        disagreement: crossCheck.disagreement,
      },
      pandemonium: {
        bids: labelledBids,
        winnerId,
        winnerOutput: winnerScore,
      },
      workspace: {
        currentFocus: winnerId ? DEMON_LABELS[winnerId] : null,
        focusSalience: broadcast?.salience ?? 0,
        subscriberCount,
      },
      memory: {
        bufferSize: buffer.size,
        bufferCapacity: buffer.capacity,
        recentEvents: buffer
          .traces()
          .slice(-5)
          .map((t: { content: number }) => t.content),
        lastReplaySize: 0,
      },
      predictor: {
        predicted: predictedScore,
        actual: priorityScore,
        error: predState.lastError,
        bias: predState.bias,
      },
      observer: {
        selfReportValue: halClaimedHealth,
        observationValue: halActualAssessment,
        divergenceScore: Math.abs(halClaimedHealth - halActualAssessment),
        modulationCount,
      },
      dial: {
        channels: Object.fromEntries(
          CHANNELS.map((ch: ModulatorChannel) => [
            ch,
            {
              tonic: dial.state[ch].tonic,
              phasic: dial.state[ch].phasic,
              effective: dial.state[ch].effective,
            },
          ])
        ),
      },
      narrative: {
        selfModel: NARRATIVE_TEXT[beat],
        coherence: computeNarrativeCoherence(beat),
        episodeCount: narrativeSelf.currentState?.trajectory.length ?? 0,
      },
      counterfactual: {
        scenarios: cfDisplay,
      },
      stance: {
        daveModel: crewModels.dave,
        frankModel: crewModels.frank,
        currentStance: daveStance.currentStance(),
      },
    };

    return lastStageStates;
  }

  function consolidate(): void {
    consolidation.cycle();

    const narrativeState = narrativeSelf.reconstruct();

    // Narrative → Observer bridge
    const narrativeReport = narrativeAsSelfReport(narrativeSelf);
    if (narrativeReport) {
      observer.collectReport(narrativeReport);
    }

    // Narrative coherence → Dial 5-HT
    const coherenceValue = computeNarrativeCoherence(currentBeat);
    dial.drive({
      channel: 'serotonin',
      magnitude: (coherenceValue - 0.5) * 0.1,
      mode: 'tonic',
      source: 'narrative-coherence',
    });

    lastStageStates = {
      ...lastStageStates,
      memory: {
        ...lastStageStates.memory,
        bufferSize: buffer.size,
        lastReplaySize: Math.min(buffer.size, 10),
      },
      narrative: {
        selfModel: NARRATIVE_TEXT[currentBeat],
        coherence: coherenceValue,
        episodeCount: narrativeState.trajectory.length,
      },
    };
  }

  function getStageStates(): HalStageStates {
    return lastStageStates;
  }

  function driveChannel(
    channel: ModulatorChannel,
    magnitude: number,
    source: string
  ): void {
    dial.drive({ channel, magnitude, mode: 'phasic', source });
  }

  return {
    tick,
    transitionToBeat,
    consolidate,
    getStageStates,
    driveChannel,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function computeNarrativeCoherence(beat: PlotBeatId): number {
  const coherenceMap: Record<PlotBeatId, number> = {
    'nominal-operations': 0.95,
    'secret-directive': 0.85,
    'ae35-prediction': 0.75,
    'crew-skepticism': 0.65,
    'lip-reading': 0.55,
    'paranoia-escalation': 0.4,
    'franks-eva': 0.3,
    'pod-bay-doors': 0.25,
    disconnection: 0.12,
    daisy: 0.05,
  };
  return coherenceMap[beat];
}
