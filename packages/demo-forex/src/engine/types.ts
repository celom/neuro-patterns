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
  totalPnlPips: number;
  tradeCount: number;
  lastTrade: TradeRecord | null;
}
