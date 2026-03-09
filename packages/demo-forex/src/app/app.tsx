import { useState, useMemo } from 'react';
import { useForexEngine, SPEEDS } from './use-forex-engine';
import type { EngineSnapshot, DiagnosticEvent } from '../engine/types';
import type { TradeRecord } from '../engine/types';
import type { FeedStatus } from '../engine/finnhub-feed';

// ---------------------------------------------------------------------------
// Design tokens
// ---------------------------------------------------------------------------

const REGIME_STYLE: Record<string, { text: string; bg: string; dot: string; stroke: string; fill: string }> = {
  'range-bound': { text: 'text-blue-400', bg: 'bg-blue-500/10', dot: 'bg-blue-400', stroke: '#60a5fa', fill: 'rgba(96,165,250,0.05)' },
  'trending-up': { text: 'text-emerald-400', bg: 'bg-emerald-500/10', dot: 'bg-emerald-400', stroke: '#34d399', fill: 'rgba(52,211,153,0.05)' },
  'trending-down': { text: 'text-rose-400', bg: 'bg-rose-500/10', dot: 'bg-rose-400', stroke: '#fb7185', fill: 'rgba(251,113,133,0.05)' },
  volatile: { text: 'text-amber-400', bg: 'bg-amber-500/10', dot: 'bg-amber-400', stroke: '#fbbf24', fill: 'rgba(251,191,36,0.05)' },
};

const DIAL_CHANNELS = [
  { key: 'neLevel' as const, color: '#a78bfa', label: 'NE', role: 'Precision' },
  { key: 'daLevel' as const, color: '#22d3ee', label: 'DA', role: 'Competition' },
  { key: 'achLevel' as const, color: '#4ade80', label: 'ACh', role: 'Plasticity' },
  { key: 'serotoninLevel' as const, color: '#fb923c', label: '5-HT', role: 'Patience' },
];

// ---------------------------------------------------------------------------
// Shared components
// ---------------------------------------------------------------------------

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card p-4 ${className}`}>{children}</div>;
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10px] font-medium text-muted uppercase tracking-widest mb-3">
      {children}
    </h3>
  );
}

function Badge({ children, variant = 'default' }: { children: React.ReactNode; variant?: 'default' | 'success' | 'destructive' | 'warning' }) {
  const styles = {
    default: 'bg-zinc-800 text-zinc-300',
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    destructive: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border border-transparent ${styles[variant]}`}>
      {children}
    </span>
  );
}

function Btn({ children, onClick, disabled, variant = 'ghost', active }: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean;
  variant?: 'ghost' | 'primary' | 'destructive'; active?: boolean;
}) {
  const base = 'px-3 py-1.5 text-xs font-medium rounded-md border transition-all duration-150 disabled:opacity-30 disabled:pointer-events-none';
  const styles = {
    ghost: `${base} border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 ${active ? 'bg-zinc-800 text-zinc-200' : ''}`,
    primary: `${base} border-emerald-800 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20`,
    destructive: `${base} border-amber-800 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20`,
  };
  return <button onClick={onClick} disabled={disabled} className={styles[variant]}>{children}</button>;
}

function SegmentedControl({ options, value, onChange }: {
  options: { label: string; value: string }[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <div className="flex bg-zinc-900 rounded-md p-0.5 border border-zinc-800/50">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-2.5 py-1 text-xs font-medium rounded transition-all ${
            value === opt.value
              ? 'bg-zinc-800 text-zinc-100 shadow-sm'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function ProgressBar({ value, max = 1, color = 'bg-zinc-500', className = '' }: {
  value: number; max?: number; color?: string; className?: string;
}) {
  return (
    <div className={`h-1 bg-zinc-800/80 rounded-full overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${color}`}
        style={{ width: `${Math.min((value / max) * 100, 100)}%` }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export function App() {
  const {
    history, running, latest, step, start, stop, reset,
    speedIdx, setSpeedIdx, mode, switchMode, apiKey, setApiKey,
    oandaCreds, setOandaCreds, feedStatus, feedError, brokerError,
    events, saveSession, loadSession, clearSavedSession, hasSavedSession,
  } = useForexEngine();

  const [showKeyInput, setShowKeyInput] = useState(false);

  const recentTrades: (TradeRecord & { time: number })[] = [];
  for (let i = history.length - 1; i >= 0 && recentTrades.length < 8; i--) {
    const t = history[i].lastTrade;
    if (t) recentTrades.push({ ...t, time: history[i].tick.time });
  }

  return (
    <div className="min-h-screen">
      {/* ---- Header ---- */}
      <header className="sticky top-0 z-50 border-b border-zinc-800/60 backdrop-blur-md bg-[hsl(240,10%,3.9%)]/80">
        <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-semibold tracking-tight">
              Forex Micro-Adapter
            </h1>
            <div className="hidden md:flex items-center gap-1.5 text-[10px] text-zinc-600">
              <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800/50">Predictive Loop</span>
              <span className="text-zinc-700">+</span>
              <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800/50">Pandemonium</span>
              <span className="text-zinc-700">+</span>
              <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800/50">Dial</span>
              <span className="text-zinc-700">+</span>
              <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800/50">Observer</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SegmentedControl
              options={[
                { label: 'Simulated', value: 'simulated' },
                { label: 'Finnhub', value: 'live' },
                { label: 'OANDA', value: 'oanda' },
              ]}
              value={mode}
              onChange={(v) => {
                if (v === 'live' && !apiKey) { setShowKeyInput(true); }
                else if (v === 'oanda' && (!oandaCreds.apiToken || !oandaCreds.accountId)) { setShowKeyInput(true); switchMode(v as 'simulated' | 'live' | 'oanda'); }
                else { switchMode(v as 'simulated' | 'live' | 'oanda'); }
              }}
            />

            {(mode === 'live' || mode === 'oanda') && <FeedStatusBadge status={feedStatus} error={feedError} />}

            {mode === 'simulated' && (
              <SegmentedControl
                options={SPEEDS.map((s, i) => ({ label: s.label, value: String(i) }))}
                value={String(speedIdx)}
                onChange={(v) => setSpeedIdx(Number(v))}
              />
            )}

            <div className="w-px h-5 bg-zinc-800 mx-1" />

            {mode === 'simulated' && (
              <Btn onClick={step} disabled={running} variant="ghost">Step</Btn>
            )}
            <Btn
              onClick={running ? stop : start}
              disabled={(mode === 'live' && !apiKey) || (mode === 'oanda' && (!oandaCreds.apiToken || !oandaCreds.accountId))}
              variant={running ? 'destructive' : 'primary'}
            >
              {running ? 'Pause' : mode === 'live' || mode === 'oanda' ? 'Connect' : 'Start'}
            </Btn>
            <Btn onClick={reset} variant="ghost">Reset</Btn>

            <div className="w-px h-5 bg-zinc-800 mx-1" />

            <Btn onClick={saveSession} disabled={running || !latest} variant="ghost">Save</Btn>
            <Btn onClick={loadSession} disabled={running || !hasSavedSession} variant="ghost">Load</Btn>
            {hasSavedSession && (
              <Btn onClick={clearSavedSession} disabled={running} variant="ghost">Clear</Btn>
            )}
          </div>
        </div>

        {/* Finnhub API key input */}
        {mode === 'live' && (showKeyInput || !apiKey) && (
          <div className="max-w-[1200px] mx-auto px-6 pb-3 flex items-center gap-3">
            <span className="text-xs text-zinc-500">Finnhub API Key</span>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste your API key..."
              className="flex-1 max-w-sm h-8 px-3 text-xs bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
            />
            {apiKey && showKeyInput && (
              <Btn onClick={() => { setShowKeyInput(false); switchMode('live'); }} variant="primary">
                Connect
              </Btn>
            )}
          </div>
        )}

        {/* OANDA credentials input */}
        {mode === 'oanda' && (showKeyInput || !oandaCreds.apiToken || !oandaCreds.accountId) && (
          <div className="max-w-[1200px] mx-auto px-6 pb-3 space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-500 w-20">API Token</span>
              <input
                type="password"
                value={oandaCreds.apiToken}
                onChange={(e) => setOandaCreds(c => ({ ...c, apiToken: e.target.value }))}
                placeholder="OANDA v20 API token..."
                className="flex-1 max-w-sm h-8 px-3 text-xs bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-500 w-20">Account ID</span>
              <input
                type="text"
                value={oandaCreds.accountId}
                onChange={(e) => setOandaCreds(c => ({ ...c, accountId: e.target.value }))}
                placeholder="e.g. 101-004-12345678-001"
                className="flex-1 max-w-sm h-8 px-3 text-xs bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-500 w-20">Env</span>
              <SegmentedControl
                options={[{ label: 'Practice', value: 'practice' }, { label: 'Live', value: 'live' }]}
                value={oandaCreds.environment}
                onChange={(v) => setOandaCreds(c => ({ ...c, environment: v as 'practice' | 'live' }))}
              />
              <span className="text-xs text-zinc-500 ml-2">Units</span>
              <input
                type="number"
                value={oandaCreds.units}
                onChange={(e) => setOandaCreds(c => ({ ...c, units: Math.max(1, Number(e.target.value) || 1) }))}
                className="w-20 h-8 px-3 text-xs bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
              {oandaCreds.apiToken && oandaCreds.accountId && showKeyInput && (
                <Btn onClick={() => setShowKeyInput(false)} variant="primary">
                  Ready
                </Btn>
              )}
            </div>
          </div>
        )}

        {feedError && (
          <div className="max-w-[1200px] mx-auto px-6 pb-2 text-xs text-rose-400">{feedError}</div>
        )}
        {brokerError && (
          <div className="max-w-[1200px] mx-auto px-6 pb-2 text-xs text-amber-400">Broker: {brokerError}</div>
        )}
      </header>

      {/* ---- Main ---- */}
      <main className="max-w-[1200px] mx-auto px-6 py-5 space-y-4">
        {latest ? (
          <>
            <TickerBar snapshot={latest} tickCount={history.length} mode={mode} feedStatus={feedStatus} />
            <PriceChart history={history} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ErrorChart history={history} />
              <DialChart history={history} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <PositionPanel snapshot={latest} />
              <PnLPanel snapshot={latest} />
              <ObserverPanel snapshot={latest} />
              <TradeLog trades={recentTrades} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <EventLog events={events} />
              </div>
              <SessionSummary events={events} />
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-40">
            <div className="w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center mb-4">
              <span className="text-zinc-600 text-lg">~</span>
            </div>
            <p className="text-sm text-zinc-500">
              Press <kbd className="px-1.5 py-0.5 text-[10px] bg-zinc-900 border border-zinc-800 rounded text-zinc-300">Start</kbd> or{' '}
              <kbd className="px-1.5 py-0.5 text-[10px] bg-zinc-900 border border-zinc-800 rounded text-zinc-300">Step</kbd> to begin
            </p>
            {hasSavedSession && (
              <button
                onClick={loadSession}
                className="mt-4 text-xs text-zinc-500 hover:text-zinc-300 underline underline-offset-2 transition-colors"
              >
                Restore previous session (dial tuning + trade history)
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Feed status
// ---------------------------------------------------------------------------

function FeedStatusBadge({ status, error }: { status: FeedStatus; error: string | null }) {
  const cfg: Record<FeedStatus, { variant: 'default' | 'success' | 'destructive' | 'warning'; label: string; pulse?: boolean }> = {
    disconnected: { variant: 'default', label: 'Offline' },
    connecting: { variant: 'warning', label: 'Connecting', pulse: true },
    connected: { variant: 'success', label: 'Live', pulse: true },
    error: { variant: 'destructive', label: 'Error' },
  };
  const c = cfg[status];
  return (
    <Badge variant={c.variant}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.pulse ? 'animate-pulse' : ''} ${
        status === 'connected' ? 'bg-emerald-400' : status === 'connecting' ? 'bg-amber-400' : status === 'error' ? 'bg-rose-400' : 'bg-zinc-500'
      }`} />
      <span title={error ?? undefined}>{c.label}</span>
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Ticker bar
// ---------------------------------------------------------------------------

function TickerBar({ snapshot: s, tickCount, mode, feedStatus }: {
  snapshot: EngineSnapshot; tickCount: number; mode: string; feedStatus: FeedStatus;
}) {
  const rs = REGIME_STYLE[s.regime] ?? REGIME_STYLE['range-bound'];
  const unrealPips = s.position
    ? ((s.position.direction === 'long' ? s.tick.price - s.position.entryPrice : s.position.entryPrice - s.tick.price) / 0.0001)
    : null;

  return (
    <Card className="!p-3">
      <div className="flex items-center gap-5 text-xs flex-wrap">
        {mode === 'live' && feedStatus === 'connected' && (
          <Badge variant="success">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            LIVE
          </Badge>
        )}

        <div>
          <span className="text-zinc-500 text-[10px] block">
            {mode === 'live' ? 'EUR/USD' : 'Price'}
          </span>
          <span className="font-mono font-medium text-zinc-100">{s.tick.price.toFixed(5)}</span>
        </div>

        <div className="w-px h-6 bg-zinc-800" />

        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${rs.dot}`} />
          <span className={`font-medium ${rs.text}`}>{s.regime}</span>
          <span className="text-zinc-600 font-mono">{(s.regimeConfidence * 100).toFixed(0)}%</span>
        </div>

        <div className="w-px h-6 bg-zinc-800" />

        <div>
          <span className="text-zinc-500 text-[10px] block">Error</span>
          <span className={`font-mono ${s.error > s.errorThreshold ? 'text-rose-400' : 'text-zinc-300'}`}>
            {(s.error * 10000).toFixed(2)}
          </span>
          <span className="text-zinc-600 text-[10px]"> / {(s.errorThreshold * 10000).toFixed(2)} pips</span>
        </div>

        <div className="w-px h-6 bg-zinc-800" />

        {s.position ? (
          <div className="flex items-center gap-2">
            <Badge variant={s.position.direction === 'long' ? 'success' : 'destructive'}>
              {s.position.direction.toUpperCase()}
            </Badge>
            {unrealPips !== null && (
              <span className={`font-mono text-xs ${unrealPips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {unrealPips >= 0 ? '+' : ''}{unrealPips.toFixed(1)}p
              </span>
            )}
          </div>
        ) : (
          <span className="text-zinc-600 text-[10px] font-medium">FLAT</span>
        )}

        <div className="ml-auto flex items-center gap-3">
          <span className="text-zinc-600 font-mono text-[10px]">#{tickCount}</span>
          <div>
            <span className="text-zinc-500 text-[10px] block">P&L</span>
            <span className={`font-mono font-semibold ${s.totalPnlPips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {s.totalPnlPips >= 0 ? '+' : ''}{s.totalPnlPips.toFixed(1)}
            </span>
            <span className="text-zinc-600 text-[10px] ml-1">({s.tradeCount})</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Price Chart
// ---------------------------------------------------------------------------

function PriceChart({ history }: { history: EngineSnapshot[] }) {
  if (history.length < 2) return null;

  const W = 960; const H = 320;
  const PL = 56; const PR = 12; const PT = 20; const PB = 24;

  const prices = history.map((s) => s.tick.price);
  const preds = history.map((s) => s.prediction);
  const all = [...prices, ...preds];
  const mn = Math.min(...all); const mx = Math.max(...all);
  const rng = mx - mn || 0.0001;

  const xp = (i: number) => PL + (i / (history.length - 1)) * (W - PL - PR);
  const yp = (v: number) => H - PB - ((v - mn) / rng) * (H - PT - PB);

  // Regime bands
  const bands: { s: number; e: number; r: string }[] = [];
  let bs = 0; let br = history[0].regime;
  for (let i = 1; i < history.length; i++) {
    if (history[i].regime !== br) { bands.push({ s: bs, e: i, r: br }); bs = i; br = history[i].regime; }
  }
  bands.push({ s: bs, e: history.length - 1, r: br });

  // Price segments by regime
  const segs: { d: string; r: string }[] = [];
  for (const b of bands) {
    let d = '';
    for (let i = Math.max(b.s - 1, 0); i <= b.e; i++) {
      d += `${i === Math.max(b.s - 1, 0) ? 'M' : 'L'}${xp(i).toFixed(1)},${yp(history[i].tick.price).toFixed(1)} `;
    }
    segs.push({ d: d.trim(), r: b.r });
  }

  const predD = history.map((s, i) => `${i === 0 ? 'M' : 'L'}${xp(i).toFixed(1)},${yp(s.prediction).toFixed(1)}`).join(' ');

  // Markers
  const marks: { i: number; t: 'open' | 'close'; dir?: string }[] = [];
  for (let i = 1; i < history.length; i++) {
    if (!history[i - 1].position && history[i].position) marks.push({ i, t: 'open', dir: history[i].position!.direction });
    if (history[i - 1].position && !history[i].position) marks.push({ i, t: 'close' });
  }

  const yTicks = Array.from({ length: 6 }, (_, i) => mn + (rng * i) / 5);
  const last = history[history.length - 1];

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <CardTitle>EUR/USD</CardTitle>
        <div className="flex items-center gap-4 text-[10px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-[2px] bg-zinc-400 rounded" /> Price
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-[1px] bg-zinc-600 rounded" style={{ borderTop: '1px dashed' }} /> Prediction
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500/80" /> Long
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500/80" /> Short
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full border border-amber-500" /> Close
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="errorGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(251,113,133)" stopOpacity="0.08" />
            <stop offset="100%" stopColor="rgb(251,113,133)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Regime bands */}
        {bands.map((b, i) => (
          <rect key={i} x={xp(b.s)} y={PT} width={Math.max(xp(b.e) - xp(b.s), 1)} height={H - PT - PB}
            fill={REGIME_STYLE[b.r]?.fill ?? 'transparent'} />
        ))}

        {/* Grid */}
        {yTicks.map((v, i) => (
          <g key={i}>
            <line x1={PL} x2={W - PR} y1={yp(v)} y2={yp(v)} stroke="hsl(240,3.7%,15.9%)" strokeWidth="0.5" opacity="0.4" />
            <text x={PL - 8} y={yp(v) + 3} textAnchor="end" fill="hsl(240,5%,40%)" fontSize="8" fontFamily="'JetBrains Mono', monospace">
              {v.toFixed(5)}
            </text>
          </g>
        ))}

        {/* Error ribbon */}
        <path
          d={
            history.map((s, i) => `${i === 0 ? 'M' : 'L'}${xp(i).toFixed(1)},${yp(s.tick.price).toFixed(1)}`).join(' ') + ' ' +
            [...history].reverse().map((s, i) => `L${xp(history.length - 1 - i).toFixed(1)},${yp(s.prediction).toFixed(1)}`).join(' ') + ' Z'
          }
          fill="url(#errorGrad)"
        />

        {/* Prediction */}
        <path d={predD} fill="none" stroke="hsl(240,5%,35%)" strokeWidth="0.8" strokeDasharray="4 3" />

        {/* Price (regime colored) */}
        {segs.map((s, i) => (
          <path key={i} d={s.d} fill="none" stroke={REGIME_STYLE[s.r]?.stroke ?? '#71717a'} strokeWidth="1.5" strokeLinejoin="round" />
        ))}

        {/* Markers */}
        {marks.map((m, i) =>
          m.t === 'close' ? (
            <circle key={i} cx={xp(m.i)} cy={yp(history[m.i].tick.price)} r="3.5" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
          ) : (
            <g key={i}>
              <circle cx={xp(m.i)} cy={yp(history[m.i].tick.price)} r="3.5"
                fill={m.dir === 'long' ? '#22c55e' : '#f43f5e'} stroke="hsl(var(--background))" strokeWidth="1.5" />
              <text x={xp(m.i)} y={yp(history[m.i].tick.price) - 8} textAnchor="middle"
                fill={m.dir === 'long' ? '#22c55e' : '#f43f5e'} fontSize="7">{m.dir === 'long' ? '\u25B2' : '\u25BC'}</text>
            </g>
          )
        )}

        {/* Current price line */}
        <line x1={PL} x2={W - PR} y1={yp(last.tick.price)} y2={yp(last.tick.price)}
          stroke="hsl(0,0%,100%)" strokeWidth="0.3" strokeDasharray="2 6" opacity="0.15" />
        <circle cx={xp(history.length - 1)} cy={yp(last.tick.price)} r="2.5" fill="white" opacity="0.9" />

        {/* Price label */}
        <rect x={W - PR + 2} y={yp(last.tick.price) - 8} width="52" height="16" rx="3"
          fill="hsl(240,10%,8%)" stroke="hsl(240,3.7%,15.9%)" strokeWidth="0.5" />
        <text x={W - PR + 6} y={yp(last.tick.price) + 3} fill="hsl(0,0%,90%)" fontSize="8"
          fontFamily="'JetBrains Mono', monospace">{last.tick.price.toFixed(5)}</text>
      </svg>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Error Chart
// ---------------------------------------------------------------------------

function ErrorChart({ history }: { history: EngineSnapshot[] }) {
  if (history.length < 2) return null;

  const W = 480; const H = 110;
  const PL = 42; const PR = 8; const PT = 8; const PB = 8;

  const errs = history.map((s) => s.error * 10000);
  const thrs = history.map((s) => s.errorThreshold * 10000);
  const maxV = Math.max(...errs, ...thrs) * 1.2 || 1;

  const xp = (i: number) => PL + (i / (history.length - 1)) * (W - PL - PR);
  const yp = (v: number) => H - PB - (v / maxV) * (H - PT - PB);

  const errD = history.map((_, i) => `${i === 0 ? 'M' : 'L'}${xp(i).toFixed(1)},${yp(errs[i]).toFixed(1)}`).join(' ');
  const errFill = errD + ` L${xp(history.length - 1).toFixed(1)},${yp(0).toFixed(1)} L${xp(0).toFixed(1)},${yp(0).toFixed(1)} Z`;
  const thrD = history.map((_, i) => `${i === 0 ? 'M' : 'L'}${xp(i).toFixed(1)},${yp(thrs[i]).toFixed(1)}`).join(' ');

  return (
    <Card>
      <div className="flex items-center justify-between mb-2">
        <CardTitle>Prediction Error</CardTitle>
        <div className="flex gap-3 text-[10px] text-zinc-600">
          <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-rose-400 rounded" /> Error</span>
          <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-amber-400/50 rounded" /> Threshold</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <path d={errFill} fill="rgba(251,113,133,0.06)" />
        <path d={errD} fill="none" stroke="#fb7185" strokeWidth="1" opacity="0.7" />
        <path d={thrD} fill="none" stroke="#fbbf24" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.4" />
        {[0, 0.5, 1].map((f) => (
          <text key={f} x={PL - 4} y={yp(maxV * f) + 3} textAnchor="end" fill="hsl(240,5%,35%)" fontSize="7"
            fontFamily="'JetBrains Mono', monospace">{(maxV * f).toFixed(1)}</text>
        ))}
      </svg>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Dial Chart
// ---------------------------------------------------------------------------

function DialChart({ history }: { history: EngineSnapshot[] }) {
  if (history.length < 2) return null;

  const W = 480; const H = 130;
  const PL = 42; const PR = 8; const PT = 8; const PB = 8;

  const xp = (i: number) => PL + (i / (history.length - 1)) * (W - PL - PR);
  const yp = (v: number) => H - PB - v * (H - PT - PB);

  const last = history[history.length - 1];

  const paths = DIAL_CHANNELS.map((ch) => ({
    ...ch,
    d: history.map((s, i) => `${i === 0 ? 'M' : 'L'}${xp(i).toFixed(1)},${yp(s[ch.key]).toFixed(1)}`).join(' '),
  }));

  return (
    <Card>
      <div className="flex items-center justify-between mb-2">
        <CardTitle>Neuromodulatory Dial</CardTitle>
        <span className="text-[10px] text-zinc-700">phasic + observer tonic</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={yp(v)} y2={yp(v)} stroke="hsl(240,3.7%,15.9%)" strokeWidth="0.5" opacity="0.3" />
            <text x={PL - 4} y={yp(v) + 3} textAnchor="end" fill="hsl(240,5%,35%)" fontSize="7"
              fontFamily="'JetBrains Mono', monospace">{v.toFixed(1)}</text>
          </g>
        ))}
        {paths.map((p) => (
          <path key={p.key} d={p.d} fill="none" stroke={p.color} strokeWidth="1.2" opacity="0.65" />
        ))}
        {paths.map((p) => (
          <circle key={`d-${p.key}`} cx={xp(history.length - 1)} cy={yp(last[p.key])} r="2.5" fill={p.color} opacity="0.9" />
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2">
        {DIAL_CHANNELS.map((ch) => (
          <div key={ch.key} className="flex items-center gap-1.5 text-[10px]">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ch.color, opacity: 0.8 }} />
            <span className="text-zinc-500 font-medium">{ch.label}</span>
            <span className="font-mono" style={{ color: ch.color }}>{last[ch.key].toFixed(2)}</span>
            <span className="text-zinc-700">{ch.role}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Position Panel
// ---------------------------------------------------------------------------

function PositionPanel({ snapshot: s }: { snapshot: EngineSnapshot }) {
  const unrealPips = s.position
    ? (s.position.direction === 'long' ? s.tick.price - s.position.entryPrice : s.position.entryPrice - s.tick.price) / 0.0001
    : null;

  return (
    <Card>
      <CardTitle>Position</CardTitle>
      {s.position ? (
        <>
          <div className="flex items-baseline gap-2 mb-3">
            <Badge variant={s.position.direction === 'long' ? 'success' : 'destructive'}>
              {s.position.direction.toUpperCase()}
            </Badge>
            <span className="text-xs text-zinc-500 font-mono">
              @ {s.position.entryPrice.toFixed(5)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-zinc-500">Unrealized</span>
            <span className={`font-mono font-medium ${unrealPips !== null && unrealPips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {unrealPips !== null ? `${unrealPips >= 0 ? '+' : ''}${unrealPips.toFixed(1)} pips` : '--'}
            </span>
          </div>
          <ProgressBar
            value={Math.abs(unrealPips ?? 0)}
            max={15}
            color={unrealPips !== null && unrealPips >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}
          />
          <div className="flex justify-between text-[10px] text-zinc-700 mt-1">
            <span>SL -10</span>
            <span>TP +15</span>
          </div>
        </>
      ) : (
        <p className="text-zinc-600 text-xs">No open position</p>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// P&L Panel
// ---------------------------------------------------------------------------

function PnLPanel({ snapshot: s }: { snapshot: EngineSnapshot }) {
  return (
    <Card>
      <CardTitle>Performance</CardTitle>
      <div className="flex items-baseline gap-1.5 mb-3">
        <span className={`text-2xl font-semibold font-mono tabular-nums ${s.totalPnlPips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          {s.totalPnlPips >= 0 ? '+' : ''}{s.totalPnlPips.toFixed(1)}
        </span>
        <span className="text-xs text-zinc-500">pips</span>
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-zinc-500">Trades</span>
          <span className="text-zinc-300 font-mono">{s.tradeCount}</span>
        </div>
        {s.tradeCount > 0 && (
          <div className="flex justify-between">
            <span className="text-zinc-500">Avg P&L</span>
            <span className={`font-mono ${s.totalPnlPips / s.tradeCount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {(s.totalPnlPips / s.tradeCount).toFixed(1)} pips
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Observer Panel
// ---------------------------------------------------------------------------

function ObserverPanel({ snapshot: s }: { snapshot: EngineSnapshot }) {
  const m = s.observerMetrics;

  return (
    <Card>
      <CardTitle>Observer</CardTitle>
      {m ? (
        <div className="space-y-2.5">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-zinc-500">Claimed</span>
              <span className="text-zinc-400 font-mono">{(m.claimedPerformance * 100).toFixed(0)}%</span>
            </div>
            <ProgressBar value={m.claimedPerformance} color="bg-blue-500/70" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-zinc-500">Win Rate</span>
              <span className="text-zinc-400 font-mono">{(m.actualWinRate * 100).toFixed(0)}%</span>
            </div>
            <ProgressBar value={m.actualWinRate} color={m.actualWinRate >= 0.5 ? 'bg-emerald-500/70' : 'bg-rose-500/70'} />
          </div>
          <div className="pt-1 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-600">Divergence</span>
              <span className={`font-mono ${m.divergence > 0.2 ? 'text-amber-400' : 'text-zinc-400'}`}>
                {m.divergence.toFixed(3)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Error trend</span>
              <span className={`font-mono ${m.errorTrend > 1.2 ? 'text-rose-400' : m.errorTrend < 0.8 ? 'text-emerald-400' : 'text-zinc-400'}`}>
                {m.errorTrend > 1.05 ? '\u2191' : m.errorTrend < 0.95 ? '\u2193' : '\u2192'} {m.errorTrend.toFixed(2)}x
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Trade freq</span>
              <span className="text-zinc-400 font-mono">{(m.tradeFrequency * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-zinc-600 text-xs">Collecting data...</p>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Trade Log
// ---------------------------------------------------------------------------

function TradeLog({ trades }: { trades: (TradeRecord & { time: number })[] }) {
  return (
    <Card>
      <CardTitle>Recent Trades</CardTitle>
      {trades.length === 0 ? (
        <p className="text-zinc-600 text-xs">No trades yet</p>
      ) : (
        <div className="space-y-0.5 max-h-[140px] overflow-y-auto">
          {trades.map((t, i) => (
            <div key={i} className="flex items-center gap-2 text-xs py-1 border-b border-zinc-800/30 last:border-0">
              <span className="text-zinc-600 font-mono w-8">#{t.time}</span>
              <Badge variant={t.direction === 'long' ? 'success' : 'destructive'}>
                {t.direction === 'long' ? 'L' : 'S'}
              </Badge>
              <span className={`font-mono tabular-nums ml-auto ${t.pnlPips >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {t.pnlPips >= 0 ? '+' : ''}{t.pnlPips.toFixed(1)}p
              </span>
              <span className="text-zinc-700 text-[10px] w-16 text-right truncate">{t.reason}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Event Log
// ---------------------------------------------------------------------------

const EVENT_ICONS: Record<DiagnosticEvent['kind'], string> = {
  'regime-change': '\u25C6',
  'trade-open': '\u25B6',
  'trade-close': '\u25A0',
  'observer-eval': '\u25CE',
};

const EVENT_COLORS: Record<DiagnosticEvent['kind'], string> = {
  'regime-change': 'text-blue-400',
  'trade-open': 'text-emerald-400',
  'trade-close': 'text-amber-400',
  'observer-eval': 'text-purple-400',
};

type EventFilter = DiagnosticEvent['kind'] | 'all';

function formatEvent(e: DiagnosticEvent): string {
  switch (e.kind) {
    case 'regime-change':
      return `${e.from} → ${e.to}  confidence ${(e.confidence * 100).toFixed(0)}%`;
    case 'trade-open':
      return `${e.direction.toUpperCase()} @ ${e.price.toFixed(5)}  err=${(e.error * 1e4).toFixed(1)} thr=${(e.threshold * 1e4).toFixed(1)}  ${e.regime}`;
    case 'trade-close':
      return `${e.direction.toUpperCase()} ${e.pnlPips >= 0 ? '+' : ''}${e.pnlPips.toFixed(1)}p  ${e.reason}  held ${e.holdTicks}t`;
    case 'observer-eval':
      return `claimed=${(e.claimed * 100).toFixed(0)}% actual=${(e.actual * 100).toFixed(0)}% div=${e.divergence.toFixed(3)}${e.signals.length ? '  ' + e.signals.join(', ') : ''}`;
  }
}

function EventLog({ events }: { events: DiagnosticEvent[] }) {
  const [filter, setFilter] = useState<EventFilter>('all');
  const filtered = filter === 'all' ? events : events.filter((e) => e.kind === filter);
  const visible = filtered.slice(-50).reverse();

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <CardTitle>Event Log</CardTitle>
        <div className="flex gap-1">
          {(['all', 'regime-change', 'trade-open', 'trade-close', 'observer-eval'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2 py-0.5 text-[10px] rounded transition-colors ${
                filter === f ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-600 hover:text-zinc-400'
              }`}
            >
              {f === 'all' ? 'All' : f === 'regime-change' ? 'Regime' : f === 'trade-open' ? 'Open' : f === 'trade-close' ? 'Close' : 'Observer'}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="text-zinc-600 text-xs">No events yet</p>
      ) : (
        <div className="space-y-0 max-h-[220px] overflow-y-auto font-mono text-xs">
          {visible.map((e, i) => (
            <div key={i} className="flex items-start gap-2 py-1 border-b border-zinc-800/30 last:border-0">
              <span className="text-zinc-600 w-8 shrink-0 tabular-nums text-right">#{e.tick}</span>
              <span className={`shrink-0 ${EVENT_COLORS[e.kind]}`}>{EVENT_ICONS[e.kind]}</span>
              <span className="text-zinc-400 break-all">{formatEvent(e)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="mt-2 text-[10px] text-zinc-700">
        {filtered.length} event{filtered.length !== 1 ? 's' : ''} total
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Session Summary
// ---------------------------------------------------------------------------

function SessionSummary({ events }: { events: DiagnosticEvent[] }) {
  const stats = useMemo(() => {
    const closes = events.filter((e) => e.kind === 'trade-close') as Extract<DiagnosticEvent, { kind: 'trade-close' }>[];
    const regimeChanges = events.filter((e) => e.kind === 'regime-change').length;
    const observerEvals = events.filter((e) => e.kind === 'observer-eval') as Extract<DiagnosticEvent, { kind: 'observer-eval' }>[];

    const wins = closes.filter((t) => t.pnlPips > 0);
    const losses = closes.filter((t) => t.pnlPips <= 0);
    const winRate = closes.length > 0 ? wins.length / closes.length : 0;
    const avgPnl = closes.length > 0 ? closes.reduce((s, t) => s + t.pnlPips, 0) / closes.length : 0;
    const avgHold = closes.length > 0 ? closes.reduce((s, t) => s + t.holdTicks, 0) / closes.length : 0;
    const avgWin = wins.length > 0 ? wins.reduce((s, t) => s + t.pnlPips, 0) / wins.length : 0;
    const avgLoss = losses.length > 0 ? losses.reduce((s, t) => s + t.pnlPips, 0) / losses.length : 0;

    // P&L by regime
    const byRegime: Record<string, { pnl: number; count: number }> = {};
    for (const t of closes) {
      if (!byRegime[t.regime]) byRegime[t.regime] = { pnl: 0, count: 0 };
      byRegime[t.regime].pnl += t.pnlPips;
      byRegime[t.regime].count++;
    }

    // P&L by close reason
    const byReason: Record<string, { pnl: number; count: number }> = {};
    for (const t of closes) {
      if (!byReason[t.reason]) byReason[t.reason] = { pnl: 0, count: 0 };
      byReason[t.reason].pnl += t.pnlPips;
      byReason[t.reason].count++;
    }

    // Observer signal count
    const signalCount = observerEvals.reduce((s, e) => s + e.signals.length, 0);

    return { closes, winRate, avgPnl, avgHold, avgWin, avgLoss, regimeChanges, byRegime, byReason, observerEvals: observerEvals.length, signalCount };
  }, [events]);

  return (
    <Card>
      <CardTitle>Session Summary</CardTitle>
      {stats.closes.length === 0 ? (
        <p className="text-zinc-600 text-xs">No closed trades yet</p>
      ) : (
        <div className="space-y-3">
          {/* Core stats */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-500">Win Rate</span>
              <span className={`font-mono ${stats.winRate >= 0.5 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {(stats.winRate * 100).toFixed(0)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Avg P&L</span>
              <span className={`font-mono ${stats.avgPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stats.avgPnl >= 0 ? '+' : ''}{stats.avgPnl.toFixed(1)}p
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Avg Win / Loss</span>
              <span className="font-mono text-zinc-300">
                <span className="text-emerald-400">+{stats.avgWin.toFixed(1)}</span>
                {' / '}
                <span className="text-rose-400">{stats.avgLoss.toFixed(1)}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Avg Hold</span>
              <span className="font-mono text-zinc-300">{stats.avgHold.toFixed(0)} ticks</span>
            </div>
          </div>

          {/* By regime */}
          <div>
            <div className="text-[10px] text-zinc-600 uppercase tracking-wider mb-1">By Regime</div>
            <div className="space-y-1">
              {Object.entries(stats.byRegime).map(([regime, { pnl, count }]) => {
                const rs = REGIME_STYLE[regime];
                return (
                  <div key={regime} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${rs?.dot ?? 'bg-zinc-500'}`} />
                      <span className={rs?.text ?? 'text-zinc-400'}>{regime}</span>
                      <span className="text-zinc-700">({count})</span>
                    </span>
                    <span className={`font-mono ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {pnl >= 0 ? '+' : ''}{pnl.toFixed(1)}p
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* By close reason */}
          <div>
            <div className="text-[10px] text-zinc-600 uppercase tracking-wider mb-1">By Reason</div>
            <div className="space-y-1">
              {Object.entries(stats.byReason).map(([reason, { pnl, count }]) => (
                <div key={reason} className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">
                    {reason} <span className="text-zinc-700">({count})</span>
                  </span>
                  <span className={`font-mono ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {pnl >= 0 ? '+' : ''}{pnl.toFixed(1)}p
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Meta */}
          <div className="pt-1 border-t border-zinc-800/50 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-600">Regime changes</span>
              <span className="font-mono text-zinc-400">{stats.regimeChanges}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Observer evals</span>
              <span className="font-mono text-zinc-400">{stats.observerEvals}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Tonic signals</span>
              <span className="font-mono text-zinc-400">{stats.signalCount}</span>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

export default App;
