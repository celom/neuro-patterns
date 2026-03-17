# Forex Micro-Adapter: Implementation Specification

> Reference document for building a headless server from the current demo-forex engine.

---

## 1. Architecture Overview

```
Tick Source (Simulator | Finnhub WS | IB TWS via Bridge)
        ↓ pushPrice(price)
  engine.step(price) → EngineSnapshot
        ↓
  History buffer (max 300) → UI / API consumers

IB TWS Architecture:
  Browser ←WebSocket→ ib-bridge.ts ←TCP Socket→ TWS / IB Gateway
```

### Source Files

```
packages/demo-forex/src/
├── engine/
│   ├── types.ts               # Core types and interfaces
│   ├── micro-adapter.ts       # Main engine: predictive loop + pandemonium + dial + observer
│   ├── tick-simulator.ts      # Regime-based price generator for testing
│   ├── finnhub-feed.ts        # WebSocket feed via Finnhub API
│   ├── ib-feed.ts             # IB TWS price feed via WebSocket bridge
│   └── ib-broker.ts           # IB TWS order execution via WebSocket bridge
├── server/
│   └── ib-bridge.ts           # Node bridge: TWS TCP ↔ browser WebSocket
└── app/
    ├── app.tsx                # React UI (7 panels + 2 charts + event log)
    └── use-forex-engine.ts    # React hook: engine lifecycle + session persistence
```

---

## 2. Core Engine (`micro-adapter.ts`)

Four neuro-patterns compose on every tick:

### 2.1 Predictive Loop (Dual EMA Hierarchy)

- **Fast layer**: `createEMALayer(fastAlphaRef)` — responsive to noise
- **Slow layer**: `createEMALayer(slowAlphaRef)` — longer-term trend
- **Hierarchy**: `createPredictiveHierarchy([fast, slow])`
- **Output**: `trace.output` (slow prediction), `trace.errors[0]` (signed fast error)
- Alpha values are mutable refs, tuned by the Dial's ACh channel

### 2.2 Pandemonium (Regime Classification)

Four demons compete via softmax (temperature modulated by Dial DA):

| Demon | Evaluates | Scoring |
|-------|-----------|---------|
| **Range** | Low variance + low mean return | `exp(-variance × 1e7) × exp(-meanReturn × 1e4)` |
| **Trend-Up** | Consistent upward returns | `ratio × min(\|meanReturn\| × 1e4, 1)` |
| **Trend-Down** | Consistent downward returns | Same formula, downward direction |
| **Volatile** | High variance | `min(variance × 1e7, 1)` |

Temperature = `dial.state.dopamine.effective` — higher DA → softer competition.

### 2.3 Neuromodulatory Dial (4 Channels)

| Channel | Phasic Source | Phasic Magnitude | Tonic Triggers | Gain Effect | Range |
|---------|---------------|-------------------|----------------|-------------|-------|
| **NE** | prediction error | `min(absError / baseThreshold, 1) × 0.4` | Observer freq low (<2%) | errorThreshold = baseThreshold / gain | [0.5, 3.0] |
| **DA** | trade outcome | +0.3 (win), -0.2 (loss) | Observer divergence | pandemonium temperature | [0.2, 3.0] |
| **ACh** | — | — | Observer error trend | EMA alphas: fast [0.1, 0.5], slow [0.03, 0.18] | — |
| **5-HT** | — | — | Observer overconfidence | closeMultiplier [0.15, 0.50] | — |

### 2.4 Observer (Heterophenomenological)

Runs every 30 ticks once ≥10 trade data points collected.

**Metrics**:
- `claimedPerformance`: regime confidence rescaled from [0.25, 1.0] → [0, 1]
- `actualWinRate`: win rate from last 100 closed trades
- `divergence`: `|claimed - actual|`
- `errorTrend`: first half vs second half of error window
- `tradeFrequency`: trades / recent errors

**Tonic drive logic** (requires ≥5 closed trades):

| Condition | Signal |
|-----------|--------|
| Overconfident (claimed > actual, div > 0.15) | 5-HT ↑ 0.15×div, DA ↓ 0.1×div |
| Underconfident (claimed < actual, div > 0.15) | DA ↑ 0.1×div |
| Error growing (errorTrend > 1.2) | ACh ↑ 0.04 |
| Error stable (errorTrend < 0.8) | ACh ↓ 0.02 |
| Overtrading (freq > 15%) | NE ↓ 0.03 |
| Undertrading (freq < 2%) | NE ↑ 0.08 (or 0.03 if trades exist) |

---

## 3. Direction Logic (Regime-Aware Inversion)

The key insight: trade direction flips based on regime hypothesis.

```typescript
const isTrending = regime === 'trending-up' || regime === 'trending-down';
const direction: 'long' | 'short' = isTrending
  ? (signedError > 0 ? 'long' : 'short')   // Momentum: follow error
  : (signedError > 0 ? 'short' : 'long');  // Mean-reversion: fade error
```

**Interpretation**:
- **Trending**: error > 0 means price moved up faster than predicted → go long (momentum)
- **Range/Volatile**: error > 0 means price overshot the mean → go short (fade)

This resembles adaptive mean-reversion / contrarian strategies used in stat-arb.

---

## 4. Trade Lifecycle

### 4.1 Entry

Triggered when `|error| > effectiveThreshold`:

```typescript
const regimeMultiplier = {
  'range-bound': 2.5,    // Need breakout-sized error
  'trending-up': 1.0,    // Most sensitive
  'trending-down': 1.0,  // Most sensitive
  volatile: 1.5,         // Guard against whipsaws
};
const effectiveThreshold = errorThreshold × regimeMultiplier[regime];
```

### 4.2 Exit

Multi-condition close (requires `holdTicks ≥ minHoldTicks`):

```typescript
const shouldClose =
  holdTicks >= minHoldTicks &&
  (
    absError < effectiveThreshold × closeMultiplier  // Error settled
    || unrealizedPips <= -stopLossPips               // Hard SL (-10p)
    || unrealizedPips >= takeProfitPips               // Hard TP (+15p)
  )
```

### 4.3 P&L Calculation

```typescript
const rawPips = direction === 'long'
  ? (exitPrice - entryPrice) / 0.0001
  : (entryPrice - exitPrice) / 0.0001;
const netPips = rawPips - spreadCost / 0.0001;  // Deduct 1 pip spread
```

---

## 5. Feed Implementations

### 5.1 Tick Simulator

```typescript
interface TickSimulatorConfig {
  basePrice: 1.085
  minRegimeTicks: 25
  maxRegimeTicks: 60
}
```

Regime automaton randomly switches between range, trend-up, trend-down, volatile every 25-60 ticks.

| Regime | Price Generation |
|--------|-----------------|
| Range | `price += (random - 0.5) × 0.0003; mean-revert toward rangeMid` |
| Trend-Up | `price += random × 0.0002 + 0.0001` |
| Trend-Down | `price -= random × 0.0002 + 0.0001` |
| Volatile | `price += (random - 0.5) × 0.0012` |

### 5.2 Finnhub Feed (WebSocket)

```typescript
interface FinnhubFeedConfig {
  apiKey: string
  symbol: 'OANDA:EUR_USD'
}
```

- Connects to `wss://ws.finnhub.io?token=${apiKey}`
- Subscribes: `{ type: 'subscribe', symbol }`
- Extracts `msg.data[].p` (price), `msg.data[].t` (timestamp)
- Throttled to 1 tick per 50ms in the consumer

### 5.3 OANDA Feed (REST Streaming)

```typescript
interface OandaFeedConfig {
  apiToken: string
  accountId: string
  instrument: 'EUR_USD'
  environment: 'practice' | 'live'
}
```

- Fetches `${host}/v3/accounts/${accountId}/pricing/stream?instruments=EUR_USD`
- Parses chunked JSON (one message per line)
- Computes mid-price: `(bids[0].price + asks[0].price) / 2`
- Ignores HEARTBEAT messages
- Throttled to 1 tick per 50ms in the consumer

---

## 6. Broker Implementation (OANDA)

```typescript
interface OandaBrokerConfig {
  apiToken: string
  accountId: string
  instrument: 'EUR_USD'
  environment: 'practice' | 'live'
  units: number  // Position size (e.g., 100)
}
```

### 6.1 Trade Open

Subscribes to engine `trade-open` events → `POST /v3/accounts/{accountId}/orders`:

```json
{
  "order": {
    "type": "MARKET",
    "instrument": "EUR_USD",
    "units": "100",
    "timeInForce": "FOK"
  }
}
```

Units are negative for short positions. Extracts `tradeID` from `orderFillTransaction.tradeOpened.tradeID`.

### 6.2 Trade Close

Subscribes to engine `trade-close` events → `PUT /v3/accounts/{accountId}/trades/{tradeID}/close`

---

## 7. Types and Interfaces

### 7.1 Core Types

```typescript
type Regime = 'range-bound' | 'trending-up' | 'trending-down' | 'volatile'

interface Tick { price: number; time: number }

interface Position {
  direction: 'long' | 'short'
  entryPrice: number
  entryTime: number
  size: number
}

interface TradeRecord {
  direction: 'long' | 'short'
  entryPrice: number
  exitPrice: number
  pnlPips: number
  reason: string  // 'stop-loss' | 'take-profit' | 'error-settled'
}

interface ObserverMetrics {
  claimedPerformance: number
  actualWinRate: number
  divergence: number
  tradeFrequency: number
  errorTrend: number
  lastEvalTick: number
}

interface DialLevels {
  ne: number
  da: number
  ach: number
  serotonin: number
}
```

### 7.2 Engine Snapshot

```typescript
interface EngineSnapshot {
  tick: Tick
  regime: Regime
  regimeConfidence: number
  prediction: number
  error: number               // |actual - predicted|
  signedError: number         // actual - predicted
  errorThreshold: number
  position: Position | null
  neLevel: number
  daLevel: number
  achLevel: number
  serotoninLevel: number
  totalPnlPips: number
  tradeCount: number
  lastTrade: TradeRecord | null
  observerMetrics: ObserverMetrics | null
}
```

### 7.3 Diagnostic Events

```typescript
type DiagnosticEvent =
  | RegimeChangeEvent
  | TradeOpenEvent
  | TradeCloseEvent
  | ObserverEvalEvent

interface RegimeChangeEvent {
  kind: 'regime-change'
  tick: number
  from: Regime; to: Regime
  confidence: number; prevConfidence: number
}

interface TradeOpenEvent {
  kind: 'trade-open'
  tick: number
  direction: 'long' | 'short'; price: number
  error: number; threshold: number; regime: Regime
  dial: DialLevels
}

interface TradeCloseEvent {
  kind: 'trade-close'
  tick: number
  direction: 'long' | 'short'; entryPrice: number; exitPrice: number
  pnlPips: number; reason: string; holdTicks: number
  regime: Regime; dial: DialLevels
}

interface ObserverEvalEvent {
  kind: 'observer-eval'
  tick: number
  claimed: number; actual: number; divergence: number
  errorTrend: number; tradeFreq: number
  signals: string[]
}
```

### 7.4 Session Data (Persistence)

```typescript
interface SessionData {
  version: 1
  savedAt: string
  dialTonics: DialLevels
  tunedParams: {
    fastAlpha: number
    slowAlpha: number
    closeMultiplier: number
    pandemoniumTemp: number
    errorThreshold: number
  }
  tradeResults: boolean[]
  totalPnlPips: number
  tradeCount: number
  events: DiagnosticEvent[]
}
```

---

## 8. Configuration

### 8.1 Engine Defaults

```typescript
const DEFAULT_CONFIG = {
  fastAlpha: 0.3,           // EMA learning rate (fast layer)
  slowAlpha: 0.08,          // EMA learning rate (slow layer)
  windowSize: 20,           // Price window for regime demons
  baseThreshold: 0.0002,    // 2 pips base (modulated by NE)
  spreadCost: 0.0001,       // 1 pip spread slippage per trade
  stopLossPips: 10,         // Hard stop
  takeProfitPips: 15,       // Hard target
  minHoldTicks: 5,          // Min ticks before close allowed
  observerInterval: 30,     // Observer eval frequency
  observerWindow: 100,      // Rolling window for metrics
}
```

### 8.2 Runtime Constants

```typescript
const MAX_HISTORY = 300          // Snapshots in memory
const MAX_EVENTS = 500           // Events in memory
const STORAGE_KEY = 'neuro-forex-session'
const FINNHUB_SYMBOL = 'OANDA:EUR_USD'
const OANDA_INSTRUMENT = 'EUR_USD'
const FEED_THROTTLE_MS = 50      // Min interval between ticks

const SPEEDS = [
  { label: '0.5x', ms: 120 },
  { label: '1x',   ms: 60  },
  { label: '2x',   ms: 30  },
  { label: '5x',   ms: 12  },
]
```

---

## 9. State Management (React Hook)

### 9.1 Hook API

```typescript
function useForexEngine(): {
  // Engine state
  history: EngineSnapshot[]
  latest: EngineSnapshot | null
  events: DiagnosticEvent[]

  // Controls
  running: boolean
  start(): void
  stop(): void
  reset(): void
  step(): void                    // Manual step (simulated only)

  // Speed
  speedIdx: number
  setSpeedIdx(idx: number): void

  // Feed mode
  mode: 'simulated' | 'live' | 'oanda'
  switchMode(m: string): void
  feedStatus: FeedStatus
  feedError: string | null

  // Credentials
  apiKey: string
  setApiKey(key: string): void
  oandaCreds: OandaCredentials
  setOandaCreds(fn: (c: OandaCredentials) => OandaCredentials): void
  brokerError: string | null

  // Persistence
  saveSession(): void
  loadSession(): void
  clearSavedSession(): void
  hasSavedSession: boolean
}
```

### 9.2 Session Persistence

**Save**: exports engine state (dial tonics, tuned params, trade history, P&L, events) to `localStorage`.

**Load**: imports session, restoring dial tuning and trade continuity. History is cleared (EMAs re-warm from new ticks).

**What persists across sessions**:
- Dial tonic levels (meta-learned tuning)
- Tuned parameters (alphas, close multiplier, temperature, threshold)
- Trade outcome history (for Observer continuity)
- Cumulative P&L + trade count
- Diagnostic event log

---

## 10. Diagnostic Event Flow

Every significant engine decision emits a `DiagnosticEvent`:

1. **regime-change** — Pandemonium output changed
2. **trade-open** — `|error| > effectiveThreshold` triggered entry
3. **trade-close** — Exit condition met (includes reason + hold time)
4. **observer-eval** — Every 30 ticks (includes divergence + tonic signals)

Events are subscribed via `engine.onEvent(listener)`, accumulated in state (max 500), and persisted in sessions.

---

## 11. UI Panels Reference

| Panel | Data Source | Purpose |
|-------|-----------|---------|
| **TickerBar** | latest snapshot | Price, regime, error, position, P&L |
| **PriceChart** | history[] | Regime-colored price + prediction + entry/exit markers |
| **ErrorChart** | history[] | Prediction error vs threshold over time |
| **DialChart** | history[] | 4 neuromodulatory channels over time |
| **PositionPanel** | latest snapshot | Open position details or FLAT |
| **PnLPanel** | latest snapshot | Total P&L, trade count, avg P&L |
| **ObserverPanel** | latest snapshot | Claimed vs actual, divergence, error trend |
| **TradeLog** | last 8 from history | Recent closed trades |
| **EventLog** | events[] | Filterable diagnostic events (last 50 shown) |
| **SessionSummary** | events[] | Win rate, by-regime, by-reason breakdowns |
