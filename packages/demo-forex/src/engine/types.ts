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
