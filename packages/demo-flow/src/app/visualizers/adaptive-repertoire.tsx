import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Member {
  id: string;
  weight: number;
  bias: number; // fixed offset from truth
  output: number;
}

interface State {
  members: Member[];
  target: number;
  aggregate: number;
  disagreement: number;
  time: number;
}

const MEMBER_DEFS = [
  { id: 'M1', bias: -12 },
  { id: 'M2', bias: 5 },
  { id: 'M3', bias: -3 },
  { id: 'M4', bias: 8 },
  { id: 'M5', bias: -7 },
];

const COLORS = [
  'rgba(59, 130, 246, 0.6)',
  'rgba(34, 211, 238, 0.6)',
  'rgba(99, 102, 241, 0.6)',
  'rgba(14, 165, 233, 0.6)',
  'rgba(56, 189, 248, 0.6)',
];

function init(): State {
  const weight = 1 / MEMBER_DEFS.length;
  return {
    members: MEMBER_DEFS.map((d) => ({
      ...d,
      weight,
      output: 50,
    })),
    target: 50,
    aggregate: 50,
    disagreement: 0,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;
  const target = Math.max(
    10,
    Math.min(
      90,
      50 + 35 * Math.sin(time * 0.1) + (Math.random() - 0.5) * 8
    )
  );

  // Each member produces output = target + bias + noise
  const members = s.members.map((m) => ({
    ...m,
    output: target + m.bias + (Math.random() - 0.5) * 6,
  }));

  // Weighted aggregate
  const totalWeight = members.reduce((sum, m) => sum + m.weight, 0);
  const aggregate =
    members.reduce((sum, m) => sum + m.output * m.weight, 0) / totalWeight;

  // Disagreement: weighted variance
  const disagreement = Math.sqrt(
    members.reduce(
      (sum, m) => sum + m.weight * (m.output - aggregate) ** 2,
      0
    ) / totalWeight
  );

  // Hebbian weight update: reward members closer to target
  const updated = members.map((m) => {
    const error = Math.abs(m.output - target);
    const maxError = Math.max(...members.map((mm) => Math.abs(mm.output - target)));
    const accuracy = maxError > 0 ? 1 - error / maxError : 1;
    return {
      ...m,
      weight: Math.max(0.02, m.weight + 0.03 * (accuracy - 0.5)),
    };
  });

  // Normalize weights
  const wTotal = updated.reduce((sum, m) => sum + m.weight, 0);
  updated.forEach((m) => (m.weight = m.weight / wTotal));

  return { members: updated, target, aggregate, disagreement, time };
}

export function AdaptiveRepertoireViz() {
  const sim = useSimulation(init, step);
  const { members, target, aggregate, disagreement } = sim.state;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Integration
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Adaptive Repertoire
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          All members cooperate. Differently-wrong contributors cross-check
          through weighted aggregation. Diversity cancels individual errors.
        </p>
      </div>

      {/* Target and aggregate indicators */}
      <div className="mb-6 space-y-2">
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-500 w-16 text-right font-mono">
            Target
          </span>
          <div className="flex-1 relative h-3 bg-slate-800/40 rounded-full overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full bar-transition bg-white/15"
              style={{ width: `${target}%` }}
            />
          </div>
          <span className="text-[10px] text-slate-400 font-mono w-10 text-right">
            {target.toFixed(0)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-cyan-400/70 w-16 text-right font-mono">
            Output
          </span>
          <div className="flex-1 relative h-3 bg-slate-800/40 rounded-full overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full bar-transition bg-cyan-500/40"
              style={{ width: `${Math.max(0, Math.min(100, aggregate))}%` }}
            />
          </div>
          <span className="text-[10px] text-cyan-400/70 font-mono w-10 text-right">
            {aggregate.toFixed(0)}
          </span>
        </div>
      </div>

      {/* Members */}
      <div className="space-y-2">
        {members.map((m, i) => (
          <div key={m.id} className="flex items-center gap-3">
            <span className="text-[11px] text-slate-500 w-8 text-right font-mono">
              {m.id}
            </span>

            {/* Weight bar */}
            <div className="w-16 relative h-5 bg-slate-800/40 rounded overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded bar-transition"
                style={{
                  width: `${m.weight * 100 * members.length}%`,
                  backgroundColor: COLORS[i],
                }}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[9px] text-white/50 font-mono">
                  {(m.weight * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Output bar (relative to 0-100 range) */}
            <div className="flex-1 relative h-5 bg-slate-800/40 rounded overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded bar-transition"
                style={{
                  width: `${Math.max(0, Math.min(100, m.output))}%`,
                  backgroundColor: COLORS[i],
                  opacity: 0.4 + m.weight * members.length * 0.3,
                }}
              />
              {/* Target marker */}
              <div
                className="absolute inset-y-0 w-px bg-white/20 bar-transition"
                style={{ left: `${target}%` }}
              />
              <div className="absolute inset-0 flex items-center px-2">
                <span className="text-[9px] text-white/50 font-mono">
                  {m.output.toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Disagreement meter */}
      <div className="mt-6 flex items-center gap-3">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">
          Disagreement
        </span>
        <div className="flex-1 h-2 bg-slate-800/40 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bar-transition"
            style={{
              width: `${Math.min(100, disagreement * 5)}%`,
              backgroundColor:
                disagreement > 15
                  ? 'rgba(239, 68, 68, 0.5)'
                  : disagreement > 8
                    ? 'rgba(245, 158, 11, 0.5)'
                    : 'rgba(16, 185, 129, 0.5)',
            }}
          />
        </div>
        <span className="text-[10px] text-slate-500 font-mono w-10 text-right">
          {disagreement.toFixed(1)}
        </span>
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-4 text-[10px] text-slate-500">
        <span>Weight (left bar) determines coupling strength.</span>
        <span>Vertical line = target value.</span>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
