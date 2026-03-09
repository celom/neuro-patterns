import { useState } from 'react';
import { useForexEngine, SPEEDS } from './use-forex-engine';
import type { EngineSnapshot } from '../engine/types';
import type { TradeRecord } from '../engine/types';
import type { FeedStatus } from '../engine/finnhub-feed';

export function App() {
  const {
    history,
    running,
    latest,
    step,
    start,
    stop,
    reset,
    speedIdx,
    setSpeedIdx,
    mode,
    switchMode,
    apiKey,
    setApiKey,
    feedStatus,
    feedError,
  } = useForexEngine();

  const [showKeyInput, setShowKeyInput] = useState(false);

  // Collect recent trades from history
  const recentTrades: (TradeRecord & { time: number })[] = [];
  for (let i = history.length - 1; i >= 0 && recentTrades.length < 8; i--) {
    const t = history[i].lastTrade;
    if (t) recentTrades.push({ ...t, time: history[i].tick.time });
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-mono">
      {/* Header */}
      <header className="border-b border-gray-800/60 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <h1 className="text-lg font-bold tracking-tight">
              Forex Micro-Adapter
            </h1>
            <span className="text-[10px] text-gray-600 hidden sm:inline">
              Predictive Loop + Pandemonium + Neuromodulatory Dial
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* Mode toggle */}
            <div className="flex bg-gray-900 rounded overflow-hidden mr-1">
              <button
                onClick={() => switchMode('simulated')}
                className={`px-2.5 py-1 text-[10px] transition-colors ${
                  mode === 'simulated'
                    ? 'bg-gray-700 text-gray-200'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                SIM
              </button>
              <button
                onClick={() => {
                  if (!apiKey) {
                    setShowKeyInput(true);
                  } else {
                    switchMode('live');
                  }
                }}
                className={`px-2.5 py-1 text-[10px] transition-colors ${
                  mode === 'live'
                    ? 'bg-emerald-900/60 text-emerald-400'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                LIVE
              </button>
            </div>

            {/* Feed status indicator */}
            {mode === 'live' && (
              <FeedStatusBadge status={feedStatus} error={feedError} />
            )}

            {/* Speed selector (simulated only) */}
            {mode === 'simulated' && (
              <div className="flex bg-gray-900 rounded overflow-hidden mr-1">
                {SPEEDS.map((s, i) => (
                  <button
                    key={s.label}
                    onClick={() => setSpeedIdx(i)}
                    className={`px-2 py-1 text-[10px] transition-colors ${
                      i === speedIdx
                        ? 'bg-gray-700 text-gray-200'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {mode === 'simulated' && (
              <button
                onClick={step}
                disabled={running}
                className="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 rounded border border-gray-700/50 disabled:opacity-30 transition-colors"
              >
                Step
              </button>
            )}
            <button
              onClick={running ? stop : start}
              disabled={mode === 'live' && !apiKey}
              className={`px-4 py-1.5 text-xs rounded border transition-colors disabled:opacity-30 ${
                running
                  ? 'bg-amber-900/40 border-amber-700/50 text-amber-400 hover:bg-amber-900/60'
                  : 'bg-emerald-900/40 border-emerald-700/50 text-emerald-400 hover:bg-emerald-900/60'
              }`}
            >
              {running ? 'Pause' : mode === 'live' ? 'Connect' : 'Start'}
            </button>
            <button
              onClick={reset}
              className="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 rounded border border-gray-700/50 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>

        {/* API key input (expandable) */}
        {(showKeyInput || (mode === 'live' && !apiKey)) && (
          <div className="max-w-6xl mx-auto mt-3 flex items-center gap-2">
            <span className="text-[10px] text-gray-500">Finnhub API Key:</span>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="paste your key..."
              className="flex-1 max-w-xs px-2 py-1 text-xs bg-gray-900 border border-gray-700/50 rounded text-gray-200 placeholder-gray-600 focus:outline-none focus:border-gray-500"
            />
            {apiKey && showKeyInput && (
              <button
                onClick={() => {
                  setShowKeyInput(false);
                  switchMode('live');
                }}
                className="px-2 py-1 text-[10px] bg-emerald-900/40 border border-emerald-700/50 text-emerald-400 rounded"
              >
                Go Live
              </button>
            )}
          </div>
        )}

        {feedError && (
          <div className="max-w-6xl mx-auto mt-2 text-[10px] text-red-400">
            {feedError}
          </div>
        )}
      </header>

      <main className="max-w-6xl mx-auto px-6 py-4 space-y-3">
        {latest ? (
          <>
            {/* Live stats bar */}
            <LiveBar snapshot={latest} tickCount={history.length} mode={mode} feedStatus={feedStatus} />

            {/* Price chart */}
            <PriceChart history={history} />

            {/* Error + Dial mini charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ErrorChart history={history} />
              <DialChart history={history} />
            </div>

            {/* Bottom panels */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <PositionPanel snapshot={latest} />
              <PnLPanel snapshot={latest} />
              <ObserverPanel snapshot={latest} />
              <TradeLog trades={recentTrades} />
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-32 text-gray-600">
            <div className="text-4xl mb-4 opacity-20">~</div>
            <p>
              Press <span className="text-gray-400">Start</span> or{' '}
              <span className="text-gray-400">Step</span> to begin simulation
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Live stats bar
// ---------------------------------------------------------------------------

const REGIME_COLORS: Record<string, { text: string; dot: string }> = {
  'range-bound': { text: 'text-blue-400', dot: 'bg-blue-400' },
  'trending-up': { text: 'text-emerald-400', dot: 'bg-emerald-400' },
  'trending-down': { text: 'text-red-400', dot: 'bg-red-400' },
  volatile: { text: 'text-amber-400', dot: 'bg-amber-400' },
};

function FeedStatusBadge({
  status,
  error,
}: {
  status: FeedStatus;
  error: string | null;
}) {
  const config: Record<FeedStatus, { dot: string; label: string }> = {
    disconnected: { dot: 'bg-gray-500', label: 'OFF' },
    connecting: { dot: 'bg-amber-400 animate-pulse', label: 'CONNECTING' },
    connected: { dot: 'bg-emerald-400', label: 'LIVE' },
    error: { dot: 'bg-red-400', label: 'ERR' },
  };
  const c = config[status];
  return (
    <span
      className="flex items-center gap-1 text-[10px] text-gray-400 mr-1"
      title={error ?? undefined}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
}

function LiveBar({
  snapshot: s,
  tickCount,
  mode,
  feedStatus,
}: {
  snapshot: EngineSnapshot;
  tickCount: number;
  mode: string;
  feedStatus: FeedStatus;
}) {
  const rc = REGIME_COLORS[s.regime] ?? { text: '', dot: 'bg-gray-500' };
  const unrealizedPips = s.position
    ? ((s.position.direction === 'long'
        ? s.tick.price - s.position.entryPrice
        : s.position.entryPrice - s.tick.price) /
        0.0001)
    : null;

  return (
    <div className="flex items-center gap-6 bg-gray-900/50 rounded-lg px-4 py-2.5 text-xs border border-gray-800/40">
      {mode === 'live' && feedStatus === 'connected' && (
        <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          LIVE
        </span>
      )}
      <Stat label={mode === 'live' ? 'EUR/USD' : 'Price'} value={s.tick.price.toFixed(5)} />
      <Stat label="Tick" value={`#${tickCount}`} dim />
      <div className="flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${rc.dot}`} />
        <span className={`font-medium ${rc.text}`}>{s.regime}</span>
        <span className="text-gray-600 ml-1">
          {(s.regimeConfidence * 100).toFixed(0)}%
        </span>
      </div>
      <Stat
        label="Error"
        value={`${(s.error * 10000).toFixed(2)} pips`}
        alert={s.error > s.errorThreshold}
      />
      <Stat
        label="Threshold"
        value={`${(s.errorThreshold * 10000).toFixed(2)} pips`}
        dim
      />
      {s.position ? (
        <div className="flex items-center gap-1.5">
          <span
            className={`font-bold ${
              s.position.direction === 'long'
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}
          >
            {s.position.direction.toUpperCase()}
          </span>
          {unrealizedPips !== null && (
            <span
              className={
                unrealizedPips >= 0 ? 'text-emerald-400' : 'text-red-400'
              }
            >
              {unrealizedPips >= 0 ? '+' : ''}
              {unrealizedPips.toFixed(1)}p
            </span>
          )}
        </div>
      ) : (
        <span className="text-gray-600">FLAT</span>
      )}
      <div className="ml-auto">
        <span className="text-gray-600">P&L </span>
        <span
          className={`font-bold ${
            s.totalPnlPips >= 0 ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {s.totalPnlPips >= 0 ? '+' : ''}
          {s.totalPnlPips.toFixed(1)}
        </span>
        <span className="text-gray-600 ml-1">({s.tradeCount})</span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  dim,
  alert,
}: {
  label: string;
  value: string;
  dim?: boolean;
  alert?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-gray-600">{label}</span>
      <span
        className={
          alert
            ? 'text-red-400 font-medium'
            : dim
              ? 'text-gray-400'
              : 'text-gray-200'
        }
      >
        {value}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Price Chart
// ---------------------------------------------------------------------------

function PriceChart({ history }: { history: EngineSnapshot[] }) {
  if (history.length < 2) return null;

  const W = 960;
  const H = 300;
  const PAD_L = 54;
  const PAD_R = 12;
  const PAD_T = 16;
  const PAD_B = 24;

  const prices = history.map((s) => s.tick.price);
  const preds = history.map((s) => s.prediction);
  const allVals = [...prices, ...preds];
  const min = Math.min(...allVals);
  const max = Math.max(...allVals);
  const range = max - min || 0.0001;

  const x = (i: number) =>
    PAD_L + (i / (history.length - 1)) * (W - PAD_L - PAD_R);
  const y = (v: number) =>
    H - PAD_B - ((v - min) / range) * (H - PAD_T - PAD_B);

  // Regime background bands
  const regimeBands: { start: number; end: number; regime: string }[] = [];
  let bandStart = 0;
  let bandRegime = history[0].regime;
  for (let i = 1; i < history.length; i++) {
    if (history[i].regime !== bandRegime) {
      regimeBands.push({ start: bandStart, end: i, regime: bandRegime });
      bandStart = i;
      bandRegime = history[i].regime;
    }
  }
  regimeBands.push({
    start: bandStart,
    end: history.length - 1,
    regime: bandRegime,
  });

  const regimeFill: Record<string, string> = {
    'range-bound': 'rgba(59,130,246,0.05)',
    'trending-up': 'rgba(34,197,94,0.05)',
    'trending-down': 'rgba(239,68,68,0.05)',
    volatile: 'rgba(251,191,36,0.05)',
  };

  // Build price path colored by regime
  const priceSegments: { path: string; regime: string }[] = [];
  for (const band of regimeBands) {
    let d = '';
    for (let i = Math.max(band.start - 1, 0); i <= band.end; i++) {
      const cmd = i === Math.max(band.start - 1, 0) ? 'M' : 'L';
      d += `${cmd}${x(i).toFixed(1)},${y(history[i].tick.price).toFixed(1)} `;
    }
    priceSegments.push({ path: d.trim(), regime: band.regime });
  }

  const regimeStroke: Record<string, string> = {
    'range-bound': '#60a5fa',
    'trending-up': '#34d399',
    'trending-down': '#f87171',
    volatile: '#fbbf24',
  };

  const predPath = history
    .map(
      (s, i) =>
        `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(s.prediction).toFixed(1)}`
    )
    .join(' ');

  // Position markers
  const markers: { i: number; type: 'open' | 'close'; dir?: string }[] = [];
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1].position;
    const curr = history[i].position;
    if (!prev && curr) markers.push({ i, type: 'open', dir: curr.direction });
    if (prev && !curr) markers.push({ i, type: 'close' });
  }

  // Y-axis labels
  const yLabels = Array.from({ length: 6 }, (_, i) => {
    const v = min + (range * i) / 5;
    return { v, label: v.toFixed(5) };
  });

  return (
    <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-800/40">
      {/* Legend */}
      <div className="flex items-center gap-5 mb-2 text-[10px] text-gray-500">
        <span className="uppercase tracking-wider text-gray-400 font-medium">
          EUR/USD
        </span>
        <span className="flex items-center gap-1">
          <svg width="12" height="2">
            <line
              x1="0"
              y1="1"
              x2="12"
              y2="1"
              stroke="#9ca3af"
              strokeWidth="1.5"
            />
          </svg>
          Price (colored by regime)
        </span>
        <span className="flex items-center gap-1">
          <svg width="12" height="2">
            <line
              x1="0"
              y1="1"
              x2="12"
              y2="1"
              stroke="#4b5563"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          </svg>
          Prediction
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
          Long
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2 h-2 rounded-full bg-red-500" />
          Short
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2 h-2 border border-amber-400 rounded-full" />
          Close
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Regime backgrounds */}
        {regimeBands.map((b, idx) => (
          <rect
            key={idx}
            x={x(b.start)}
            y={PAD_T}
            width={Math.max(x(b.end) - x(b.start), 1)}
            height={H - PAD_T - PAD_B}
            fill={regimeFill[b.regime] ?? 'transparent'}
          />
        ))}

        {/* Grid */}
        {yLabels.map((yl, i) => (
          <g key={i}>
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={y(yl.v)}
              y2={y(yl.v)}
              stroke="rgba(255,255,255,0.04)"
              strokeWidth="0.5"
            />
            <text
              x={PAD_L - 6}
              y={y(yl.v) + 3}
              textAnchor="end"
              fill="rgba(255,255,255,0.25)"
              fontSize="8"
              fontFamily="monospace"
            >
              {yl.label}
            </text>
          </g>
        ))}

        {/* Error ribbon */}
        <path
          d={
            history
              .map(
                (s, i) =>
                  `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(s.tick.price).toFixed(1)}`
              )
              .join(' ') +
            ' ' +
            [...history]
              .reverse()
              .map(
                (s, i) =>
                  `L${x(history.length - 1 - i).toFixed(1)},${y(s.prediction).toFixed(1)}`
              )
              .join(' ') +
            ' Z'
          }
          fill="rgba(239,68,68,0.06)"
        />

        {/* Prediction line */}
        <path
          d={predPath}
          fill="none"
          stroke="#4b5563"
          strokeWidth="0.8"
          strokeDasharray="4 3"
        />

        {/* Price line (colored by regime) */}
        {priceSegments.map((seg, idx) => (
          <path
            key={idx}
            d={seg.path}
            fill="none"
            stroke={regimeStroke[seg.regime] ?? '#9ca3af'}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        ))}

        {/* Position markers */}
        {markers.map((m, idx) =>
          m.type === 'close' ? (
            <circle
              key={idx}
              cx={x(m.i)}
              cy={y(history[m.i].tick.price)}
              r="3.5"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.5"
            />
          ) : (
            <g key={idx}>
              <circle
                cx={x(m.i)}
                cy={y(history[m.i].tick.price)}
                r="3.5"
                fill={m.dir === 'long' ? '#22c55e' : '#ef4444'}
                stroke="#111827"
                strokeWidth="1"
              />
              {/* Direction arrow */}
              <text
                x={x(m.i)}
                y={y(history[m.i].tick.price) - 7}
                textAnchor="middle"
                fill={m.dir === 'long' ? '#22c55e' : '#ef4444'}
                fontSize="8"
              >
                {m.dir === 'long' ? '\u25B2' : '\u25BC'}
              </text>
            </g>
          )
        )}

        {/* Current price marker */}
        {history.length > 0 && (
          <g>
            <circle
              cx={x(history.length - 1)}
              cy={y(history[history.length - 1].tick.price)}
              r="2.5"
              fill="white"
              opacity="0.8"
            />
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={y(history[history.length - 1].tick.price)}
              y2={y(history[history.length - 1].tick.price)}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="0.5"
              strokeDasharray="2 4"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Error Chart (mini)
// ---------------------------------------------------------------------------

function ErrorChart({ history }: { history: EngineSnapshot[] }) {
  if (history.length < 2) return null;

  const W = 460;
  const H = 100;
  const PAD_L = 40;
  const PAD_R = 8;
  const PAD_T = 8;
  const PAD_B = 8;

  const errors = history.map((s) => s.error * 10000); // in pips
  const thresholds = history.map((s) => s.errorThreshold * 10000);
  const maxVal = Math.max(...errors, ...thresholds) * 1.2 || 1;

  const x = (i: number) =>
    PAD_L + (i / (history.length - 1)) * (W - PAD_L - PAD_R);
  const y = (v: number) =>
    H - PAD_B - (v / maxVal) * (H - PAD_T - PAD_B);

  const errorPath = history
    .map((_, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(errors[i]).toFixed(1)}`)
    .join(' ');

  // Error fill area
  const errorFill =
    errorPath +
    ` L${x(history.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;

  const thresholdPath = history
    .map(
      (_, i) =>
        `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(thresholds[i]).toFixed(1)}`
    )
    .join(' ');

  return (
    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-800/40">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
        Prediction Error{' '}
        <span className="text-gray-600 normal-case">(pips)</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {/* Error fill */}
        <path d={errorFill} fill="rgba(239,68,68,0.08)" />
        {/* Error line */}
        <path
          d={errorPath}
          fill="none"
          stroke="#f87171"
          strokeWidth="1"
          opacity="0.7"
        />
        {/* Threshold line */}
        <path
          d={thresholdPath}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="0.8"
          strokeDasharray="3 3"
          opacity="0.5"
        />
        {/* Y-axis labels */}
        <text x={PAD_L - 4} y={y(0) + 3} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize="7" fontFamily="monospace">
          0
        </text>
        <text x={PAD_L - 4} y={y(maxVal * 0.5) + 3} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize="7" fontFamily="monospace">
          {(maxVal * 0.5).toFixed(1)}
        </text>
        <text x={PAD_L - 4} y={y(maxVal) + 3} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize="7" fontFamily="monospace">
          {maxVal.toFixed(1)}
        </text>
      </svg>
      <div className="flex gap-4 text-[10px] text-gray-600 mt-1">
        <span className="flex items-center gap-1">
          <span className="w-2 h-0.5 bg-red-400 inline-block rounded" />
          Error
        </span>
        <span className="flex items-center gap-1">
          <span
            className="w-2 h-0.5 bg-amber-400 inline-block rounded"
            style={{ opacity: 0.5 }}
          />
          Threshold (NE-modulated)
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dial Chart (mini)
// ---------------------------------------------------------------------------

function DialChart({ history }: { history: EngineSnapshot[] }) {
  if (history.length < 2) return null;

  const W = 460;
  const H = 120;
  const PAD_L = 40;
  const PAD_R = 8;
  const PAD_T = 8;
  const PAD_B = 8;

  const x = (i: number) =>
    PAD_L + (i / (history.length - 1)) * (W - PAD_L - PAD_R);
  const y = (v: number) =>
    H - PAD_B - v * (H - PAD_T - PAD_B);

  const channels = [
    { key: 'neLevel' as const, color: '#a78bfa', label: 'NE', role: 'precision' },
    { key: 'daLevel' as const, color: '#22d3ee', label: 'DA', role: 'competition' },
    { key: 'achLevel' as const, color: '#4ade80', label: 'ACh', role: 'plasticity' },
    { key: 'serotoninLevel' as const, color: '#fb923c', label: '5-HT', role: 'patience' },
  ];

  const paths = channels.map((ch) => ({
    ...ch,
    d: history
      .map(
        (s, i) =>
          `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(s[ch.key]).toFixed(1)}`
      )
      .join(' '),
  }));

  const last = history[history.length - 1];

  return (
    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-800/40">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
        Neuromodulatory Dial{' '}
        <span className="normal-case text-gray-600">
          (phasic + Observer tonic)
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <line
            key={v}
            x1={PAD_L}
            x2={W - PAD_R}
            y1={y(v)}
            y2={y(v)}
            stroke="rgba(255,255,255,0.03)"
            strokeWidth="0.5"
          />
        ))}
        {paths.map((p) => (
          <path
            key={p.key}
            d={p.d}
            fill="none"
            stroke={p.color}
            strokeWidth="1.2"
            opacity="0.7"
          />
        ))}
        {paths.map((p) => (
          <circle
            key={`dot-${p.key}`}
            cx={x(history.length - 1)}
            cy={y(last[p.key])}
            r="2"
            fill={p.color}
          />
        ))}
        <text x={PAD_L - 4} y={y(0) + 3} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize="7" fontFamily="monospace">0</text>
        <text x={PAD_L - 4} y={y(0.5) + 3} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize="7" fontFamily="monospace">0.5</text>
        <text x={PAD_L - 4} y={y(1) + 3} textAnchor="end" fill="rgba(255,255,255,0.2)" fontSize="7" fontFamily="monospace">1.0</text>
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[10px] text-gray-600 mt-1">
        {channels.map((ch) => (
          <span key={ch.key} className="flex items-center gap-1">
            <span
              className="w-1.5 h-1.5 rounded-full inline-block"
              style={{ backgroundColor: ch.color }}
            />
            {ch.label}{' '}
            <span style={{ color: ch.color }}>
              {last[ch.key].toFixed(2)}
            </span>
            <span className="text-gray-700">{ch.role}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Position Panel
// ---------------------------------------------------------------------------

function PositionPanel({ snapshot: s }: { snapshot: EngineSnapshot }) {
  const unrealizedPips = s.position
    ? (s.position.direction === 'long'
        ? s.tick.price - s.position.entryPrice
        : s.position.entryPrice - s.tick.price) / 0.0001
    : null;

  return (
    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-800/40">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">
        Position
      </div>
      {s.position ? (
        <div>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-xl font-bold ${
                s.position.direction === 'long'
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}
            >
              {s.position.direction.toUpperCase()}
            </span>
            <span className="text-xs text-gray-500">
              @ {s.position.entryPrice.toFixed(5)}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs">
            <span className="text-gray-600">Unrealized</span>
            <span
              className={`font-medium ${
                unrealizedPips !== null && unrealizedPips >= 0
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}
            >
              {unrealizedPips !== null
                ? `${unrealizedPips >= 0 ? '+' : ''}${unrealizedPips.toFixed(1)} pips`
                : '--'}
            </span>
          </div>
          <div className="mt-2 h-1 bg-gray-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                unrealizedPips !== null && unrealizedPips >= 0
                  ? 'bg-emerald-500'
                  : 'bg-red-500'
              }`}
              style={{
                width: `${Math.min(Math.abs(unrealizedPips ?? 0) / 15 * 100, 100)}%`,
              }}
            />
          </div>
          <div className="flex justify-between text-[9px] text-gray-700 mt-0.5">
            <span>SL -10</span>
            <span>TP +15</span>
          </div>
        </div>
      ) : (
        <div className="text-gray-600 text-sm py-2">No open position</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// P&L Panel
// ---------------------------------------------------------------------------

function PnLPanel({ snapshot: s }: { snapshot: EngineSnapshot }) {
  return (
    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-800/40">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">
        Performance
      </div>
      <div className="flex items-baseline gap-2">
        <span
          className={`text-2xl font-bold tabular-nums ${
            s.totalPnlPips >= 0 ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {s.totalPnlPips >= 0 ? '+' : ''}
          {s.totalPnlPips.toFixed(1)}
        </span>
        <span className="text-xs text-gray-500">pips</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-gray-600">Trades</span>
        <span className="text-gray-300 text-right">{s.tradeCount}</span>
        {s.tradeCount > 0 && (
          <>
            <span className="text-gray-600">Avg P&L</span>
            <span
              className={`text-right ${
                s.totalPnlPips / s.tradeCount >= 0
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}
            >
              {(s.totalPnlPips / s.tradeCount).toFixed(1)} pips
            </span>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Observer Panel
// ---------------------------------------------------------------------------

function ObserverPanel({ snapshot: s }: { snapshot: EngineSnapshot }) {
  const m = s.observerMetrics;

  return (
    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-800/40">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">
        Observer
      </div>
      {m ? (
        <div className="space-y-2">
          {/* Claimed vs Actual */}
          <div>
            <div className="flex justify-between text-[10px] mb-0.5">
              <span className="text-gray-500">Claimed</span>
              <span className="text-gray-400">
                {(m.claimedPerformance * 100).toFixed(0)}%
              </span>
            </div>
            <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{ width: `${m.claimedPerformance * 100}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[10px] mb-0.5">
              <span className="text-gray-500">Win Rate</span>
              <span className="text-gray-400">
                {(m.actualWinRate * 100).toFixed(0)}%
              </span>
            </div>
            <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  m.actualWinRate >= 0.5 ? 'bg-emerald-500' : 'bg-red-500'
                }`}
                style={{ width: `${m.actualWinRate * 100}%` }}
              />
            </div>
          </div>
          {/* Divergence */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] mt-1">
            <span className="text-gray-600">Divergence</span>
            <span
              className={`text-right ${
                m.divergence > 0.2
                  ? 'text-amber-400'
                  : 'text-gray-400'
              }`}
            >
              {m.divergence.toFixed(3)}
            </span>
            <span className="text-gray-600">Error trend</span>
            <span
              className={`text-right ${
                m.errorTrend > 1.2
                  ? 'text-red-400'
                  : m.errorTrend < 0.8
                    ? 'text-emerald-400'
                    : 'text-gray-400'
              }`}
            >
              {m.errorTrend > 1.05 ? '\u2191' : m.errorTrend < 0.95 ? '\u2193' : '\u2192'}{' '}
              {m.errorTrend.toFixed(2)}x
            </span>
            <span className="text-gray-600">Trade freq</span>
            <span className="text-gray-400 text-right">
              {(m.tradeFrequency * 100).toFixed(1)}%
            </span>
          </div>
        </div>
      ) : (
        <div className="text-gray-600 text-xs py-2">Collecting data...</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trade Log
// ---------------------------------------------------------------------------

function TradeLog({
  trades,
}: {
  trades: (TradeRecord & { time: number })[];
}) {
  return (
    <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-800/40">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">
        Recent Trades
      </div>
      {trades.length === 0 ? (
        <div className="text-gray-600 text-xs py-2">No trades yet</div>
      ) : (
        <div className="space-y-1 max-h-[120px] overflow-y-auto">
          {trades.map((t, i) => (
            <div
              key={i}
              className="flex items-center gap-2 text-[10px] py-0.5"
            >
              <span className="text-gray-600 w-8">#{t.time}</span>
              <span
                className={`w-10 font-medium ${
                  t.direction === 'long'
                    ? 'text-emerald-400'
                    : 'text-red-400'
                }`}
              >
                {t.direction.toUpperCase()}
              </span>
              <span
                className={`w-14 text-right tabular-nums ${
                  t.pnlPips >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {t.pnlPips >= 0 ? '+' : ''}
                {t.pnlPips.toFixed(1)}p
              </span>
              <span className="text-gray-700 truncate">{t.reason}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
