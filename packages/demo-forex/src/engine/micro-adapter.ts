import {
  createPredictiveHierarchy,
  createPandemonium,
  createDialController,
  createDefaultDialConfig,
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
import type { Regime, Position, TradeRecord, EngineSnapshot } from './types';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export interface MicroAdapterConfig {
  fastAlpha: number; // EMA alpha for fast layer (closer to input)
  slowAlpha: number; // EMA alpha for slow layer (higher abstraction)
  windowSize: number; // tick window for regime detection
  baseThreshold: number; // base error threshold in price units
  spreadCost: number; // transaction cost per trade in price units
  stopLossPips: number;
  takeProfitPips: number;
  minHoldTicks: number;
}

export const DEFAULT_CONFIG: MicroAdapterConfig = {
  fastAlpha: 0.3,
  slowAlpha: 0.08,
  windowSize: 20,
  baseThreshold: 0.0004,
  spreadCost: 0.0001, // 1 pip
  stopLossPips: 10,
  takeProfitPips: 15,
  minHoldTicks: 5,
};

// ---------------------------------------------------------------------------
// Predictive Layers (EMA-based)
// ---------------------------------------------------------------------------

function createEMALayer(alpha: number): PredictiveLayer<number> {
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
      ema += alpha * error;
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
      // Low variance + low absolute mean return → range-bound
      const meanR = Math.abs(
        returns.reduce((a, b) => a + b, 0) / returns.length
      );
      const strength = Math.exp(-v * 1e7) * Math.exp(-meanR * 1e4);
      return { output: 'range-bound', strength };
    },
  };
}

function createTrendDemon(
  direction: 'up' | 'down'
): Demon<number[], Regime> {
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
      const strength = directionMatch ? ratio * Math.min(Math.abs(meanR) * 1e4, 1) : 0;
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

export interface MicroAdapter {
  step(price: number): EngineSnapshot;
  reset(): void;
}

export function createMicroAdapter(config: MicroAdapterConfig): MicroAdapter {
  // --- State ---
  const priceWindow: number[] = [];
  let tickCount = 0;
  let position: Position | null = null;
  let totalPnlPips = 0;
  let tradeCount = 0;
  let lastTrade: TradeRecord | null = null;
  let errorThreshold = config.baseThreshold;

  // --- Predictive Loop ---
  const fastLayer = createEMALayer(config.fastAlpha);
  const slowLayer = createEMALayer(config.slowAlpha);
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

  // NE → error threshold: high NE → high precision → lower threshold
  dial.registerGain(
    norepinephrineToPrecisionGain(
      (gain: number) => {
        errorThreshold = config.baseThreshold / gain;
      },
      0.5,
      2.0
    )
  );

  // DA → pandemonium temperature: high DA → low temp → sharper competition
  dial.registerGain(
    dopamineToPandemoniumTemperature(
      (t: number) => {
        tempRef.value = t;
      },
      0.2,
      3.0
    )
  );

  function step(price: number): EngineSnapshot {
    const tick = { price, time: tickCount++ };
    priceWindow.push(price);
    if (priceWindow.length > config.windowSize) priceWindow.shift();

    // Warm-up: need enough data for regime detection
    if (priceWindow.length < 5) {
      hierarchy.process(price);
      return warmUpSnapshot(tick);
    }

    // 1. Predictive Loop — process tick, get prediction error
    const trace = hierarchy.processWithTrace(price);
    const signedError = trace.errors[0];
    const absError = Math.abs(signedError);
    const prediction = trace.output;

    // 2. Pandemonium — detect current regime
    const bids = pandemonium.compete(priceWindow);
    const regime = bids[0]?.output ?? 'range-bound';
    const regimeConfidence = bids[0]?.strength ?? 0;

    // 3. Drive Dial — prediction error → NE phasic burst
    const neScaled = Math.min(absError / config.baseThreshold, 1) * 0.4;
    dial.drive({
      channel: 'norepinephrine',
      magnitude: neScaled,
      mode: 'phasic',
      source: 'prediction-error',
    });
    dial.tick();

    // 4. Trading logic
    const pipSize = 0.0001;
    lastTrade = null;

    if (!position && absError > errorThreshold) {
      // Open position in direction of deviation
      const direction: 'long' | 'short' = signedError > 0 ? 'long' : 'short';
      position = { direction, entryPrice: price, entryTime: tickCount, size: 1 };
    } else if (position) {
      const holdTicks = tickCount - position.entryTime;
      const unrealizedPips =
        position.direction === 'long'
          ? (price - position.entryPrice) / pipSize
          : (position.entryPrice - price) / pipSize;

      const shouldClose =
        holdTicks >= config.minHoldTicks &&
        (absError < errorThreshold * 0.3 ||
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

        // DA reward signal — profitable trade → positive burst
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
      errorThreshold,
      position,
      neLevel: dial.state.norepinephrine.effective,
      daLevel: dial.state.dopamine.effective,
      totalPnlPips,
      tradeCount,
      lastTrade,
    };
  }

  function warmUpSnapshot(tick: { price: number; time: number }): EngineSnapshot {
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
      totalPnlPips: 0,
      tradeCount: 0,
      lastTrade: null,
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
  }

  return { step, reset };
}
