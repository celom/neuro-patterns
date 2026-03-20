import type { TickTrace } from '@neuro-patterns/cognitive-loop';
import type { SensorReading } from '../../domain/types';

interface Props {
  traces: TickTrace<SensorReading>[];
}

const CHART_WIDTH = 800;
const CHART_HEIGHT = 260;
const PAD = { top: 16, right: 16, bottom: 24, left: 52 };
const W = CHART_WIDTH - PAD.left - PAD.right;
const H = CHART_HEIGHT - PAD.top - PAD.bottom;

export function SignalChart({ traces }: Props) {
  if (traces.length < 2) {
    return (
      <div className="p-5" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <div className="panel-header mb-4">Signal Trace</div>
        <div
          className="flex items-center justify-center font-data text-xs"
          style={{ height: CHART_HEIGHT, color: 'var(--text-dim)' }}
        >
          AWAITING TELEMETRY...
        </div>
      </div>
    );
  }

  const actuals = traces.map((t) => t.percept.value);
  const predictions = traces.map((t) => t.prediction?.value ?? NaN);

  const validValues = [...actuals, ...predictions].filter((v) => !Number.isNaN(v));
  const yMin = Math.min(...validValues) - 5;
  const yMax = Math.max(...validValues) + 5;
  const yRange = yMax - yMin || 1;

  const xScale = (i: number) => PAD.left + (i / (traces.length - 1)) * W;
  const yScale = (v: number) => PAD.top + H - ((v - yMin) / yRange) * H;

  function buildPath(values: number[]): string {
    const pts = values
      .map((v, i) => (!Number.isNaN(v) ? `${xScale(i)},${yScale(v)}` : null))
      .filter(Boolean);
    return pts.length > 1 ? `M${pts.join('L')}` : '';
  }

  function buildAreaPath(values: number[]): string {
    const validPts = values
      .map((v, i) => (!Number.isNaN(v) ? { x: xScale(i), y: yScale(v) } : null))
      .filter(Boolean) as { x: number; y: number }[];
    if (validPts.length < 2) return '';
    const bottom = PAD.top + H;
    const first = validPts[0];
    const last = validPts[validPts.length - 1];
    return `M${first.x},${bottom}L${validPts.map((p) => `${p.x},${p.y}`).join('L')}L${last.x},${bottom}Z`;
  }

  // Anomaly markers
  const anomalies = traces
    .map((t, i) => {
      const selected = t.competitionTrace?.selected;
      if (!selected || selected.length === 0) return null;
      const winner = selected[0];
      if (winner.strength >= 0.5 || Number.isNaN(t.percept.value)) return null;
      return { x: xScale(i), y: yScale(t.percept.value), tick: t.tickNumber };
    })
    .filter(Boolean) as { x: number; y: number; tick: number }[];

  // Latest point (for pulsing cursor)
  const lastIdx = actuals.length - 1;
  const lastVal = actuals[lastIdx];
  const lastValid = !Number.isNaN(lastVal);
  const lastX = xScale(lastIdx);
  const lastY = lastValid ? yScale(lastVal) : 0;

  // Grid
  const yTickCount = 6;
  const yTicks = Array.from({ length: yTickCount }, (_, i) => {
    const v = yMin + (yRange * i) / (yTickCount - 1);
    return { value: v, y: yScale(v) };
  });

  const xTickCount = 8;
  const xTicks = Array.from({ length: xTickCount }, (_, i) => {
    const idx = Math.round((i / (xTickCount - 1)) * (traces.length - 1));
    return { tick: traces[idx]?.tickNumber ?? 0, x: xScale(idx) };
  });

  return (
    <div className="px-5 pt-4 pb-3" style={{ borderBottom: '1px solid var(--border-dim)' }}>
      <div className="flex items-center justify-between mb-3">
        <div className="panel-header">Signal Trace</div>
        <div className="flex items-center gap-5 font-data text-[10px]" style={{ color: 'var(--text-dim)' }}>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-5 h-px" style={{ background: 'var(--phosphor)', boxShadow: 'var(--glow-sm)' }} />
            ACTUAL
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-5 h-px" style={{ background: 'var(--teal)', opacity: 0.6, borderTop: '1px dashed var(--teal)' }} />
            PREDICTED
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: 'var(--danger)', boxShadow: '0 0 4px rgba(255,71,87,0.5)' }} />
            ANOMALY
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="w-full" style={{ maxHeight: 280 }}>
        <defs>
          {/* Phosphor glow filter */}
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Signal area gradient */}
          <linearGradient id="signalFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--phosphor)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--phosphor)" stopOpacity="0" />
          </linearGradient>

          {/* Anomaly pulse */}
          <radialGradient id="anomalyGlow">
            <stop offset="0%" stopColor="var(--danger)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="var(--danger)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Background */}
        <rect x={PAD.left} y={PAD.top} width={W} height={H} fill="rgba(0,0,0,0.3)" rx="2" />

        {/* Grid lines */}
        {yTicks.map(({ value, y }) => (
          <g key={`y-${value}`}>
            <line x1={PAD.left} y1={y} x2={PAD.left + W} y2={y} stroke="var(--text-faint)" strokeWidth={0.5} />
            <text x={PAD.left - 8} y={y + 3} textAnchor="end" fill="var(--text-dim)" fontSize={9} fontFamily="var(--font-data)">
              {value.toFixed(0)}
            </text>
          </g>
        ))}

        {xTicks.map(({ tick, x }) => (
          <g key={`x-${tick}`}>
            <line x1={x} y1={PAD.top} x2={x} y2={PAD.top + H} stroke="var(--text-faint)" strokeWidth={0.5} strokeDasharray="2,4" />
            <text x={x} y={CHART_HEIGHT - 6} textAnchor="middle" fill="var(--text-dim)" fontSize={8} fontFamily="var(--font-data)">
              {tick}
            </text>
          </g>
        ))}

        {/* Signal area fill */}
        <path d={buildAreaPath(actuals)} fill="url(#signalFill)" />

        {/* Prediction path */}
        <path
          d={buildPath(predictions)}
          fill="none"
          stroke="var(--teal)"
          strokeWidth={1}
          strokeDasharray="6,4"
          opacity={0.5}
        />

        {/* Actual signal path (with glow) */}
        <path
          d={buildPath(actuals)}
          fill="none"
          stroke="var(--phosphor)"
          strokeWidth={1.5}
          filter="url(#glow)"
          opacity={0.9}
        />

        {/* Anomaly markers */}
        {anomalies.map((a) => (
          <g key={a.tick}>
            <circle cx={a.x} cy={a.y} r={8} fill="url(#anomalyGlow)" />
            <circle cx={a.x} cy={a.y} r={3} fill="var(--danger)" opacity={0.9} />
          </g>
        ))}

        {/* Pulsing cursor on latest point */}
        {lastValid && (
          <g>
            <circle cx={lastX} cy={lastY} r={6} fill="var(--phosphor)" opacity={0.15} className="animate-pulse-glow" />
            <circle cx={lastX} cy={lastY} r={2.5} fill="var(--phosphor)" style={{ filter: 'drop-shadow(0 0 3px var(--phosphor))' }} />
          </g>
        )}

        {/* Border frame */}
        <rect x={PAD.left} y={PAD.top} width={W} height={H} fill="none" stroke="var(--border-glow)" strokeWidth={1} rx="2" />
      </svg>
    </div>
  );
}
