import { useState, useEffect, useRef, useCallback } from 'react';
import {
  createPredictiveHierarchy,
  createPandemonium,
  winnerTakeAll,
  createWorkspace,
  createExperienceBuffer,
  createConsolidationLoop,
  createDialController,
  createDefaultDialConfig,
  sequentialReplay,
  createObserver,
  absoluteDivergence,
} from '@neuro-patterns/neuro-patterns';
import type {
  PredictiveLayer,
  AfferentTransducer,
  AppraisalSignals,
  Observer,
  DialController,
} from '@neuro-patterns/neuro-patterns';
import {
  createTopology,
  createCognitiveLoop,
  type CognitiveLoop,
  type TickTrace,
} from '@neuro-patterns/cognitive-loop';

// ---------------------------------------------------------------------------
// EMA predictive layer — learns price trends
// ---------------------------------------------------------------------------

function emaLayer(alpha: number): PredictiveLayer<number> {
  let ema = 0;
  let initialized = false;
  return {
    predict(input: number): number {
      if (!initialized) { ema = input; initialized = true; }
      return ema;
    },
    computeError(prediction: number, actual: number): number {
      return actual - prediction;
    },
    update(error: number): void {
      ema += alpha * error;
    },
    state: () => ema,
  };
}

// ---------------------------------------------------------------------------
// Market transducer — appraises price moves
// ---------------------------------------------------------------------------

interface MarketTransducer extends AfferentTransducer<number> {
  history: number[];
  /** Recent return volatility (stddev of pct returns). 0 until warmup. */
  readonly volatility: number;
  /** [-1, 1] Direction of last move normalized by volatility. */
  readonly valence: number;
}

function marketTransducer(): MarketTransducer {
  const history: number[] = [];
  let currentVolatility = 0;
  let currentValence = 0;

  return {
    history,

    get volatility() { return currentVolatility; },
    /** [-1, 1] Direction of last move normalized by volatility. */
    get valence() { return currentValence; },

    transduce(price: number): AppraisalSignals {
      history.push(price);
      if (history.length > 50) history.shift();

      let arousal = 0;
      let valence = 0;
      if (history.length >= 2) {
        const returns = [];
        for (let i = 1; i < history.length; i++) {
          returns.push((history[i] - history[i - 1]) / history[i - 1]);
        }
        const lastReturn = returns[returns.length - 1];
        const meanReturn = returns.reduce((s, r) => s + r, 0) / returns.length;
        const variance = returns.reduce((s, r) => s + (r - meanReturn) ** 2, 0) / returns.length;
        const stddev = Math.sqrt(variance);
        currentVolatility = stddev;
        currentValence = Math.sign(lastReturn) * Math.min(Math.abs(lastReturn) / (stddev + 1e-10), 1);

        arousal = stddev > 0 ? Math.min(Math.abs(lastReturn) / (stddev * 2), 1) : 0.5;
        valence = currentValence;
      }

      const salience = Math.max(arousal, 0.1);

      return {
        drives: [
          { channel: 'norepinephrine', magnitude: arousal * 0.5, mode: 'phasic', source: 'market-surprise' },
          { channel: 'dopamine', magnitude: Math.max(valence, 0) * 0.3, mode: 'phasic', source: 'market-gain' },
        ],
        salience,
        demonModifiers: {},
        appraisalErrors: [],
      };
    },
    get lastDrafts() { return []; },
  };
}

// ---------------------------------------------------------------------------
// Market demons — competing interpretations
// ---------------------------------------------------------------------------

function createMarketDemons() {
  return [
    // Noise demon — price is random walk, no signal
    {
      evaluate: (price: number) => ({
        output: price,
        strength: 0.3, // baseline — always somewhat plausible
      }),
    },
    // Breakout demon — large move = momentum
    {
      evaluate: (price: number) => {
        // Strength increases with distance from round number
        const distFromRound = Math.abs(price - Math.round(price * 100) / 100);
        return {
          output: price * 1.001, // expects continuation
          strength: Math.min(distFromRound * 1000, 0.9),
        };
      },
    },
    // Mean-reversion demon — expects return to average
    {
      evaluate: (price: number) => ({
        output: price * 0.999, // expects pullback
        strength: 0.4,
      }),
    },
  ];
}

// ---------------------------------------------------------------------------
// Trading feedback monitor — wires trade outcomes back into the cognitive loop
// ---------------------------------------------------------------------------
//
// The observer detects divergences between the system's claims (predictions,
// broadcast winners) and what actually happened (trade outcomes). Each
// divergence type drives the dial differently:
//
//   Flip-flopping (rapid direction changes)   → 5-HT↑ NE↓ (patience, less reactivity)
//   Overconfidence (high salience, losing)     → DA↓ NE↓  (fewer entries, less sensitivity)
//   Underconfidence (missed moves)             → NE↑       (more sensitivity)
//   Stale prediction (large persistent errors) → ACh↑      (faster learning)
//   Winning streak                             → DA↑       (reinforce current regime)

interface FeedbackMonitorState {
  recentDirections: TradeDirection[];
  recentPnls: number[];
  consecutiveLosses: number;
  consecutiveWins: number;
  /** Tracks adverse valence ticks while a position is open. */
  positionDirection: TradeDirection | null;
  positionEntryTick: number;
  adverseValenceRun: number;
  adverseSalienceAccum: number;
  ticksInPosition: number;
}

function createFeedbackMonitor(observer: Observer<number>, dial: DialController) {
  const state: FeedbackMonitorState = {
    recentDirections: [],
    recentPnls: [],
    consecutiveLosses: 0,
    consecutiveWins: 0,
    positionDirection: null,
    positionEntryTick: 0,
    adverseValenceRun: 0,
    adverseSalienceAccum: 0,
    ticksInPosition: 0,
  };

  /** Call on every tick with the system's current claim. */
  function onTick(
    price: number,
    prediction: number | null,
    salience: number,
    tickNumber: number,
    valence: number,
  ): void {
    // Self-report: "I believe the price should be {prediction}"
    if (prediction !== null) {
      observer.collectReport({
        content: prediction,
        source: 'predictive-hierarchy',
        timestamp: tickNumber,
        confidence: salience,
      });
    }

    // Observation: "the price actually is {price}"
    observer.collectObservation({
      content: price,
      probe: 'market-price',
      timestamp: tickNumber,
    });

    // --- Position health monitoring ---
    if (state.positionDirection) {
      state.ticksInPosition++;

      // Is the market moving against our position?
      const isAdverse =
        (state.positionDirection === 'long' && valence < -0.1) ||
        (state.positionDirection === 'short' && valence > 0.1);

      if (isAdverse) {
        state.adverseValenceRun++;
        state.adverseSalienceAccum += salience;
      } else {
        // Reset on favorable tick — only sustained adverse runs matter
        state.adverseValenceRun = Math.max(0, state.adverseValenceRun - 1);
        state.adverseSalienceAccum *= 0.8; // decay, don't zero out
      }

      // --- Sustained adverse movement: the market is telling us we're wrong ---
      // 3+ ticks of adverse valence with meaningful salience
      if (state.adverseValenceRun >= 3 && state.adverseSalienceAccum > 1.0) {
        // Drive NE up → increase sensitivity to this adverse signal
        // This makes the signal-flip check in the paper trader more likely to trigger
        dial.drive({
          channel: 'norepinephrine',
          magnitude: 0.15,
          mode: 'phasic',
          source: 'position-adverse',
        });
        // Drive serotonin down → reduce patience (stop holding a losing interpretation)
        dial.drive({
          channel: 'serotonin',
          magnitude: -0.1,
          mode: 'phasic',
          source: 'position-adverse',
        });
      }

      // --- Salience went dead after entry: the "unusual move" was a one-tick spike ---
      // If salience has been below 0.2 for 5+ ticks after entry, the entry
      // signal wasn't sustained — the system jumped on noise
      if (state.ticksInPosition >= 5 && state.adverseValenceRun === 0) {
        // No adverse movement but no favorable movement either — dead zone
        // Drive serotonin slightly down to allow earlier exit on next signal
        if (salience < 0.15) {
          dial.drive({
            channel: 'serotonin',
            magnitude: -0.05,
            mode: 'phasic',
            source: 'position-dead-salience',
          });
        }
      }

      // --- Accelerating adverse movement ---
      // Adverse valence is getting stronger each tick — the move against us is accelerating
      if (state.adverseValenceRun >= 2 && salience > 0.7) {
        // High-salience adverse tick while already in an adverse run
        // This is a strong signal to cut the position
        dial.drive({
          channel: 'norepinephrine',
          magnitude: 0.25,
          mode: 'phasic',
          source: 'position-accelerating-adverse',
        });
        // Also report this as a divergence: "I claimed X direction, market is screaming Y"
        observer.collectReport({
          content: state.positionDirection === 'long' ? price * 1.001 : price * 0.999,
          source: 'position-claim',
          timestamp: tickNumber,
          confidence: 0.8,
        });
        observer.collectObservation({
          content: price,
          probe: 'adverse-acceleration',
          timestamp: tickNumber,
        });
      }

      // --- Favorable position monitoring ---
      const isFavorable =
        (state.positionDirection === 'long' && valence > 0.1) ||
        (state.positionDirection === 'short' && valence < -0.1);

      if (isFavorable && salience > 0.3) {
        // Sustained favorable momentum — boost patience to hold the winner
        dial.drive({
          channel: 'serotonin',
          magnitude: 0.08,
          mode: 'phasic',
          source: 'position-favorable',
        });
        // Suppress NE — don't be jumpy when things are going well
        dial.drive({
          channel: 'norepinephrine',
          magnitude: -0.05,
          mode: 'phasic',
          source: 'position-favorable',
        });
      }

      // --- Favorable momentum decelerating ---
      // We had a good run but valence is now neutral — momentum is fading
      if (state.ticksInPosition >= 5 && !isFavorable && state.adverseValenceRun === 0 && salience > 0.3) {
        // Momentum faded with elevated salience — something changed
        // Slightly reduce patience to allow an orderly exit rather than
        // waiting for an adverse signal
        dial.drive({
          channel: 'serotonin',
          magnitude: -0.05,
          mode: 'phasic',
          source: 'position-momentum-fading',
        });
      }
    }
  }

  /** Call when a trade entry happens. */
  function onEntry(direction: TradeDirection, entryTick: number): void {
    state.recentDirections.push(direction);
    if (state.recentDirections.length > 10) state.recentDirections.shift();

    // Start position monitoring
    state.positionDirection = direction;
    state.positionEntryTick = entryTick;
    state.adverseValenceRun = 0;
    state.adverseSalienceAccum = 0;
    state.ticksInPosition = 0;
  }

  /** Call when a trade exit happens. Drives the dial based on patterns. */
  function onExit(pnlDelta: number, reason: string, tickNumber: number): void {
    // Clear position monitoring
    state.positionDirection = null;
    state.adverseValenceRun = 0;
    state.adverseSalienceAccum = 0;
    state.ticksInPosition = 0;

    state.recentPnls.push(pnlDelta);
    if (state.recentPnls.length > 20) state.recentPnls.shift();

    // Track streaks
    if (pnlDelta > 0) {
      state.consecutiveWins++;
      state.consecutiveLosses = 0;
    } else {
      state.consecutiveLosses++;
      state.consecutiveWins = 0;
    }

    // --- Detect flip-flopping ---
    // Count direction changes in recent entries
    let flips = 0;
    for (let i = 1; i < state.recentDirections.length; i++) {
      if (state.recentDirections[i] !== state.recentDirections[i - 1]) flips++;
    }
    const flipRate = state.recentDirections.length > 1
      ? flips / (state.recentDirections.length - 1)
      : 0;

    if (flipRate > 0.6) {
      // High flip rate → increase patience, decrease reactivity
      dial.drive({ channel: 'serotonin', magnitude: 0.3, mode: 'tonic', source: 'feedback-flipflop' });
      dial.drive({ channel: 'norepinephrine', magnitude: -0.2, mode: 'tonic', source: 'feedback-flipflop' });
    }

    // --- Detect overconfidence ---
    // Recent trades mostly losses
    if (state.recentPnls.length >= 5) {
      const recentWinRate = state.recentPnls.filter((p) => p > 0).length / state.recentPnls.length;

      if (recentWinRate < 0.3) {
        // Overconfident: entering with conviction but losing
        dial.drive({ channel: 'dopamine', magnitude: -0.2, mode: 'tonic', source: 'feedback-overconfident' });
        dial.drive({ channel: 'norepinephrine', magnitude: -0.15, mode: 'tonic', source: 'feedback-overconfident' });
      } else if (recentWinRate > 0.7) {
        // Winning streak: reinforce current behavior
        dial.drive({ channel: 'dopamine', magnitude: 0.15, mode: 'tonic', source: 'feedback-winning' });
      }
    }

    // --- Detect consecutive losses → increase patience ---
    if (state.consecutiveLosses >= 3) {
      dial.drive({ channel: 'serotonin', magnitude: 0.2, mode: 'tonic', source: 'feedback-losing-streak' });
    }

    // --- Signal-flip specific: the system is indecisive ---
    if (reason === 'signal-flip') {
      dial.drive({ channel: 'serotonin', magnitude: 0.1, mode: 'phasic', source: 'feedback-signal-flip' });
    }

    // Run observer divergence detection — this fires modulation signals
    // to any registered targets
    observer.observe();
  }

  /** Call periodically to check for stale predictions. */
  function onPredictionCheck(predError: number): void {
    const absPredError = Math.abs(predError);
    if (absPredError > 0) {
      // Large persistent prediction errors → increase learning rate
      dial.drive({
        channel: 'acetylcholine',
        magnitude: Math.min(absPredError * 100, 0.3),
        mode: 'phasic',
        source: 'feedback-stale-prediction',
      });
    }
  }

  return { onTick, onEntry, onExit, onPredictionCheck, state };
}

// ---------------------------------------------------------------------------
// Paper trader — no real orders, just score-keeping
// ---------------------------------------------------------------------------

export type TradeDirection = 'long' | 'short';

export interface PaperPosition {
  direction: TradeDirection;
  entryPrice: number;
  entryTick: number;
  size: number;
  /** Volatility at entry — pins stop/TP levels. */
  entryVolatility: number;
  /** Peak favorable return seen during this position. */
  peakReturnPct: number;
}

export interface TradeRecord {
  direction: TradeDirection;
  entryPrice: number;
  exitPrice: number;
  /** PnL as raw price delta (exitPrice - entryPrice for long, inverse for short). */
  pnlDelta: number;
  holdTicks: number;
  reason: 'stop-loss' | 'take-profit' | 'signal-flip';
}

export interface PaperTraderState {
  position: PaperPosition | null;
  trades: TradeRecord[];
  /** Cumulative PnL as raw price delta. */
  totalPnlDelta: number;
  winRate: number;
}

interface PaperTraderConfig {
  /** Minimum transducer salience to enter a trade (0-1). */
  entrySalience: number;
  /** Stop loss as multiple of recent volatility (e.g., 1.5 = 1.5 stddevs). */
  stopLossMultiple: number;
  /** Take profit as multiple of recent volatility (e.g., 2.0 = 2.0 stddevs). */
  takeProfitMultiple: number;
  /** Floor for stop/take-profit as fraction of price (prevents zero-vol stops). */
  minStopPct: number;
  /** Minimum ticks to hold before allowing close. */
  minHold: number;
  /** Cooldown ticks after an exit before re-entering. */
  cooldown: number;
  /** Called on entry/exit for feedback wiring. */
  onEntry?: (direction: TradeDirection) => void;
  onExit?: (pnlDelta: number, reason: string, tickNumber: number) => void;
}

export interface SignalLogEntry {
  timestamp: string;
  tick: number;
  price: number;
  prediction: number | null;
  predError: number | null;
  salience: number | null;
  action: number;
  broadcastSource: string | null;
  position: TradeDirection | null;
  event: 'tick' | 'entry' | 'exit';
  direction: TradeDirection | null;
  pnlPips: number | null;
  reason: string | null;
  cumulativePnl: number;
}

function createPaperTrader(config: PaperTraderConfig) {
  let position: PaperPosition | null = null;
  const trades: TradeRecord[] = [];
  const log: SignalLogEntry[] = [];
  let cooldownUntil = -1;

  function act(
    action: number,
    percept: number,
    prediction: number | null,
    tickNumber: number,
    salience: number | null,
    broadcastSource: string | null,
    volatility: number,
    valence: number,
  ): void {
    const price = percept;
    const predError = prediction !== null ? prediction - price : 0;
    const effectiveSalience = salience ?? 0;
    const now = new Date().toISOString();
    const cumulativePnl = trades.reduce((s, t) => s + t.pnlDelta, 0);
    let exitedThisTick = false;

    // --- Check exits on existing position ---
    if (position) {
      const held = tickNumber - position.entryTick;
      const returnPct = position.direction === 'long'
        ? (price - position.entryPrice) / position.entryPrice
        : (position.entryPrice - price) / position.entryPrice;

      // Stop/TP pinned at entry-time volatility — the bar doesn't move
      const stopPct = Math.max(position.entryVolatility * config.stopLossMultiple, config.minStopPct);
      const tpPct = Math.max(position.entryVolatility * config.takeProfitMultiple, config.minStopPct * 1.5);

      // Track peak favorable return for trailing stop
      if (returnPct > position.peakReturnPct) {
        position.peakReturnPct = returnPct;
      }

      // Trailing stop: if we've reached 60% of take-profit,
      // don't give back more than half the peak gain
      const trailingActive = position.peakReturnPct >= tpPct * 0.6;
      const trailingStop = trailingActive
        ? position.peakReturnPct * 0.5
        : -Infinity;

      let closeReason: TradeRecord['reason'] | null = null;

      if (returnPct <= -stopPct) {
        closeReason = 'stop-loss';
      } else if (returnPct >= tpPct) {
        closeReason = 'take-profit';
      } else if (trailingActive && returnPct <= trailingStop) {
        // Gave back too much of the peak gain — lock in what's left
        closeReason = 'take-profit';
      } else if (held >= config.minHold) {
        const valenceDirection: TradeDirection = valence >= 0 ? 'long' : 'short';
        if (valenceDirection !== position.direction && effectiveSalience > config.entrySalience * 0.7) {
          closeReason = 'signal-flip';
        }
      }

      if (closeReason) {
        const priceDelta = position.direction === 'long'
          ? price - position.entryPrice
          : position.entryPrice - price;
        const trade: TradeRecord = {
          direction: position.direction,
          entryPrice: position.entryPrice,
          exitPrice: price,
          pnlDelta: priceDelta,
          holdTicks: held,
          reason: closeReason,
        };
        trades.push(trade);
        exitedThisTick = true;
        cooldownUntil = tickNumber + config.cooldown;

        log.push({
          timestamp: now, tick: tickNumber, price, prediction, predError,
          salience, action, broadcastSource,
          position: null, event: 'exit',
          direction: trade.direction, pnlPips: trade.pnlDelta,
          reason: trade.reason, cumulativePnl: cumulativePnl + trade.pnlDelta,
        });

        config.onExit?.(trade.pnlDelta, trade.reason, tickNumber);
        position = null;
      }
    }

    // --- Check entries: salience-based ---
    // Enter when the transducer says "this move is unusual" (salience above threshold)
    // Direction from transducer valence: positive valence (price rising) = long,
    // negative valence (price falling) = short. Valence is already normalized
    // against recent volatility, so it's directionally meaningful.
    if (!position && !exitedThisTick && tickNumber >= cooldownUntil && effectiveSalience >= config.entrySalience) {
      const direction: TradeDirection = valence >= 0 ? 'long' : 'short';
      position = {
        direction, entryPrice: price, entryTick: tickNumber, size: 1,
        entryVolatility: volatility, peakReturnPct: 0,
      };
      config.onEntry?.(direction);

      log.push({
        timestamp: now, tick: tickNumber, price, prediction, predError,
        salience, action, broadcastSource,
        position: direction, event: 'entry',
        direction, pnlPips: null,
        reason: null, cumulativePnl,
      });
    } else if (!exitedThisTick) {
      log.push({
        timestamp: now, tick: tickNumber, price, prediction, predError,
        salience, action, broadcastSource,
        position: position?.direction ?? null, event: 'tick',
        direction: null, pnlPips: null,
        reason: null, cumulativePnl,
      });
    }
  }

  function state(): PaperTraderState {
    const wins = trades.filter((t) => t.pnlDelta > 0).length;
    return {
      position,
      trades: [...trades],
      totalPnlDelta: trades.reduce((s, t) => s + t.pnlDelta, 0),
      winRate: trades.length > 0 ? wins / trades.length : 0,
    };
  }

  function getLog(): SignalLogEntry[] {
    return [...log];
  }

  return { act, state, getLog };
}

// ---------------------------------------------------------------------------
// Hook: useMarketPulse
// ---------------------------------------------------------------------------

export interface MarketPulseState {
  traces: TickTrace<number>[];
  connected: boolean;
  error: string | null;
  latestPrice: number | null;
  tickCount: number;
  trader: PaperTraderState;
  start: (apiKey: string, symbol?: string) => void;
  stop: () => void;
  downloadLog: (format?: 'csv' | 'json') => void;
}

export function useMarketPulse(maxTraces = 100): MarketPulseState {
  const [traces, setTraces] = useState<TickTrace<number>[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestPrice, setLatestPrice] = useState<number | null>(null);
  const [tickCount, setTickCount] = useState(0);
  const [trader, setTrader] = useState<PaperTraderState>({
    position: null, trades: [], totalPnlDelta: 0, winRate: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const loopRef = useRef<CognitiveLoop<number> | null>(null);
  const traderRef = useRef<ReturnType<typeof createPaperTrader> | null>(null);
  const latestPriceRef = useRef<number>(0);
  const tracesRef = useRef<TickTrace<number>[]>([]);

  const stop = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnected(false);
  }, []);

  const start = useCallback((apiKey: string, symbol = 'OANDA:EUR_USD') => {
    // Clean up any existing connection
    if (wsRef.current) wsRef.current.close();

    // Build the paper trader
    const transducerInstance = marketTransducer();

    // Build shared pattern instances — observer and dial need to
    // reference each other, and both are wired into the topology
    const dial = createDialController(createDefaultDialConfig());
    const observer = createObserver<number>({
      strategy: absoluteDivergence(10), // compare reports/observations within 10 ticks
      modulationThreshold: 0.5,
    });

    // Feedback monitor: bridges trade outcomes → observer → dial
    const feedback = createFeedbackMonitor(observer, dial);

    const paperTrader = createPaperTrader({
      entrySalience: 0.5,        // enter when transducer says "unusual move"
      stopLossMultiple: 1.5,     // stop at 1.5x recent volatility
      takeProfitMultiple: 2.0,   // take profit at 2.0x recent volatility
      minStopPct: 0.0005,        // floor: 0.05% (prevents zero-vol stops during warmup)
      minHold: 5,                // hold at least 5 ticks before signal-flip exit
      cooldown: 3,               // wait 3 ticks after exit before re-entering
      onEntry: (dir) => feedback.onEntry(dir, loopRef.current?.tickCount ?? 0),
      onExit: (pnl, reason, tick) => feedback.onExit(pnl, reason, tick),
    });
    traderRef.current = paperTrader;

    // Build the cognitive loop
    const adapter = {
      perceive: () => latestPriceRef.current,
      act: (action: number) => {
        const price = latestPriceRef.current;
        const loop = loopRef.current;
        const prediction = loop ? loop.topology.predictiveHierarchy.process(price) : null;
        const lastTrace = tracesRef.current[tracesRef.current.length - 1];
        const salience = lastTrace?.appraisal?.salience ?? null;
        const broadcastSource = lastTrace?.broadcast?.source ?? null;

        // Feed the observer on every tick
        feedback.onTick(price, prediction, salience ?? 0, loop?.tickCount ?? 0, transducerInstance.valence);

        // Check for stale predictions
        if (prediction !== null) {
          feedback.onPredictionCheck(prediction - price);
        }

        paperTrader.act(
          action, price, prediction, loop?.tickCount ?? 0,
          salience, broadcastSource,
          transducerInstance.volatility, transducerInstance.valence,
        );
      },
    };

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withPrediction(createPredictiveHierarchy([
          emaLayer(0.3),  // fast EMA
          emaLayer(0.08), // slow EMA
        ]))
        .withCompetition(createPandemonium<number, number>(
          createMarketDemons(),
          winnerTakeAll(),
        ))
        .withWorkspace(createWorkspace())
        .withDial(dial)
        .withTransducer(transducerInstance)
        .withObserver(observer)
        .withConsolidation(
          createConsolidationLoop(
            createExperienceBuffer<number>(200),
            sequentialReplay(10),
            { consolidate: () => { /* noop */ } },
          ),
        )
        .build(),
    );
    loopRef.current = loop;

    // Connect to Finnhub
    const ws = new WebSocket(`wss://ws.finnhub.io?token=${apiKey}`);
    wsRef.current = ws;

    let lastTickTime = 0;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'subscribe', symbol }));
      setConnected(true);
      setError(null);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type !== 'trade' || !msg.data?.length) return;

        // Throttle: max 1 tick per 200ms
        const now = Date.now();
        if (now - lastTickTime < 200) return;
        lastTickTime = now;

        const latest = msg.data[msg.data.length - 1];
        const price: number = latest.p;
        latestPriceRef.current = price;
        setLatestPrice(price);

        // Run one cognitive cycle
        if (loopRef.current) {
          const trace = loopRef.current.tick();

          tracesRef.current = [
            ...tracesRef.current.slice(-(maxTraces - 1)),
            trace,
          ];
          setTraces([...tracesRef.current]);
          setTickCount(loopRef.current.tickCount);
          if (traderRef.current) setTrader(traderRef.current.state());
        }
      } catch {
        // Ignore malformed messages (e.g., ping frames)
      }
    };

    ws.onerror = () => {
      setError('WebSocket connection failed');
      setConnected(false);
    };

    ws.onclose = () => {
      setConnected(false);
    };
  }, [maxTraces]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const downloadLog = useCallback((format: 'csv' | 'json' = 'csv') => {
    if (!traderRef.current) return;
    const entries = traderRef.current.getLog();
    if (entries.length === 0) return;

    let content: string;
    let mime: string;
    let ext: string;

    if (format === 'json') {
      content = JSON.stringify(entries, null, 2);
      mime = 'application/json';
      ext = 'json';
    } else {
      const headers = Object.keys(entries[0]) as (keyof SignalLogEntry)[];
      const rows = entries.map((e) =>
        headers.map((h) => {
          const v = e[h];
          return v === null ? '' : String(v);
        }).join(','),
      );
      content = [headers.join(','), ...rows].join('\n');
      mime = 'text/csv';
      ext = 'csv';
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `market-pulse-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  return { traces, connected, error, latestPrice, tickCount, trader, start, stop, downloadLog };
}
