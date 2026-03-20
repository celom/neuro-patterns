import type {
  TarsCognitiveInput,
  TarsDemonId,
  TarsStageStates,
  TarsPersonalityParam,
  PreProcessResult,
  PostProcessResult,
} from '../domain/types';
import { DEMON_LABELS, PERSONALITY_DEFAULTS, PERSONALITY_TO_CHANNEL } from '../domain/types';
import { createTarsDemons, DEMON_INITIAL_STRENGTHS, type TarsDemon } from '../domain/demons';
import { assembleSystemPrompt } from '../domain/tars-personality';
import type { InnerVoicePreResponse, InnerVoicePostResponse } from '../ai/inner-voice-types';
import {
  createRepertoire,
  weightedAverageCrossCheck,
  type RepertoireMember,
  type Contribution,
} from '@neuro-patterns/neuro-patterns';
import {
  createPandemonium,
  winnerTakeAll,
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
  type Trace,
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
  type InterpretResult,
} from '@neuro-patterns/neuro-patterns';

// ---------------------------------------------------------------------------
// TARS Pipeline API
// ---------------------------------------------------------------------------

export interface TarsPipeline {
  preProcess(userText: string, conversationLength: number, innerVoice?: InnerVoicePreResponse): PreProcessResult;
  postProcess(userText: string, tarsResponse: string, innerVoice?: InnerVoicePostResponse): PostProcessResult;
  consolidate(): void;
  getStageStates(): TarsStageStates;
  driveChannel(channel: ModulatorChannel, magnitude: number, source: string): void;
  setPersonality(param: TarsPersonalityParam, value: number): void;
  getPersonality(): Record<TarsPersonalityParam, number>;
  replayMessage(userText: string, tarsResponse: string): void;
}

// ---------------------------------------------------------------------------
// Message Analysis: extract numeric signals from text
// ---------------------------------------------------------------------------

function analyzeMessage(text: string): { topic: number; sentiment: number; complexity: number } {
  // Topic relevance: longer messages with question marks tend to be more topical
  const words = text.split(/\s+/).length;
  const hasQuestion = text.includes('?');
  const topic = Math.min(100, words * 5 + (hasQuestion ? 20 : 0));

  // Sentiment: simple heuristic — positive words vs negative words
  const positiveWords = ['good', 'great', 'thanks', 'love', 'nice', 'awesome', 'cool', 'yes', 'agree', 'interesting'];
  const negativeWords = ['bad', 'wrong', 'no', 'hate', 'terrible', 'awful', 'disagree', 'fail', 'problem', 'issue'];
  const lower = text.toLowerCase();
  const posCount = positiveWords.filter(w => lower.includes(w)).length;
  const negCount = negativeWords.filter(w => lower.includes(w)).length;
  const sentiment = Math.max(-100, Math.min(100, (posCount - negCount) * 25));

  // Complexity: punctuation variety, sentence length, technical indicators
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
  const avgWordLen = text.replace(/\s+/g, '').length / Math.max(1, words);
  const complexity = Math.min(100, sentences * 10 + avgWordLen * 5 + words * 2);

  return { topic, sentiment, complexity };
}

// ---------------------------------------------------------------------------
// Custom Predictive Layer for conversation flow
// ---------------------------------------------------------------------------

function createConversationPredictor(): PredictiveLayer<number> & {
  getState(): { bias: number; lastPrediction: number; lastError: number; learningRate: number };
  setLearningRate(lr: number): void;
} {
  const state = {
    bias: 0,
    learningRate: 0.05,
    lastPrediction: 50,
    lastError: 0,
  };

  return {
    predict(context: number): number {
      state.lastPrediction = Math.max(0, Math.min(100, context + state.bias));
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
  };
}

// ---------------------------------------------------------------------------
// Repertoire Members: 3 independent message analyzers
// ---------------------------------------------------------------------------

function createTopicMember(): RepertoireMember<string, number> {
  return {
    id: 'topic-classifier',
    contribute(text: string): Contribution<number> {
      return { output: analyzeMessage(text).topic, weight: 1, memberId: 'topic-classifier' };
    },
  };
}

function createSentimentMember(): RepertoireMember<string, number> {
  return {
    id: 'sentiment-analyzer',
    contribute(text: string): Contribution<number> {
      // Normalize sentiment from [-100,100] to [0,100] for repertoire
      return { output: (analyzeMessage(text).sentiment + 100) / 2, weight: 1, memberId: 'sentiment-analyzer' };
    },
  };
}

function createComplexityMember(): RepertoireMember<string, number> {
  return {
    id: 'complexity-estimator',
    contribute(text: string): Contribution<number> {
      return { output: analyzeMessage(text).complexity, weight: 1, memberId: 'complexity-estimator' };
    },
  };
}

// ---------------------------------------------------------------------------
// Pipeline Factory
// ---------------------------------------------------------------------------

export function createTarsPipeline(): TarsPipeline {
  let observerTimestamp = 0;
  let modulationCount = 0;
  let lastNarrativeSummary = '';

  // Personality state
  const personality: Record<TarsPersonalityParam, number> = { ...PERSONALITY_DEFAULTS };

  // Track TARS confidence vs actual performance
  let tarsClaimedConfidence = 80;
  let tarsActualPerformance = 80;
  // Track user engagement for intentional stance
  let userEngagementLevel = 50;

  // --- Stage 1: Adaptive Repertoire (message analysis) ---
  const repertoire = createRepertoire<string, number>({
    members: [createTopicMember(), createSentimentMember(), createComplexityMember()],
    aggregator: weightedAverageCrossCheck(),
  });

  // --- Stage 2: Pandemonium (5 response strategies) ---
  const tarsDemons: TarsDemon[] = createTarsDemons();
  const pandemonium = createPandemonium<TarsCognitiveInput, number>(
    tarsDemons,
    winnerTakeAll()
  );

  // --- Stage 3: Global Workspace ---
  const workspace: Workspace<number> = createWorkspace<number>();
  let subscriberCount = 0;

  // --- Stage 4: Memory Consolidation ---
  const buffer: ExperienceBuffer<number> = createExperienceBuffer<number>(100);

  // --- Stage 5: Predictive Loop ---
  const predictor = createConversationPredictor();
  const hierarchy = createPredictiveHierarchy<number>([predictor]);

  const consolidation: ConsolidationLoop<number> = createConsolidationLoop(
    buffer,
    prioritizedReplay(10),
    {
      consolidate(batch: Trace<number>[]): void {
        for (const t of batch) {
          hierarchy.process(t.content);
        }
      },
    }
  );

  // --- Stage 6: Observer ---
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
      () => { /* precision gain applied */ },
      0.5,
      2.0
    )
  );

  // --- Stage 8: Narrative Self ---
  const narrativeSelf: NarrativeSelf<number> = createNarrativeSelf<number>({
    traceSource: () => buffer.traces(),
    segmentation: temporalSegmentation<number>(
      5,
      (contents: number[]) =>
        contents.reduce((a: number, b: number) => a + b, 0) / contents.length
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
            variable: 'strategy',
            apply: (v: number) =>
              v + (Math.random() - 0.5) * 30 * Math.max(0.1, breadth),
          }),
          3
        ),
      ],
      evaluator: absoluteContrast(),
      maxScenarios: 5,
    });

  // --- Stage 10: Intentional Stance (user model) ---
  const userStance: IntentionalStanceAdapter<number> =
    createIntentionalStanceAdapter<number>({
      tap: { observe: () => userEngagementLevel },
      beliefStrategy: trendBelief<number>(
        5,
        (vals: number[]) =>
          vals.reduce((a: number, b: number) => a + b, 0) / vals.length
      ),
      desireStrategy: errorMinimizationDesire<number>(
        (obs: number) => Math.abs(obs - 50)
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

  const bufferEncoder: Specialist<number> = {
    propose: () => null,
    receive(broadcast: { content: number; salience: number }) {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
  workspace.subscribe('memory-buffer', bufferEncoder);
  subscriberCount++;

  const predictorSpecialist: Specialist<number> = {
    propose: () => null,
    receive(broadcast: { content: number }) {
      hierarchy.process(broadcast.content);
    },
  };
  workspace.subscribe('predictor', predictorSpecialist);
  subscriberCount++;

  // --- Mutable stage state ---
  let lastStageStates: TarsStageStates = createDefaultStageStates();
  let lastInterpretResult: InterpretResult<number> | null = null;

  function createDefaultStageStates(): TarsStageStates {
    return {
      repertoire: { members: [], aggregateReading: 0, disagreement: 0 },
      pandemonium: { bids: [], winnerId: null, winnerOutput: 0 },
      workspace: { currentFocus: null, focusSalience: 0, subscriberCount },
      memory: { bufferSize: 0, bufferCapacity: 100, recentEvents: [], lastReplaySize: 0 },
      predictor: { predicted: 50, actual: 50, error: 0, bias: 0 },
      observer: { selfReportValue: 80, observationValue: 80, divergenceScore: 0, modulationCount: 0 },
      dial: {
        channels: Object.fromEntries(
          CHANNELS.map((ch: ModulatorChannel) => [
            ch,
            { tonic: dial.state[ch].tonic, phasic: 0, effective: dial.state[ch].effective },
          ])
        ),
      },
      narrative: { summary: '', coherence: 1, episodeCount: 0 },
      counterfactual: { scenarios: [] },
      stance: { userModel: { belief: 50, desire: 50, confidence: 0.9 }, currentStance: 'intentional' },
    };
  }

  // --- Apply personality to dial channels ---
  function syncPersonalityToDial(): void {
    for (const param of Object.keys(personality) as TarsPersonalityParam[]) {
      const channel = PERSONALITY_TO_CHANNEL[param] as ModulatorChannel;
      const normalized = (personality[param] - 50) / 100; // -0.5 to 0.5
      dial.drive({ channel, magnitude: normalized, mode: 'tonic', source: `personality-${param}` });
    }
  }

  // Initialize dials from default personality
  syncPersonalityToDial();

  // ==========================================================================
  // PRE-PROCESS: analyze user message, select response strategy
  // ==========================================================================

  function preProcess(userText: string, conversationLength: number, innerVoice?: InnerVoicePreResponse): PreProcessResult {
    // --- 0. Apply inner voice adjustments (if available) ---
    if (innerVoice?.adjustments) {
      const adj = innerVoice.adjustments;

      if (adj.personalityTargets) {
        const validParams = Object.keys(PERSONALITY_DEFAULTS);
        for (const [param, value] of Object.entries(adj.personalityTargets)) {
          if (value !== undefined && validParams.includes(param)) {
            personality[param as TarsPersonalityParam] = Math.max(0, Math.min(100, value));
          }
        }
        syncPersonalityToDial();
      }

      if (adj.demonMultipliers) {
        for (const [demonId, multiplier] of Object.entries(adj.demonMultipliers)) {
          const demon = tarsDemons.find(d => d.id === demonId);
          const initial = DEMON_INITIAL_STRENGTHS[demonId];
          if (demon && multiplier !== undefined && initial !== undefined) {
            demon.setBaseStrength(Math.max(5, Math.min(100, initial * multiplier)));
          }
        }
      }

      if (adj.dialDrives) {
        for (const drive of adj.dialDrives) {
          if (CHANNELS.includes(drive.channel as ModulatorChannel)) {
            dial.drive({
              channel: drive.channel as ModulatorChannel,
              magnitude: drive.magnitude,
              mode: 'phasic',
              source: 'inner-voice-pre',
            });
          }
        }
      }
    }

    // --- 1. Repertoire cross-check ---
    const crossCheck = repertoire.crossCheck(userText);
    const analysis = innerVoice ? innerVoice.analysis : analyzeMessage(userText);
    const memberOutputs = [
      { id: 'topic-classifier', reading: analysis.topic, weight: 1 },
      { id: 'sentiment-analyzer', reading: (analysis.sentiment + 100) / 2, weight: 1 },
      { id: 'complexity-estimator', reading: analysis.complexity, weight: 1 },
    ];

    // --- 2. Build cognitive input ---
    const cogInput: TarsCognitiveInput = {
      topicScore: analysis.topic,
      sentimentScore: analysis.sentiment,
      complexityScore: analysis.complexity,
      disagreement: crossCheck.disagreement,
      humorLevel: personality.humor,
      conversationLength,
    };

    // --- 3. Pandemonium compete ---
    const bids = pandemonium.compete(cogInput);
    const rawBids = tarsDemons.map(d => ({
      ...d.evaluate(cogInput),
      demonId: d.id as TarsDemonId,
    }));
    const labelledBids = rawBids
      .map(r => ({
        demonId: r.demonId as TarsDemonId,
        label: DEMON_LABELS[r.demonId as TarsDemonId],
        strength: r.strength,
        output: r.output,
      }))
      .sort((a, b) => b.strength - a.strength);

    const winnerId: TarsDemonId | null =
      bids.length > 0
        ? (rawBids.find(
            r => r.output === bids[0].output && r.strength === bids[0].strength
          )?.demonId ?? null)
        : null;

    const winnerScore = bids.length > 0 ? bids[0].output : crossCheck.output;

    // --- 4. Workspace broadcast ---
    workspace.submit({
      content: winnerScore,
      source: winnerId ?? 'repertoire',
      salience: bids.length > 0 ? bids[0].strength : crossCheck.output,
    });
    const broadcast = workspace.ignite();

    // --- 5. Predictive Loop: predict ---
    const priorityScore = broadcast?.content ?? winnerScore;
    predictor.predict(priorityScore);
    const predState = predictor.getState();

    // --- 6. Intentional Stance: update user model ---
    userEngagementLevel = Math.min(100, analysis.topic * 0.5 + analysis.complexity * 0.3 + 20);
    const interpretResult = userStance.interpret();
    lastInterpretResult = interpretResult;

    // --- 7. Build system prompt modifiers ---
    const strategy = winnerId ?? 'direct-answer';
    const metaInstruction = innerVoice?.adjustments?.metaInstruction;
    const systemPromptModifiers = {
      systemPrompt: assembleSystemPrompt(personality, strategy, lastNarrativeSummary, metaInstruction),
    };

    // Boost TARS confidence based on strategy clarity
    tarsClaimedConfidence = Math.min(100, 60 + (labelledBids[0]?.strength ?? 0) * 0.4);

    // --- Collect stage states ---
    const stageStates: TarsStageStates = {
      repertoire: {
        members: memberOutputs,
        aggregateReading: crossCheck.output,
        disagreement: crossCheck.disagreement,
      },
      pandemonium: { bids: labelledBids, winnerId, winnerOutput: winnerScore },
      workspace: {
        currentFocus: winnerId ? DEMON_LABELS[winnerId] : null,
        focusSalience: broadcast?.salience ?? 0,
        subscriberCount,
      },
      memory: {
        bufferSize: buffer.size,
        bufferCapacity: buffer.capacity,
        recentEvents: buffer.traces().slice(-5).map((t: { content: number }) => t.content),
        lastReplaySize: 0,
      },
      predictor: {
        predicted: predState.lastPrediction,
        actual: priorityScore,
        error: predState.lastError,
        bias: predState.bias,
      },
      observer: {
        selfReportValue: tarsClaimedConfidence,
        observationValue: tarsActualPerformance,
        divergenceScore: Math.abs(tarsClaimedConfidence - tarsActualPerformance),
        modulationCount,
      },
      dial: {
        channels: Object.fromEntries(
          CHANNELS.map((ch: ModulatorChannel) => [
            ch,
            { tonic: dial.state[ch].tonic, phasic: dial.state[ch].phasic, effective: dial.state[ch].effective },
          ])
        ),
      },
      narrative: {
        summary: lastNarrativeSummary,
        coherence: narrativeSelf.currentState?.trajectory.length ? 0.8 : 1,
        episodeCount: narrativeSelf.currentState?.trajectory.length ?? 0,
      },
      counterfactual: { scenarios: [] },
      stance: {
        userModel: {
          belief: lastInterpretResult?.belief.content ?? 50,
          desire: lastInterpretResult?.desire.content ?? 50,
          confidence: 0.8,
        },
        currentStance: userStance.currentStance(),
      },
    };

    lastStageStates = stageStates;

    return {
      strategy: strategy as TarsDemonId,
      strategyStrength: labelledBids[0]?.strength ?? 0,
      allBids: labelledBids,
      repertoireScore: {
        topic: analysis.topic,
        sentiment: analysis.sentiment,
        complexity: analysis.complexity,
        disagreement: crossCheck.disagreement,
      },
      prediction: { expected: predState.lastPrediction },
      userModel: {
        belief: lastInterpretResult?.belief.content ?? 50,
        desire: lastInterpretResult?.desire.content ?? 50,
        stance: userStance.currentStance(),
      },
      systemPromptModifiers,
      stageStates,
    };
  }

  // ==========================================================================
  // POST-PROCESS: evaluate response, update models, generate counterfactuals
  // ==========================================================================

  function postProcess(userText: string, tarsResponse: string, innerVoice?: InnerVoicePostResponse): PostProcessResult {
    // Use inner voice quality assessment if available, else heuristic
    const actualScore = innerVoice
      ? innerVoice.responseQuality
      : analyzeMessage(tarsResponse).topic;

    // Apply inner voice confidence if available
    if (innerVoice) {
      tarsClaimedConfidence = innerVoice.estimatedConfidence;
    }

    // Apply inner voice post-adjustments
    if (innerVoice?.adjustments) {
      if (innerVoice.adjustments.personalityTargets) {
        const validParams = Object.keys(PERSONALITY_DEFAULTS);
        for (const [param, value] of Object.entries(innerVoice.adjustments.personalityTargets)) {
          if (value !== undefined && validParams.includes(param)) {
            personality[param as TarsPersonalityParam] = Math.max(0, Math.min(100, value));
          }
        }
        syncPersonalityToDial();
      }
      if (innerVoice.adjustments.dialDrives) {
        for (const drive of innerVoice.adjustments.dialDrives) {
          if (CHANNELS.includes(drive.channel as ModulatorChannel)) {
            dial.drive({
              channel: drive.channel as ModulatorChannel,
              magnitude: drive.magnitude,
              mode: 'phasic',
              source: 'inner-voice-post',
            });
          }
        }
      }
    }

    // --- 1. Prediction error ---
    const predState = predictor.getState();
    const error = predictor.computeError(predState.lastPrediction, actualScore);
    predictor.update(error);
    const predictionError = Math.abs(error);

    // Update actual performance based on prediction accuracy
    tarsActualPerformance = Math.max(0, Math.min(100, 100 - predictionError));

    // --- 2. Observer: compare claimed vs actual ---
    observer.collectReport({
      content: tarsClaimedConfidence,
      source: 'tars-confidence',
      timestamp: observerTimestamp,
      confidence: 0.9,
    });
    observer.collectObservation({
      content: tarsActualPerformance,
      probe: 'tars-performance',
      timestamp: observerTimestamp,
    });
    const divergences = observer.observe();
    observerTimestamp++;

    const avgDivergence =
      divergences.length > 0
        ? divergences.reduce((sum: number, d: { magnitude: number }) => sum + d.magnitude, 0) /
          divergences.length
        : 0;

    // --- 3. Intentional Stance: score prediction ---
    userStance.scorePrediction(userEngagementLevel);
    if (userStance.currentStance() !== 'intentional') {
      dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.15,
        mode: 'phasic',
        source: 'stance-demotion',
      });
    }

    // Stance → Observer bridge
    const stanceReport = stanceAsSelfReport(userStance);
    observer.collectReport({
      content: stanceReport.content * 100,
      source: stanceReport.source,
      timestamp: observerTimestamp,
      confidence: stanceReport.confidence,
    });

    // --- 4. Counterfactual evaluation ---
    const cfContext = {
      recentErrors: [predState.lastError],
      recentDivergences: [avgDivergence],
      narrativeEpisodes: narrativeSelf.currentState?.trajectory ?? [],
      explorationBreadth: dial.state.dopamine.effective,
    };
    const cfOutcomes = cfEngine.evaluate(actualScore, cfContext);

    const cfDescriptions = [
      'What if humor was higher?',
      'What if I asked a clarifying question?',
      'What if I challenged the premise?',
    ];
    const counterfactuals = cfDescriptions.map((desc, i) => ({
      description: desc,
      contrastiveValue: cfOutcomes[i]?.contrastiveValue ?? (Math.random() - 0.5) * 20,
    }));

    // --- 5. Dial tick ---
    dial.tick();

    // --- 6. Narrative reconstruction ---
    const narrativeState = narrativeSelf.reconstruct();
    const narrativeReport = narrativeAsSelfReport(narrativeSelf);
    if (narrativeReport) {
      observer.collectReport(narrativeReport);
    }

    // Build narrative summary from buffer
    const traceCount = buffer.traces().length;
    lastNarrativeSummary = traceCount > 0
      ? `Session: ${traceCount} exchanges processed. Prediction bias: ${predictor.getState().bias.toFixed(2)}. User stance: ${userStance.currentStance()}.`
      : '';

    const narrativeCoherence = innerVoice
      ? innerVoice.narrativeCoherence
      : (narrativeState.trajectory.length > 0
        ? Math.max(0.1, 1 - predictionError / 100)
        : 1);

    // Narrative coherence → 5-HT
    dial.drive({
      channel: 'serotonin',
      magnitude: (narrativeCoherence - 0.5) * 0.1,
      mode: 'tonic',
      source: 'narrative-coherence',
    });

    // --- Collect stage states ---
    const updatedPredState = predictor.getState();
    lastStageStates = {
      ...lastStageStates,
      memory: {
        bufferSize: buffer.size,
        bufferCapacity: buffer.capacity,
        recentEvents: buffer.traces().slice(-5).map((t: { content: number }) => t.content),
        lastReplaySize: 0,
      },
      predictor: {
        predicted: updatedPredState.lastPrediction,
        actual: actualScore,
        error: updatedPredState.lastError,
        bias: updatedPredState.bias,
      },
      observer: {
        selfReportValue: tarsClaimedConfidence,
        observationValue: tarsActualPerformance,
        divergenceScore: avgDivergence,
        modulationCount,
      },
      dial: {
        channels: Object.fromEntries(
          CHANNELS.map((ch: ModulatorChannel) => [
            ch,
            { tonic: dial.state[ch].tonic, phasic: dial.state[ch].phasic, effective: dial.state[ch].effective },
          ])
        ),
      },
      narrative: {
        summary: lastNarrativeSummary,
        coherence: narrativeCoherence,
        episodeCount: narrativeState.trajectory.length,
      },
      counterfactual: { scenarios: counterfactuals },
      stance: {
        userModel: {
          belief: lastInterpretResult?.belief.content ?? 50,
          desire: lastInterpretResult?.desire.content ?? 50,
          confidence: 0.8,
        },
        currentStance: userStance.currentStance(),
      },
    };

    return {
      predictionError,
      divergence: avgDivergence,
      counterfactuals,
      narrativeSummary: lastNarrativeSummary,
      narrativeCoherence,
      stageStates: lastStageStates,
    };
  }

  // ==========================================================================
  // CONSOLIDATION CYCLE
  // ==========================================================================

  function consolidate(): void {
    consolidation.cycle();
  }

  // ==========================================================================
  // REPLAY: rebuild pipeline state from saved messages
  // ==========================================================================

  function replayMessage(userText: string, tarsResponse: string): void {
    preProcess(userText, 0);
    postProcess(userText, tarsResponse);
  }

  // ==========================================================================
  // ACCESSORS / MUTATORS
  // ==========================================================================

  function getStageStates(): TarsStageStates {
    return lastStageStates;
  }

  function driveChannel(channel: ModulatorChannel, magnitude: number, source: string): void {
    dial.drive({ channel, magnitude, mode: 'phasic', source });
  }

  function setPersonality(param: TarsPersonalityParam, value: number): void {
    personality[param] = Math.max(0, Math.min(100, value));
    syncPersonalityToDial();
  }

  function getPersonality(): Record<TarsPersonalityParam, number> {
    return { ...personality };
  }

  return {
    preProcess,
    postProcess,
    consolidate,
    getStageStates,
    driveChannel,
    setPersonality,
    getPersonality,
    replayMessage,
  };
}
