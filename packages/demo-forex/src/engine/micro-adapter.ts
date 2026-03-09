import {
  createPredictiveHierarchy,
  createPandemonium,
  createDialController,
  createDefaultDialConfig,
  createObserver,
  absoluteDivergence,
  norepinephrineToPrecisionGain,
  dopamineToPandemoniumTemperature,
  daNEReciprocal,
} from '@neuro-patterns/neuro-patterns';
import type {
  PredictiveLayer,
  Demon,
  InhibitionStrategy,
  Bid,
} from '@neuro-patterns/neuro-patterns';
import type {
  Regime,
  Position,
  TradeRecord,
  EngineSnapshot,
  ObserverMetrics,
  DiagnosticEvent,
  DialLevels,
  SessionData,
} from './types';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export interface MicroAdapterConfig {
  fastAlpha: number;
  slowAlpha: number;
  windowSize: number;
  baseThreshold: number;
  spreadCost: number;
  stopLossPips: number;
  takeProfitPips: number;
  minHoldTicks: number;
  /** How often (in ticks) the Observer evaluates performance */
  observerInterval: number;
  /** Rolling window size for Observer metrics */
  observerWindow: number;
}

export const DEFAULT_CONFIG: MicroAdapterConfig = {
  fastAlpha: 0.3,
  slowAlpha: 0.08,
  windowSize: 20,
  baseThreshold: 0.0002, // 2 pips — NE gain modulates to [0.67, 4.0] pip range
  spreadCost: 0.0001,
  stopLossPips: 10,
  takeProfitPips: 15,
  minHoldTicks: 5,
  observerInterval: 30,
  observerWindow: 100,
};

// ---------------------------------------------------------------------------
// Predictive Layers (EMA with mutable alpha)
// ---------------------------------------------------------------------------

function createEMALayer(alphaRef: { value: number }): PredictiveLayer<number> {
  let ema = 0;
  let initialized = false;

  return {
    predict(_context: number): number {
      if (!initialized) {
        ema = _context;
        initialized = true;
      }
      return ema;
    },
    computeError(prediction: number, actual: number): number {
      return actual - prediction;
    },
    update(error: number): void {
      ema += alphaRef.value * error;
    },
    state(): number {
      return ema;
    },
  };
}

// ---------------------------------------------------------------------------
// Regime Demons
// ---------------------------------------------------------------------------

function computeReturns(prices: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    r.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  }
  return r;
}

function variance(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
}

function createRangeDemon(): Demon<number[], Regime> {
  return {
    evaluate(prices: number[]): Bid<Regime> {
      const returns = computeReturns(prices);
      const v = variance(returns);
      const meanR = Math.abs(
        returns.reduce((a, b) => a + b, 0) / returns.length
      );
      const strength = Math.exp(-v * 1e7) * Math.exp(-meanR * 1e4);
      return { output: 'range-bound', strength };
    },
  };
}

function createTrendDemon(direction: 'up' | 'down'): Demon<number[], Regime> {
  return {
    evaluate(prices: number[]): Bid<Regime> {
      const returns = computeReturns(prices);
      let consistent = 0;
      for (const r of returns) {
        if (direction === 'up' ? r > 0 : r < 0) consistent++;
      }
      const ratio = consistent / returns.length;
      const meanR = returns.reduce((a, b) => a + b, 0) / returns.length;
      const directionMatch = direction === 'up' ? meanR > 0 : meanR < 0;
      const strength = directionMatch
        ? ratio * Math.min(Math.abs(meanR) * 1e4, 1)
        : 0;
      return {
        output: direction === 'up' ? 'trending-up' : 'trending-down',
        strength,
      };
    },
  };
}

function createVolatileDemon(): Demon<number[], Regime> {
  return {
    evaluate(prices: number[]): Bid<Regime> {
      const returns = computeReturns(prices);
      const v = variance(returns);
      const strength = Math.min(v * 1e7, 1);
      return { output: 'volatile', strength };
    },
  };
}

// ---------------------------------------------------------------------------
// Mutable softmax strategy (temperature modulated by Dial)
// ---------------------------------------------------------------------------

function createMutableSoftmaxWinner<O>(
  tempRef: { value: number }
): InhibitionStrategy<O> {
  return {
    select(bids: Bid<O>[]): Bid<O>[] {
      if (bids.length === 0) return [];
      const temp = tempRef.value;
      const scaled = bids.map((b) => b.strength / temp);
      const maxS = Math.max(...scaled);
      const exps = scaled.map((s) => Math.exp(s - maxS));
      const sum = exps.reduce((a, b) => a + b, 0);
      const normed = bids.map((bid, i) => ({
        output: bid.output,
        strength: exps[i] / sum,
      }));
      return [normed.reduce((a, b) => (a.strength > b.strength ? a : b))];
    },
  };
}

// ---------------------------------------------------------------------------
// Micro Adapter Engine
// ---------------------------------------------------------------------------

export type EventListener = (event: DiagnosticEvent) => void;

export interface MicroAdapter {
  step(price: number): EngineSnapshot;
  reset(): void;
  onEvent(listener: EventListener): () => void;
  exportSession(): SessionData;
  importSession(data: SessionData): void;
}

export function createMicroAdapter(config: MicroAdapterConfig): MicroAdapter {
  // --- Event listeners ---
  const listeners: EventListener[] = [];
  function emit(event: DiagnosticEvent): void {
    for (const fn of listeners) fn(event);
  }
  function dialLevels(): DialLevels {
    return {
      ne: dial.state.norepinephrine.effective,
      da: dial.state.dopamine.effective,
      ach: dial.state.acetylcholine.effective,
      serotonin: dial.state.serotonin.effective,
    };
  }

  // --- Mutable refs (tuned by Dial gain functions) ---
  const fastAlphaRef = { value: config.fastAlpha };
  const slowAlphaRef = { value: config.slowAlpha };
  const closeMultiplierRef = { value: 0.3 };

  // --- State ---
  const priceWindow: number[] = [];
  let tickCount = 0;
  let prevRegime: Regime = 'range-bound';
  let prevRegimeConfidence = 0;
  let position: Position | null = null;
  let totalPnlPips = 0;
  let tradeCount = 0;
  let lastTrade: TradeRecord | null = null;
  let errorThreshold = config.baseThreshold;

  // --- Observer rolling metrics ---
  const tradeResults: boolean[] = []; // true = win
  const recentErrors: number[] = [];
  const recentConfidences: number[] = [];
  let observerTickCounter = 0;
  let latestObserverMetrics: ObserverMetrics | null = null;

  // --- Predictive Loop (mutable alpha) ---
  const fastLayer = createEMALayer(fastAlphaRef);
  const slowLayer = createEMALayer(slowAlphaRef);
  const hierarchy = createPredictiveHierarchy([fastLayer, slowLayer]);

  // --- Pandemonium ---
  const tempRef = { value: 1.0 };
  const pandemonium = createPandemonium(
    [
      createRangeDemon(),
      createTrendDemon('up'),
      createTrendDemon('down'),
      createVolatileDemon(),
    ],
    createMutableSoftmaxWinner<Regime>(tempRef)
  );

  // --- Neuromodulatory Dial ---
  const dialConfig = createDefaultDialConfig();
  dialConfig.interactions = [daNEReciprocal()];
  const dial = createDialController(dialConfig);

  // NE → error threshold (phasic: per-tick reactivity)
  // Gain range [0.5, 3.0] → threshold range [base*2, base/3]
  // At NE=0.5 (default): gain≈1.75, threshold≈1.1 pips — trend moves trigger
  dial.registerGain(
    norepinephrineToPrecisionGain(
      (gain: number) => {
        errorThreshold = config.baseThreshold / gain;
      },
      0.5,
      3.0
    )
  );

  // DA → pandemonium temperature (phasic: trade outcome)
  dial.registerGain(
    dopamineToPandemoniumTemperature(
      (t: number) => {
        tempRef.value = t;
      },
      0.2,
      3.0
    )
  );

  // ACh → EMA learning rate (tonic: Observer-driven plasticity)
  dial.registerGain({
    channel: 'acetylcholine',
    targetParam: 'ema.alpha',
    apply(effective: number): void {
      // High ACh → higher alpha → faster adaptation
      fastAlphaRef.value = 0.1 + effective * 0.4; // [0.1, 0.5]
      slowAlphaRef.value = 0.03 + effective * 0.15; // [0.03, 0.18]
    },
  });

  // 5-HT → close threshold multiplier (tonic: Observer-driven patience)
  dial.registerGain({
    channel: 'serotonin',
    targetParam: 'trading.patience',
    apply(effective: number): void {
      // High 5-HT → higher multiplier → needs more settling to close → patient
      closeMultiplierRef.value = 0.15 + effective * 0.35; // [0.15, 0.50]
    },
  });

  // --- Observer evaluation ---
  const DEMON_COUNT = 4;
  const CHANCE_BASELINE = 1 / DEMON_COUNT; // 0.25

  function runObserverCycle(regimeConfidence: number): void {
    // Average confidence over window, normalized to [0,1] above chance baseline
    // Raw softmax with 4 demons yields ~25-40% even for clear winners.
    // Rescale so baseline (1/N) → 0 and 1.0 → 1.0
    const rawAvg =
      recentConfidences.reduce((a, b) => a + b, 0) /
      recentConfidences.length;
    const avgConfidence = Math.min(
      Math.max((rawAvg - CHANCE_BASELINE) / (1 - CHANCE_BASELINE), 0),
      1
    );

    // Actual win rate (null when no trades — skip divergence comparison)
    const winRate =
      tradeResults.length > 0
        ? tradeResults.filter((w) => w).length / tradeResults.length
        : null;

    // Error trend: compare first half vs second half of recent errors
    let errorTrend = 1.0;
    if (recentErrors.length >= 20) {
      const mid = Math.floor(recentErrors.length / 2);
      const firstAvg =
        recentErrors.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
      const secondAvg =
        recentErrors.slice(mid).reduce((a, b) => a + b, 0) /
        (recentErrors.length - mid);
      errorTrend = firstAvg > 0 ? secondAvg / firstAvg : 1.0;
    }

    // Trade frequency: trades per tick
    const tradeFrequency =
      recentErrors.length > 0
        ? tradeResults.length / recentErrors.length
        : 0;

    // --- Divergence detection via Observer pattern ---
    // Require ≥5 trades before comparing confidence vs win rate —
    // with fewer trades the win rate is pure noise (0% or 100%)
    let divergence = 0;
    const enoughTrades = tradeResults.length >= 5;

    if (winRate !== null && enoughTrades) {
      const cycleObserver = createObserver<number>({
        strategy: absoluteDivergence(Infinity),
      });

      cycleObserver.collectReport({
        content: avgConfidence,
        source: 'regime-detector',
        timestamp: tickCount,
        confidence: avgConfidence,
      });

      cycleObserver.collectObservation({
        content: winRate,
        probe: 'trade-outcomes',
        timestamp: tickCount,
      });

      const divergences = cycleObserver.detectDivergences();
      divergence = divergences.length > 0 ? divergences[0].magnitude : 0;
    }

    // --- Tonic drives based on Observer findings ---
    const signals: string[] = [];

    // Overconfident: high claimed performance, low actual win rate
    if (enoughTrades && winRate !== null && avgConfidence > winRate && divergence > 0.15) {
      signals.push('overconfident → 5-HT↑ DA↓');
      dial.drive({
        channel: 'serotonin',
        magnitude: divergence * 0.15,
        mode: 'tonic',
        source: 'observer-overconfidence',
      });
      dial.drive({
        channel: 'dopamine',
        magnitude: -divergence * 0.1,
        mode: 'tonic',
        source: 'observer-overconfidence',
      });
    }

    // Underconfident: low claimed but actually winning
    if (enoughTrades && winRate !== null && avgConfidence < winRate && divergence > 0.15) {
      signals.push('underconfident → DA↑');
      dial.drive({
        channel: 'dopamine',
        magnitude: divergence * 0.1,
        mode: 'tonic',
        source: 'observer-underconfidence',
      });
    }

    // Error trend growing → increase learning plasticity
    if (errorTrend > 1.2) {
      signals.push('errors growing → ACh↑');
      dial.drive({
        channel: 'acetylcholine',
        magnitude: 0.04,
        mode: 'tonic',
        source: 'observer-error-trend',
      });
    }

    // Error trend shrinking → reduce plasticity (stabilize)
    if (errorTrend < 0.8) {
      signals.push('errors shrinking → ACh↓');
      dial.drive({
        channel: 'acetylcholine',
        magnitude: -0.02,
        mode: 'tonic',
        source: 'observer-error-stable',
      });
    }

    // Trade frequency regulation
    if (tradeFrequency > 0.15) {
      signals.push('overtrading → NE↓');
      dial.drive({
        channel: 'norepinephrine',
        magnitude: -0.03,
        mode: 'tonic',
        source: 'observer-freq-high',
      });
    } else if (tradeFrequency < 0.02) {
      signals.push('undertrading → NE↑');
      dial.drive({
        channel: 'norepinephrine',
        magnitude: tradeResults.length === 0 ? 0.08 : 0.03,
        mode: 'tonic',
        source: 'observer-freq-low',
      });
    }

    const reportedWinRate = winRate ?? 0;

    emit({
      kind: 'observer-eval',
      tick: tickCount,
      claimed: avgConfidence,
      actual: reportedWinRate,
      divergence,
      errorTrend,
      tradeFreq: tradeFrequency,
      signals,
    });

    latestObserverMetrics = {
      claimedPerformance: avgConfidence,
      actualWinRate: reportedWinRate,
      divergence,
      tradeFrequency,
      errorTrend,
      lastEvalTick: tickCount,
    };
  }

  // --- Main step ---
  function step(price: number): EngineSnapshot {
    const tick = { price, time: tickCount++ };
    priceWindow.push(price);
    if (priceWindow.length > config.windowSize) priceWindow.shift();

    // Warm-up
    if (priceWindow.length < 5) {
      hierarchy.process(price);
      return warmUpSnapshot(tick);
    }

    // 1. Predictive Loop
    const trace = hierarchy.processWithTrace(price);
    const signedError = trace.errors[0];
    const absError = Math.abs(signedError);
    const prediction = trace.output;

    // 2. Pandemonium
    const bids = pandemonium.compete(priceWindow);
    const regime = bids[0]?.output ?? 'range-bound';
    const regimeConfidence = bids[0]?.strength ?? 0;

    // Emit regime change
    if (regime !== prevRegime) {
      emit({
        kind: 'regime-change',
        tick: tick.time,
        from: prevRegime,
        to: regime,
        confidence: regimeConfidence,
        prevConfidence: prevRegimeConfidence,
      });
      prevRegime = regime;
    }
    prevRegimeConfidence = regimeConfidence;

    // Track rolling metrics for Observer
    recentErrors.push(absError);
    if (recentErrors.length > config.observerWindow) recentErrors.shift();
    recentConfidences.push(regimeConfidence);
    if (recentConfidences.length > config.observerWindow)
      recentConfidences.shift();

    // 3. Drive Dial — phasic NE from prediction error
    const neScaled = Math.min(absError / config.baseThreshold, 1) * 0.4;
    dial.drive({
      channel: 'norepinephrine',
      magnitude: neScaled,
      mode: 'phasic',
      source: 'prediction-error',
    });

    // 4. Observer evaluation (every N ticks, with enough trade data)
    observerTickCounter++;
    if (
      observerTickCounter >= config.observerInterval &&
      recentErrors.length >= 10
    ) {
      observerTickCounter = 0;
      runObserverCycle(regimeConfidence);
    }

    dial.tick();

    // 5. Trading logic
    const pipSize = 0.0001;
    lastTrade = null;

    // Regime-adjusted threshold: range-bound needs a breakout-sized error,
    // trending is most sensitive, volatile slightly guarded against whipsaws
    const regimeMultiplier: Record<string, number> = {
      'range-bound': 2.5,
      'trending-up': 1.0,
      'trending-down': 1.0,
      volatile: 1.5,
    };
    const effectiveThreshold =
      errorThreshold * (regimeMultiplier[regime] ?? 1.0);

    if (!position && absError > effectiveThreshold) {
      // Regime-aware direction:
      // Range-bound/volatile → mean-reversion (fade the deviation)
      // Trending → momentum (follow the deviation)
      const isTrending = regime === 'trending-up' || regime === 'trending-down';
      const direction: 'long' | 'short' = isTrending
        ? (signedError > 0 ? 'long' : 'short')
        : (signedError > 0 ? 'short' : 'long');
      position = {
        direction,
        entryPrice: price,
        entryTime: tickCount,
        size: 1,
      };
      emit({
        kind: 'trade-open',
        tick: tick.time,
        direction,
        price,
        error: absError,
        threshold: effectiveThreshold,
        regime,
        dial: dialLevels(),
      });
    } else if (position) {
      const holdTicks = tickCount - position.entryTime;
      const unrealizedPips =
        position.direction === 'long'
          ? (price - position.entryPrice) / pipSize
          : (position.entryPrice - price) / pipSize;

      const shouldClose =
        holdTicks >= config.minHoldTicks &&
        (absError < effectiveThreshold * closeMultiplierRef.value ||
          unrealizedPips <= -config.stopLossPips ||
          unrealizedPips >= config.takeProfitPips);

      if (shouldClose) {
        const netPips = unrealizedPips - config.spreadCost / pipSize;
        totalPnlPips += netPips;
        tradeCount++;
        lastTrade = {
          direction: position.direction,
          entryPrice: position.entryPrice,
          exitPrice: price,
          pnlPips: netPips,
          reason:
            unrealizedPips <= -config.stopLossPips
              ? 'stop-loss'
              : unrealizedPips >= config.takeProfitPips
                ? 'take-profit'
                : 'error-settled',
        };

        emit({
          kind: 'trade-close',
          tick: tick.time,
          direction: position.direction,
          entryPrice: position.entryPrice,
          exitPrice: price,
          pnlPips: netPips,
          reason: lastTrade.reason,
          holdTicks: holdTicks,
          regime,
          dial: dialLevels(),
        });

        // Track for Observer
        tradeResults.push(netPips > 0);
        if (tradeResults.length > config.observerWindow)
          tradeResults.shift();

        // DA phasic from trade outcome
        dial.drive({
          channel: 'dopamine',
          magnitude: netPips > 0 ? 0.3 : -0.2,
          mode: 'phasic',
          source: 'trade-outcome',
        });

        position = null;
      }
    }

    return {
      tick,
      regime,
      regimeConfidence,
      prediction,
      error: absError,
      signedError,
      errorThreshold: effectiveThreshold,
      position,
      neLevel: dial.state.norepinephrine.effective,
      daLevel: dial.state.dopamine.effective,
      achLevel: dial.state.acetylcholine.effective,
      serotoninLevel: dial.state.serotonin.effective,
      totalPnlPips,
      tradeCount,
      lastTrade,
      observerMetrics: latestObserverMetrics,
    };
  }

  function warmUpSnapshot(tick: {
    price: number;
    time: number;
  }): EngineSnapshot {
    return {
      tick,
      regime: 'range-bound',
      regimeConfidence: 0,
      prediction: tick.price,
      error: 0,
      signedError: 0,
      errorThreshold: config.baseThreshold,
      position: null,
      neLevel: dial.state.norepinephrine.effective,
      daLevel: dial.state.dopamine.effective,
      achLevel: dial.state.acetylcholine.effective,
      serotoninLevel: dial.state.serotonin.effective,
      totalPnlPips: 0,
      tradeCount: 0,
      lastTrade: null,
      observerMetrics: null,
    };
  }

  function reset() {
    priceWindow.length = 0;
    tickCount = 0;
    position = null;
    totalPnlPips = 0;
    tradeCount = 0;
    lastTrade = null;
    errorThreshold = config.baseThreshold;
    tradeResults.length = 0;
    recentErrors.length = 0;
    recentConfidences.length = 0;
    observerTickCounter = 0;
    latestObserverMetrics = null;
    fastAlphaRef.value = config.fastAlpha;
    slowAlphaRef.value = config.slowAlpha;
    closeMultiplierRef.value = 0.3;
    prevRegime = 'range-bound';
    prevRegimeConfidence = 0;
  }

  function onEvent(listener: EventListener): () => void {
    listeners.push(listener);
    return () => {
      const idx = listeners.indexOf(listener);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  function exportSession(): SessionData {
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      dialTonics: {
        ne: dial.state.norepinephrine.tonic,
        da: dial.state.dopamine.tonic,
        ach: dial.state.acetylcholine.tonic,
        serotonin: dial.state.serotonin.tonic,
      },
      tunedParams: {
        fastAlpha: fastAlphaRef.value,
        slowAlpha: slowAlphaRef.value,
        closeMultiplier: closeMultiplierRef.value,
        pandemoniumTemp: tempRef.value,
        errorThreshold,
      },
      tradeResults: [...tradeResults],
      totalPnlPips,
      tradeCount,
      events: [], // populated by the hook layer
    };
  }

  function importSession(data: SessionData): void {
    // Restore dial tonic levels
    dial.state.norepinephrine.tonic = data.dialTonics.ne;
    dial.state.dopamine.tonic = data.dialTonics.da;
    dial.state.acetylcholine.tonic = data.dialTonics.ach;
    dial.state.serotonin.tonic = data.dialTonics.serotonin;

    // Restore tuned parameters
    fastAlphaRef.value = data.tunedParams.fastAlpha;
    slowAlphaRef.value = data.tunedParams.slowAlpha;
    closeMultiplierRef.value = data.tunedParams.closeMultiplier;
    tempRef.value = data.tunedParams.pandemoniumTemp;
    errorThreshold = data.tunedParams.errorThreshold;

    // Restore trade outcome history for observer
    tradeResults.length = 0;
    tradeResults.push(...data.tradeResults);

    // Restore cumulative stats
    totalPnlPips = data.totalPnlPips;
    tradeCount = data.tradeCount;

    // Fire a single tick to propagate gain functions
    dial.tick();
  }

  return { step, reset, onEvent, exportSession, importSession };
}
