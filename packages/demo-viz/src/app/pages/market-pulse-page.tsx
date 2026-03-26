import { useState, useCallback } from 'react';
import { useMarketPulse, type TradeRecord } from '../hooks/use-market-pulse';
import { PipelineFlow } from '../components/cognitive-loop/pipeline-flow';
import { SignalBusViz } from '../components/cognitive-loop/signal-bus-viz';

export function MarketPulsePage() {
  const [apiKey, setApiKey] = useState(
    () => (import.meta as unknown as Record<string, Record<string, string>>).env?.VITE_FINNHUB_API_KEY ?? '',
  );
  const [symbol, setSymbol] = useState('OANDA:EUR_USD');
  const { traces, connected, error, latestPrice, tickCount, trader, start, stop, downloadLog } =
    useMarketPulse(200);

  const [selectedTick, setSelectedTick] = useState<number | null>(null);

  const handleStart = useCallback(() => {
    if (apiKey.trim()) start(apiKey, symbol);
  }, [apiKey, symbol, start]);

  // Show latest trace by default, or selected tick
  const viewIndex = selectedTick !== null
    ? Math.min(selectedTick, traces.length - 1)
    : traces.length - 1;
  const trace = traces[viewIndex] ?? null;

  // Price history for sparkline
  const priceHistory = traces.map((t) => t.percept);
  const priceMin = priceHistory.length ? Math.min(...priceHistory) : 0;
  const priceMax = priceHistory.length ? Math.max(...priceHistory) : 1;
  const priceRange = priceMax - priceMin || 1;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-border-subtle px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-text-primary">
                Market Pulse
              </h2>
              {connected && (
                <span className="text-xs font-mono px-2 py-1 rounded-full bg-axon-700/20 text-axon-300 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-axon-400 animate-pulse" />
                  LIVE
                </span>
              )}
              {!connected && traces.length === 0 && (
                <span className="text-xs font-mono px-2 py-1 rounded-full bg-surface-overlay text-text-muted">
                  OFFLINE
                </span>
              )}
            </div>
            <p className="text-sm text-text-secondary mt-1">
              Live market data flowing through the 11-stage cognitive pipeline. Each trade tick = one cognitive cycle.
            </p>
          </div>

          {latestPrice !== null && (
            <div className="text-right">
              <div className="text-2xl font-mono text-text-primary">
                {latestPrice.toFixed(5)}
              </div>
              <div className="text-xs text-text-muted">
                {tickCount} ticks | {symbol}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Connection panel (when not connected) */}
      {!connected && traces.length === 0 && (
        <div className="p-6">
          <div className="max-w-md mx-auto space-y-4">
            <div>
              <label className="block text-xs text-text-muted mb-1">
                Finnhub API Key
              </label>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="your-api-key"
                className="w-full bg-surface-raised border border-border-subtle rounded px-3 py-2 text-sm font-mono text-text-primary placeholder:text-text-muted/50 focus:outline-none focus:border-neural-500"
              />
            </div>
            <div>
              <label className="block text-xs text-text-muted mb-1">
                Symbol
              </label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full bg-surface-raised border border-border-subtle rounded px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-neural-500"
              >
                <option value="OANDA:EUR_USD">EUR/USD</option>
                <option value="OANDA:GBP_USD">GBP/USD</option>
                <option value="OANDA:USD_JPY">USD/JPY</option>
                <option value="BINANCE:BTCUSDT">BTC/USDT</option>
                <option value="BINANCE:ETHUSDT">ETH/USDT</option>
              </select>
            </div>
            <button
              onClick={handleStart}
              disabled={!apiKey.trim()}
              className="w-full py-2.5 rounded bg-neural-600 hover:bg-neural-500 text-white text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Connect to Finnhub
            </button>
            {error && (
              <p className="text-xs text-synapse-400">{error}</p>
            )}
          </div>
        </div>
      )}

      {/* Live dashboard */}
      {(connected || traces.length > 0) && (
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
            {/* Price sparkline */}
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-text-secondary">
                  Price History
                </h3>
                {connected && (
                  <button
                    onClick={stop}
                    className="text-xs px-3 py-1 rounded bg-synapse-700/20 text-synapse-300 hover:bg-synapse-700/30 transition-colors"
                  >
                    Disconnect
                  </button>
                )}
              </div>
              <div className="h-16 bg-surface-raised rounded-lg border border-border-subtle overflow-hidden flex items-end px-1">
                {priceHistory.map((p, i) => {
                  const h = ((p - priceMin) / priceRange) * 100;
                  const isSelected = i === viewIndex;
                  return (
                    <div
                      key={i}
                      className={`flex-shrink-0 cursor-pointer transition-colors ${
                        isSelected ? 'bg-neural-400' : 'bg-neural-700/50 hover:bg-neural-600/50'
                      }`}
                      style={{
                        width: `${Math.max(100 / Math.max(priceHistory.length, 1), 1)}%`,
                        height: `${Math.max(h, 2)}%`,
                        minWidth: '1px',
                      }}
                      onClick={() => setSelectedTick(i)}
                    />
                  );
                })}
              </div>
            </div>

            {/* Pipeline flow */}
            {trace && (
              <>
                <div className="lg:col-span-2">
                  <div className="flex items-center gap-2 mb-4">
                    <h3 className="text-sm font-medium text-text-secondary">Pipeline</h3>
                    <span className="text-xs font-mono text-text-muted">
                      tick {trace.tickNumber} | price {trace.percept.toFixed(5)}
                    </span>
                    {selectedTick !== null && (
                      <button
                        onClick={() => setSelectedTick(null)}
                        className="text-xs px-2 py-0.5 rounded bg-surface-overlay text-text-muted hover:text-text-primary transition-colors"
                      >
                        back to live
                      </button>
                    )}
                  </div>
                  <PipelineFlow trace={trace} />
                </div>

                <div className="space-y-6">
                  {/* Tick stats */}
                  <div>
                    <h3 className="text-sm font-medium text-text-secondary mb-3">Tick Stats</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <Stat label="Percept" value={trace.percept.toFixed(5)} />
                      <Stat label="Action" value={typeof trace.action === 'number' ? trace.action.toFixed(5) : String(trace.action)} />
                      <Stat label="Prediction" value={trace.prediction !== null ? (trace.prediction as number).toFixed(5) : '—'} />
                      <Stat
                        label="Pred Error"
                        value={
                          trace.predictionErrors?.length
                            ? (trace.predictionErrors as number[])[0].toFixed(6)
                            : '—'
                        }
                      />
                      <Stat label="Salience" value={trace.appraisal?.salience.toFixed(3) ?? '—'} />
                      <Stat label="Broadcast" value={trace.broadcast ? 'YES' : 'no'} />
                    </div>
                  </div>

                  {/* Signal bus */}
                  <SignalBusViz signals={trace.signals} />
                </div>
              </>
            )}

            {/* Paper Trading Dashboard */}
            <div className="lg:col-span-3 border-t border-border-subtle pt-6">
              <div className="flex items-center gap-3 mb-4">
                <h3 className="text-sm font-medium text-text-secondary">Paper Trading</h3>
                <div className="flex gap-1.5 ml-auto">
                  <button
                    onClick={() => downloadLog('csv')}
                    className="text-xs px-2.5 py-1 rounded bg-surface-overlay text-text-muted hover:text-text-primary transition-colors"
                  >
                    CSV
                  </button>
                  <button
                    onClick={() => downloadLog('json')}
                    className="text-xs px-2.5 py-1 rounded bg-surface-overlay text-text-muted hover:text-text-primary transition-colors"
                  >
                    JSON
                  </button>
                </div>
                {trader.position && (
                  <span className={`text-xs font-mono px-2 py-1 rounded-full ${
                    trader.position.direction === 'long'
                      ? 'bg-axon-700/20 text-axon-300'
                      : 'bg-synapse-700/20 text-synapse-300'
                  }`}>
                    {trader.position.direction.toUpperCase()} @ {trader.position.entryPrice.toFixed(5)}
                  </span>
                )}
                {!trader.position && (
                  <span className="text-xs font-mono px-2 py-1 rounded-full bg-surface-overlay text-text-muted">
                    FLAT
                  </span>
                )}
              </div>

              {/* PnL stats */}
              <div className="grid grid-cols-4 gap-3 mb-4">
                <Stat
                  label="Total PnL"
                  value={`${trader.totalPnlDelta >= 0 ? '+' : ''}$${trader.totalPnlDelta.toFixed(2)}`}
                  color={trader.totalPnlDelta >= 0 ? 'text-axon-400' : 'text-synapse-400'}
                />
                <Stat label="Trades" value={`${trader.trades.length}`} />
                <Stat label="Win Rate" value={`${(trader.winRate * 100).toFixed(0)}%`} />
                <Stat
                  label="Unrealized"
                  value={
                    trader.position && latestPrice
                      ? `${(() => {
                          const delta = trader.position.direction === 'long'
                            ? latestPrice - trader.position.entryPrice
                            : trader.position.entryPrice - latestPrice;
                          return `${delta >= 0 ? '+' : ''}$${delta.toFixed(2)}`;
                        })()}`
                      : '—'
                  }
                />
              </div>

              {/* Trade log */}
              {trader.trades.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border-subtle">
                        <th className="text-left py-2 px-2 text-text-muted font-medium">#</th>
                        <th className="text-left py-2 px-2 text-text-muted font-medium">Dir</th>
                        <th className="text-right py-2 px-2 text-text-muted font-medium">Entry</th>
                        <th className="text-right py-2 px-2 text-text-muted font-medium">Exit</th>
                        <th className="text-right py-2 px-2 text-text-muted font-medium">PnL</th>
                        <th className="text-right py-2 px-2 text-text-muted font-medium">Hold</th>
                        <th className="text-left py-2 px-2 text-text-muted font-medium">Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trader.trades.slice(-10).reverse().map((t, i) => (
                        <TradeRow key={trader.trades.length - i} trade={t} index={trader.trades.length - i} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-surface-raised rounded-lg px-3 py-2">
      <div className="text-xs text-text-muted">{label}</div>
      <div className={`text-sm font-mono truncate ${color ?? 'text-text-primary'}`}>{value}</div>
    </div>
  );
}

function TradeRow({ trade, index }: { trade: TradeRecord; index: number }) {
  const pnlColor = trade.pnlDelta >= 0 ? 'text-axon-400' : 'text-synapse-400';
  const reasonColor: Record<string, string> = {
    'take-profit': 'text-axon-400',
    'stop-loss': 'text-synapse-400',
    'signal-flip': 'text-neural-400',
  };

  return (
    <tr className="border-b border-border-subtle/50">
      <td className="py-1.5 px-2 font-mono text-text-muted">{index}</td>
      <td className={`py-1.5 px-2 font-mono ${trade.direction === 'long' ? 'text-axon-400' : 'text-synapse-400'}`}>
        {trade.direction === 'long' ? 'L' : 'S'}
      </td>
      <td className="py-1.5 px-2 font-mono text-text-secondary text-right">{trade.entryPrice.toFixed(5)}</td>
      <td className="py-1.5 px-2 font-mono text-text-secondary text-right">{trade.exitPrice.toFixed(5)}</td>
      <td className={`py-1.5 px-2 font-mono text-right ${pnlColor}`}>
        {trade.pnlDelta >= 0 ? '+' : ''}${trade.pnlDelta.toFixed(2)}
      </td>
      <td className="py-1.5 px-2 font-mono text-text-muted text-right">{trade.holdTicks}t</td>
      <td className={`py-1.5 px-2 ${reasonColor[trade.reason] ?? 'text-text-muted'}`}>{trade.reason}</td>
    </tr>
  );
}
