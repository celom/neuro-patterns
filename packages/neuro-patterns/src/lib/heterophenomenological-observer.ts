import type { NeuralPattern } from './neural-pattern.js';

/** A system's claim about its own internal state. Treated as data, not truth. */
export interface SelfReport<T> {
  content: T;
  source: string;
  timestamp: number;
  confidence: number;
}

/** An externally measurable fact about the system's behavior. */
export interface Observation<T> {
  content: T;
  probe: string;
  timestamp: number;
}

/** A detected discrepancy between a self-report and an observation. */
export interface Divergence<T> {
  report: SelfReport<T>;
  observation: Observation<T>;
  magnitude: number;
  detectedAt: number;
}

/** Compares a self-report against an observation. Returns magnitude or null if not comparable. */
export interface DivergenceStrategy<T> {
  compare(report: SelfReport<T>, observation: Observation<T>): number | null;
}

/**
 * Generates expected observations from self-reports — models
 * "what WOULD we observe if this report is accurate?"
 *
 * This counterfactual structure provides a second divergence channel
 * that detects not just report-observation gaps but report-implication gaps.
 */
export interface CounterfactualProbe<T> {
  expectedObservation(report: SelfReport<T>): Observation<T>;
}

/** A feedback signal emitted when divergences exceed a threshold. */
export interface ModulationSignal<T> {
  divergence: Divergence<T>;
  target: string;
  adjustment: number;
}

/** Downstream handler for modulation signals. */
export interface ModulationCallback<T> {
  onModulation(signal: ModulationSignal<T>): void;
}

export interface ObserverConfig<T> {
  strategy: DivergenceStrategy<T>;
  counterfactualProbe?: CounterfactualProbe<T>;
  modulationThreshold?: number;
}

export interface Observer<T> {
  collectReport(report: SelfReport<T>): void;
  collectObservation(observation: Observation<T>): void;
  detectDivergences(): Divergence<T>[];
  registerModulationTarget(name: string, callback: ModulationCallback<T>): void;
  observe(): Divergence<T>[];
  reports(): readonly SelfReport<T>[];
  observations(): readonly Observation<T>[];
}

export function createObserver<T>(config: ObserverConfig<T>): Observer<T> {
  const reportLog: SelfReport<T>[] = [];
  const observationLog: Observation<T>[] = [];
  const modulationTargets = new Map<string, ModulationCallback<T>>();
  const threshold = config.modulationThreshold ?? 0;
  let clock = 0;

  function detectDivergencesImpl(): Divergence<T>[] {
    const divergences: Divergence<T>[] = [];
    for (const report of reportLog) {
      for (const observation of observationLog) {
        const magnitude = config.strategy.compare(report, observation);
        if (magnitude !== null && magnitude > 0) {
          divergences.push({
            report,
            observation,
            magnitude,
            detectedAt: clock++,
          });
        }
      }
    }

    if (config.counterfactualProbe) {
      for (const report of reportLog) {
        const expected =
          config.counterfactualProbe.expectedObservation(report);
        const syntheticReport: SelfReport<T> = {
          content: expected.content,
          source: `counterfactual:${report.source}`,
          timestamp: report.timestamp,
          confidence: report.confidence,
        };
        for (const observation of observationLog) {
          const magnitude = config.strategy.compare(
            syntheticReport,
            observation
          );
          if (magnitude !== null && magnitude > 0) {
            divergences.push({
              report: syntheticReport,
              observation,
              magnitude,
              detectedAt: clock++,
            });
          }
        }
      }
    }

    return divergences;
  }

  return {
    collectReport(report: SelfReport<T>): void {
      reportLog.push(report);
    },
    collectObservation(observation: Observation<T>): void {
      observationLog.push(observation);
    },
    detectDivergences(): Divergence<T>[] {
      return detectDivergencesImpl();
    },
    registerModulationTarget(
      name: string,
      callback: ModulationCallback<T>
    ): void {
      modulationTargets.set(name, callback);
    },
    observe(): Divergence<T>[] {
      const divergences = detectDivergencesImpl();
      for (const divergence of divergences) {
        if (divergence.magnitude > threshold) {
          for (const [name, callback] of modulationTargets) {
            callback.onModulation({
              divergence,
              target: name,
              adjustment: Math.min(1, Math.max(-1, divergence.magnitude)),
            });
          }
        }
      }
      return divergences;
    },
    reports(): readonly SelfReport<T>[] {
      return [...reportLog];
    },
    observations(): readonly Observation<T>[] {
      return [...observationLog];
    },
  };
}

/**
 * Numeric divergence: absolute difference, weighted by self-reported
 * confidence. Overconfident wrong reports produce large signals.
 */
export function confidenceWeightedDivergence(
  timeWindow: number
): DivergenceStrategy<number> {
  return {
    compare(
      report: SelfReport<number>,
      observation: Observation<number>
    ): number | null {
      if (Math.abs(report.timestamp - observation.timestamp) > timeWindow) {
        return null;
      }
      return Math.abs(report.content - observation.content) * report.confidence;
    },
  };
}

/**
 * Numeric divergence with noise filtering: only returns magnitude when
 * the absolute difference exceeds a minimum threshold.
 */
export function thresholdDivergence(
  timeWindow: number,
  minDivergence: number
): DivergenceStrategy<number> {
  return {
    compare(
      report: SelfReport<number>,
      observation: Observation<number>
    ): number | null {
      if (Math.abs(report.timestamp - observation.timestamp) > timeWindow) {
        return null;
      }
      const raw = Math.abs(report.content - observation.content);
      return raw >= minDivergence ? raw : 0;
    },
  };
}

/** Numeric divergence: absolute difference within a time window. */
export function absoluteDivergence(
  timeWindow: number
): DivergenceStrategy<number> {
  return {
    compare(
      report: SelfReport<number>,
      observation: Observation<number>
    ): number | null {
      if (Math.abs(report.timestamp - observation.timestamp) > timeWindow) {
        return null;
      }
      return Math.abs(report.content - observation.content);
    },
  };
}

type HeterophenomenologicalObserverParticipants =
  | 'selfReport'
  | 'observation'
  | 'divergence'
  | 'divergenceStrategy'
  | 'counterfactualProbe'
  | 'modulationSignal'
  | 'observer';

/** Pattern descriptor for the Heterophenomenological Observer architecture. */
export const HETEROPHENOMENOLOGICAL_OBSERVER: NeuralPattern<HeterophenomenologicalObserverParticipants> =
  {
    name: 'Heterophenomenological Observer',
    intent:
      'Detect discrepancies between a system\'s self-reports and externally observable behavior by collecting both streams as data, comparing them through pluggable divergence strategies, and emitting modulation feedback \u2014 without requiring the observer to "understand" the system it monitors.',
    motivation:
      'Complex adaptive systems inevitably develop gaps between their internal self-model and their actual behavior. A predictive hierarchy may report low error while its predictions degrade. A pandemonium may report high confidence while its winning bids are random. Without a principled method for detecting these gaps, the system is blind to its own pathologies. The heterophenomenological method \u2014 collecting first-person reports and third-person observations as parallel data streams, then comparing them skeptically \u2014 provides meta-level monitoring that is itself free of the illusions it detects, because it operates by mechanical comparison rather than interpretive understanding.',
    participants: {
      selfReport: {
        name: 'SelfReport',
        role: 'A system\'s claim about its own internal state. Treated as data, not as incorrigible testimony. The epistemic wedge between SelfReport and Observation is the engine of the entire pattern. Maps to interoceptive signals reaching anterior insula (Craig 2009).',
      },
      observation: {
        name: 'Observation',
        role: 'An externally measurable fact about the system\'s behavior, gathered independently of the system\'s self-reports. Maps to exteroceptive and performance monitoring signals reaching dorsal ACC and anterior PFC metacognitive circuits (Fleming & Dolan 2012).',
      },
      divergence: {
        name: 'Divergence',
        role: 'A structured record of discrepancy between a self-report and an observation. Carries magnitude but not interpretation \u2014 what to do about a divergence is the responsibility of downstream consumers.',
      },
      divergenceStrategy: {
        name: 'DivergenceStrategy',
        role: 'Determines how to compare self-reports against observations, analogous to InhibitionStrategy in Pandemonium and ReplayStrategy in Memory Consolidation. Different strategies produce different sensitivity profiles without structural change.',
      },
      counterfactualProbe: {
        name: 'CounterfactualProbe',
        role: 'Generates expected observations from self-reports \u2014 models "what WOULD we observe if this report is accurate?" This counterfactual structure provides a second divergence channel that detects report-implication gaps invisible to direct comparison. Maps to prefrontal counterfactual simulation (Koechlin 2016).',
      },
      modulationSignal: {
        name: 'ModulationSignal',
        role: 'A feedback signal emitted when divergences exceed a threshold, carrying a suggested adjustment for a target subsystem. Bridges toward the Neuromodulatory Dial pattern. The signal is mechanical output, not a decision. Maps to anterior insula projections to locus coeruleus and VTA (Aston-Jones & Cohen 2005).',
      },
      observer: {
        name: 'Observer',
        role: 'Orchestrates the skeptical telemetry cycle: collects reports and observations, applies divergence strategies, emits modulation signals. Strictly a data collection and divergence detection mechanism \u2014 competence without comprehension at the meta-level. Maps to the salience network (anterior insula + dorsal ACC; Menon & Uddin 2010).',
      },
    },
    collaborations: [
      {
        between: ['observer', 'selfReport'],
        description:
          'The Observer collects self-reports from monitored subsystems, storing them in an append-only log without evaluating their truth.',
      },
      {
        between: ['observer', 'observation'],
        description:
          'The Observer collects external observations from measurement probes, storing them in a parallel log.',
      },
      {
        between: ['observer', 'divergenceStrategy'],
        description:
          'The Observer delegates pairwise comparison of reports and observations to the divergence strategy, which determines both comparability and magnitude.',
      },
      {
        between: ['observer', 'counterfactualProbe'],
        description:
          'When provided, the Observer uses the counterfactual probe to generate expected observations from self-reports, creating a second comparison channel.',
      },
      {
        between: ['observer', 'modulationSignal'],
        description:
          'The Observer emits modulation signals to registered targets when divergences exceed the configured threshold.',
      },
    ],
    consequences: {
      benefits: [
        'Provides meta-level monitoring without introducing a homunculus \u2014 the Observer is mechanically simple and domain-agnostic.',
        'Divergence strategies are swappable \u2014 different strategies produce different sensitivity profiles with no structural change.',
        'Counterfactual probes enable deeper analysis: not just "report differs from observation" but "if the report were true, what would we expect?"',
        'Modulation feedback creates a closed loop: observation drives parameter adjustment without centralized control.',
        'Composable with all existing patterns \u2014 any subsystem that can emit self-reports can be monitored.',
      ],
      liabilities: [
        'Self-reports require instrumentation: subsystems must be modified to emit reports, which can perturb the behavior being observed (observer effect).',
        'Pairwise comparison is O(reports \u00d7 observations) per cycle \u2014 may require windowing or sampling for high-throughput systems.',
        'The Observer cannot detect pathologies that manifest identically in both self-reports and observations \u2014 it is blind to consistent delusions.',
        'Modulation feedback can create oscillatory instability if adjustment magnitude is not properly damped.',
        'The Observer models divergence detection, not phenomenal consciousness. It implements Dennett\'s heterophenomenological methodology, not the explanandum.',
        'COMPOSITIONAL CONSCIOUSNESS NOTE: the Observer is designed to operate in productive tension with the Narrative Self — the Narrative Self constructs coherent stories, the Observer audits them for consistency with behavior. Neither alone is sufficient. Together they implement the kind of self-monitoring that prevents narrative from completely detaching from reality, though the audit is imperfect. When further composed with Global Workspace, Counterfactual Engine, and Intentional Stance, the resulting system exhibits most functional properties that consciousness theories attempt to explain.',
      ],
    },
    knownUses: [
      {
        model:
          'Anterior Insula + Dorsal ACC Salience Network (Craig 2009, Menon & Uddin 2010)',
        description:
          'The anterior insula integrates interoceptive predictions (self-report of body state) with exteroceptive signals (observed body state), while the dorsal ACC detects conflicts and drives adjustments. Lesions impair insight into cognitive deficits (anosognosia).',
      },
      {
        model:
          'LIME/SHAP Interpretability (Ribeiro et al. 2016, Lundberg & Lee 2017)',
        description:
          'Post-hoc explanation methods comparing a model\'s self-attributed feature importances (self-report) against externally computed perturbation-based attributions (observation). Divergences indicate unreliable self-explanation.',
      },
      {
        model: 'Hallucination Detection in LLMs',
        description:
          'Systems comparing an LLM\'s generated claims (self-report) against retrieved factual evidence (observation). The divergence between what the model says and what can be verified is the hallucination signal.',
      },
      {
        model: 'Chaos Engineering (Netflix Chaos Monkey)',
        description:
          'Injects failures (generates observations) and compares system behavior against expected resilience claims (self-reports from health checks). Divergences reveal fragility invisible to self-monitoring.',
      },
      {
        model:
          'Adaptive Gain Theory of Locus Coeruleus (Aston-Jones & Cohen 2005)',
        description:
          'The LC-NE system adjusts cortical gain based on performance monitoring signals from the ACC/insula. Low divergence yields focused processing (exploitation); high divergence broadens gain (exploration). This is the modulation feedback loop in its biological form.',
      },
    ],
    relatedPatterns: [
      'Pandemonium Engine',
      'Global Workspace Broadcast',
      'Predictive Loop',
      'Memory Consolidation Loop',
      'Neuromodulatory Dial',
      'Adaptive Repertoire',
      'Narrative Self Aggregator',
    ],
  };
