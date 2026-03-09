export type Regime = 'range-bound' | 'trending-up' | 'trending-down' | 'volatile';

export interface Tick {
  price: number;
  time: number;
}

export interface Position {
  direction: 'long' | 'short';
  entryPrice: number;
  entryTime: number;
  size: number;
}

export interface TradeRecord {
  direction: 'long' | 'short';
  entryPrice: number;
  exitPrice: number;
  pnlPips: number;
  reason: string;
}

export interface ObserverMetrics {
  /** Engine's self-assessed performance (regime confidence) */
  claimedPerformance: number;
  /** Actual win rate over rolling window */
  actualWinRate: number;
  /** Magnitude of claimed vs actual divergence */
  divergence: number;
  /** Trades per tick in the observation window */
  tradeFrequency: number;
  /** Whether errors are trending up (>1) or down (<1) */
  errorTrend: number;
  /** Tick when last evaluation ran */
  lastEvalTick: number;
}

// ---------------------------------------------------------------------------
// Diagnostic Events
// ---------------------------------------------------------------------------

export interface DialLevels {
  ne: number;
  da: number;
  ach: number;
  serotonin: number;
}

export type DiagnosticEvent =
  | {
      kind: 'regime-change';
      tick: number;
      from: Regime;
      to: Regime;
      confidence: number;
      prevConfidence: number;
    }
  | {
      kind: 'trade-open';
      tick: number;
      direction: 'long' | 'short';
      price: number;
      error: number;
      threshold: number;
      regime: Regime;
      dial: DialLevels;
    }
  | {
      kind: 'trade-close';
      tick: number;
      direction: 'long' | 'short';
      entryPrice: number;
      exitPrice: number;
      pnlPips: number;
      reason: string;
      holdTicks: number;
      regime: Regime;
      dial: DialLevels;
    }
  | {
      kind: 'observer-eval';
      tick: number;
      claimed: number;
      actual: number;
      divergence: number;
      errorTrend: number;
      tradeFreq: number;
      signals: string[];
    };

export interface EngineSnapshot {
  tick: Tick;
  regime: Regime;
  regimeConfidence: number;
  prediction: number;
  error: number;
  signedError: number;
  errorThreshold: number;
  position: Position | null;
  neLevel: number;
  daLevel: number;
  achLevel: number;
  serotoninLevel: number;
  totalPnlPips: number;
  tradeCount: number;
  lastTrade: TradeRecord | null;
  observerMetrics: ObserverMetrics | null;
}

// ---------------------------------------------------------------------------
// Session Persistence
// ---------------------------------------------------------------------------

export interface SessionData {
  version: 1;
  savedAt: string;
  /** Dial tonic levels — the meta-learned tuning */
  dialTonics: DialLevels;
  /** Tuned parameters driven by dial gain functions */
  tunedParams: {
    fastAlpha: number;
    slowAlpha: number;
    closeMultiplier: number;
    pandemoniumTemp: number;
    errorThreshold: number;
  };
  /** Trade outcome history for observer continuity */
  tradeResults: boolean[];
  /** Cumulative stats */
  totalPnlPips: number;
  tradeCount: number;
  /** Event log */
  events: DiagnosticEvent[];
}
