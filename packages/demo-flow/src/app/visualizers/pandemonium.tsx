import { useState } from 'react';
import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Demon {
  name: string;
  center: number;
  spread: number;
  bid: number;
}

interface State {
  demons: Demon[];
  input: number;
  winners: number[];
  time: number;
}

const DEMON_DEFS = [
  { name: 'Alpha', center: 10, spread: 25 },
  { name: 'Beta', center: 30, spread: 20 },
  { name: 'Gamma', center: 50, spread: 30 },
  { name: 'Delta', center: 70, spread: 20 },
  { name: 'Epsilon', center: 85, spread: 15 },
  { name: 'Zeta', center: 95, spread: 25 },
];

const COLORS = [
  'rgb(139, 92, 246)',
  'rgb(99, 102, 241)',
  'rgb(168, 85, 247)',
  'rgb(124, 58, 237)',
  'rgb(109, 40, 217)',
  'rgb(147, 51, 234)',
];

function gaussian(x: number, center: number, spread: number): number {
  return Math.exp(-0.5 * ((x - center) / spread) ** 2) * 100;
}

function applyStrategy(
  demons: Demon[],
  strategy: string
): number[] {
  const bids = demons.map((d, i) => ({ bid: d.bid, i }));
  bids.sort((a, b) => b.bid - a.bid);

  if (strategy === 'wta') {
    return [bids[0].i];
  } else if (strategy === 'top3') {
    return bids.slice(0, 3).map((b) => b.i);
  } else {
    // softmax: all survive (shown with varying opacity)
    return bids.map((b) => b.i);
  }
}

export function PandemoniumViz() {
  const [strategy, setStrategy] = useState<'wta' | 'top3' | 'softmax'>('wta');

  const sim = useSimulation(
    () => ({
      demons: DEMON_DEFS.map((d) => ({ ...d, bid: 0 })),
      input: 50,
      winners: [] as number[],
      time: 0,
    }),
    (s: State) => {
      const time = s.time + 1;
      // Input sweeps across the range to show different demons winning
      const input = Math.max(
        0,
        Math.min(
          100,
          50 + 45 * Math.sin(time * 0.12) + (Math.random() - 0.5) * 15
        )
      );

      const demons = s.demons.map((d) => ({
        ...d,
        bid: Math.max(
          0,
          gaussian(input, d.center, d.spread) + (Math.random() - 0.5) * 8
        ),
      }));

      const winners = applyStrategy(demons, strategy);

      return { demons, input, winners, time };
    }
  );

  const maxBid = Math.max(...sim.state.demons.map((d) => d.bid), 1);

  // For softmax, compute probabilities for opacity
  const softmaxWeights =
    strategy === 'softmax'
      ? (() => {
          const temp = 10;
          const exps = sim.state.demons.map((d) =>
            Math.exp(d.bid / temp)
          );
          const sum = exps.reduce((a, b) => a + b, 0);
          return exps.map((e) => e / sum);
        })()
      : null;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Pandemonium Engine
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Demons compete in parallel, each bidding on the input. An inhibition
          strategy selects winners. No coordination, just lateral competition.
        </p>
      </div>

      {/* Input indicator */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[11px] text-slate-500 font-mono">Input</span>
          <span className="text-sm text-white/80 font-mono tabular-nums">
            {sim.state.input.toFixed(1)}
          </span>
        </div>
        <div className="h-1.5 bg-slate-800/60 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bar-transition bg-white/25"
            style={{ width: `${sim.state.input}%` }}
          />
        </div>
      </div>

      {/* Demon bids */}
      <div className="space-y-2">
        {sim.state.demons.map((demon, i) => {
          const isWinner = sim.state.winners.includes(i);
          const opacity =
            strategy === 'softmax'
              ? 0.3 + (softmaxWeights![i] * 0.7)
              : isWinner
                ? 1
                : 0.25;

          return (
            <div key={demon.name} className="flex items-center gap-3">
              <span
                className="text-[11px] w-16 text-right font-mono bar-transition"
                style={{
                  color: isWinner && strategy !== 'softmax'
                    ? 'rgb(226, 232, 240)'
                    : 'rgb(100, 116, 139)',
                }}
              >
                {demon.name}
              </span>
              <div className="flex-1 relative h-6 bg-slate-800/40 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition"
                  style={{
                    width: `${(demon.bid / maxBid) * 100}%`,
                    backgroundColor: COLORS[i],
                    opacity,
                  }}
                />
                <div className="absolute inset-0 flex items-center px-2">
                  <span className="text-[10px] text-white/60 font-mono">
                    {demon.bid.toFixed(1)}
                  </span>
                </div>
              </div>
              {isWinner && strategy !== 'softmax' && (
                <span className="text-violet-400 text-xs">&#9733;</span>
              )}
              {strategy === 'softmax' && softmaxWeights && (
                <span className="text-[10px] text-slate-500 font-mono w-12 text-right">
                  {(softmaxWeights[i] * 100).toFixed(0)}%
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Strategy selector */}
      <div className="mt-6 flex items-center gap-2">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide mr-1">
          Inhibition
        </span>
        {(['wta', 'top3', 'softmax'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStrategy(s)}
            className={`px-3 py-1 text-xs rounded transition-colors cursor-pointer ${
              strategy === s
                ? 'bg-violet-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          >
            {s === 'wta'
              ? 'Winner-Take-All'
              : s === 'top3'
                ? 'Top 3'
                : 'Softmax'}
          </button>
        ))}
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
