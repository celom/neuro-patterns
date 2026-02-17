import { useState } from 'react';
import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';
import { CodeBlock } from '../code-block';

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

// ---------------------------------------------------------------------------
// Challenge tab: data & component
// ---------------------------------------------------------------------------

const TRADITIONAL_CODE = `function processInput(raw: string): Result {
  // Order-dependent chain — first match wins
  if (raw.match(/^https?:\\/\\//))      return handleUrl(raw);
  if (raw.match(/^\\d{4}-\\d{2}-\\d{2}/)) return handleDate(raw);
  if (raw.startsWith('/'))             return handleCommand(raw);
  if (raw.match(/^[\\d.]+[+\\-*/]/))    return handleCalc(raw);
  return handleSearch(raw); // fallback

  // "3/14" — is it March 14th or a fraction?
  // Whoever appears first in the chain wins.
  // Adding a new type? Insert it in the right spot
  // and hope you don't break the ones above.
}`;

const PREDICTIVE_CODE = `import {
  createPandemonium,
  winnerTakeAll,
  topK,
  softmax,
} from '@neuro-patterns/core';

// Each demon is an independent specialist
const urlDemon    = { evaluate: (raw) => ({
  output: parseUrl(raw),
  strength: urlConfidence(raw),      // 0.95 for "https://..."
}) };
const dateDemon   = { evaluate: (raw) => ({
  output: parseDate(raw),
  strength: dateConfidence(raw),     // 0.6 for "3/14"
}) };
const calcDemon   = { evaluate: (raw) => ({
  output: parseCalc(raw),
  strength: calcConfidence(raw),     // 0.8 for "3/14"
}) };
const cmdDemon    = { evaluate: (raw) => ({
  output: parseCommand(raw),
  strength: cmdConfidence(raw),
}) };
const searchDemon = { evaluate: (raw) => ({
  output: { type: 'search', query: raw },
  strength: 0.1,                     // always bids, low confidence
}) };

// Compose: demons + inhibition strategy
const interpreter = createPandemonium(
  [urlDemon, dateDemon, calcDemon, cmdDemon, searchDemon],
  winnerTakeAll()  // best-match wins, regardless of order
);

function processInput(raw: string): Result {
  const [winner] = interpreter.compete(raw);
  return winner.output;
  // "3/14" → calcDemon bids 0.8, dateDemon bids 0.6
  //        → calc wins (correct!)
}

// Need autocomplete suggestions? Swap the strategy:
const suggestions = createPandemonium(demons, topK(3));
// Need confidence display? Swap again:
const weighted = createPandemonium(demons, softmax(10));`;

const TRADITIONAL_PROBLEMS = [
  'Order-dependent \u2014 first match wins even when a better match exists later in the chain',
  'Ambiguity is invisible \u2014 "3/14" silently becomes a date or a fraction depending on code order',
  'Monolithic \u2014 adding a new input type means editing the chain and risking regressions',
  'No confidence signal \u2014 you can\'t tell a strong match from a weak one',
];

const PREDICTIVE_WINS = [
  'Best-match wins \u2014 all demons bid independently, highest confidence wins regardless of registration order',
  'Ambiguity is explicit \u2014 when dateDemon and calcDemon both bid high, you can surface both interpretations',
  'Open for extension \u2014 adding a new demon is additive; existing demons are untouched',
  'Swappable strategy \u2014 WTA for decisiveness, top-K for suggestions, softmax for confidence display',
];

const DX_METRICS = [
  { label: 'Ambiguity', before: 'silent first-match', after: 'explicit bids' },
  { label: 'Extensibility', before: 'edit the chain', after: 'add a demon' },
  { label: 'Testability', before: 'whole chain', after: 'each demon alone' },
];

const PATTERN_MAP = [
  { role: 'Demon', desc: 'Each specialist parser (URL, date, calc, command, search)' },
  { role: 'Bid', desc: 'Parser\u2019s confidence score + parsed result' },
  { role: 'Inhibition', desc: 'How ambiguity resolves (WTA, top-K, softmax)' },
  { role: 'Pandemonium', desc: 'The interpreter \u2014 broadcasts input, collects bids, selects' },
];

function ChallengeContent() {
  return (
    <div className="space-y-6">
      {/* Challenge header */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[9px] font-bold uppercase tracking-widest text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
            Daily Challenge
          </span>
          <span className="text-[9px] text-slate-600 font-mono">
            #23 &middot; Intermediate
          </span>
        </div>
        <h3 className="text-base font-semibold tracking-tight mb-1.5">
          Smart Input Interpreter
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Your app has a universal input bar that accepts URLs, dates,
          slash-commands, math expressions, and free-text search. Build a
          system that correctly classifies ambiguous input &mdash; like
          &ldquo;3/14&rdquo;, which could be March 14th or a fraction &mdash;
          and picks the best interpretation.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {['parallel competition', 'disambiguation', 'open/closed', 'strategy swap'].map(tag => (
            <span
              key={tag}
              className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Traditional approach — card */}
      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; If/Else Chain
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            input-parser.ts
          </span>
        </div>
        <CodeBlock code={TRADITIONAL_CODE} />
        <div className="px-4 py-3 border-t border-slate-700/20 bg-slate-900/30 space-y-1.5">
          {TRADITIONAL_PROBLEMS.map((p, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-red-400/50 text-[10px] mt-px shrink-0">&times;</span>
              <span className="text-[11px] text-slate-500 leading-snug">{p}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Pandemonium approach — card */}
      <div className="rounded-lg border border-violet-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-violet-500/5 border-b border-violet-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span className="text-[11px] font-medium text-violet-400">
              Pandemonium &mdash; Competing Specialists
            </span>
          </div>
          <span className="text-[10px] font-mono text-violet-400/50">
            smart-interpreter.ts
          </span>
        </div>
        <CodeBlock code={PREDICTIVE_CODE} />
        <div className="px-4 py-3 border-t border-violet-500/10 bg-violet-500/[0.02] space-y-1.5">
          {PREDICTIVE_WINS.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-emerald-400/60 text-[10px] mt-px shrink-0">&#10003;</span>
              <span className="text-[11px] text-slate-400 leading-snug">{w}</span>
            </div>
          ))}
        </div>
      </div>

      {/* DX Comparison */}
      <div>
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          DX Comparison
        </span>
        <div className="grid grid-cols-3 gap-3">
          {DX_METRICS.map((m, i) => (
            <div
              key={i}
              className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-3"
            >
              <div className="text-[9px] font-medium uppercase tracking-wider text-slate-500 mb-1.5">
                {m.label}
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] text-slate-600 line-through">
                  {m.before}
                </span>
                <span className="text-[10px] text-slate-600">&rarr;</span>
                <span className="text-[12px] font-medium text-emerald-400">
                  {m.after}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Key insight */}
      <div className="rounded-lg border border-violet-500/15 bg-violet-500/5 px-4 py-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/60 mb-1.5 block">
          Key Insight
        </span>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          The if/else chain is a <em>serial pipeline</em> &mdash; it commits to
          the first plausible match and discards all others. The Pandemonium
          Engine is a <strong className="text-slate-300">parallel
          competition</strong>: every specialist evaluates independently, bids
          with confidence, and the inhibition strategy decides. No central
          controller picks the winner &mdash; the answer <em>emerges</em> from
          the competition itself.
        </p>
      </div>

      {/* Pattern mapping */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-violet-400/70 w-20 text-right shrink-0">
                {m.role}
              </span>
              <div className="h-px flex-1 bg-slate-700/30" />
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.desc}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the{' '}
          <strong className="text-slate-400">Simulation</strong> tab and try
          the three inhibition strategies &mdash; Winner-Take-All, Top 3,
          and Softmax &mdash; to see how the same bids produce different
          outcomes.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function PandemoniumViz() {
  const [strategy, setStrategy] = useState<'wta' | 'top3' | 'softmax'>('wta');
  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );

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
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Pandemonium Engine
        </h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Demons compete in parallel, each bidding on the input. An inhibition
          strategy selects winners. No coordination, just lateral competition.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-5 border-b border-slate-800/60">
        <button
          onClick={() => setActiveTab('simulation')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'simulation'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          Simulation
        </button>
        <button
          onClick={() => setActiveTab('challenge')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'challenge'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          In Practice
        </button>
      </div>

      {/* ── Simulation tab ── */}
      {activeTab === 'simulation' && (
        <>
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
        </>
      )}

      {/* ── Challenge tab ── */}
      {activeTab === 'challenge' && <ChallengeContent />}
    </div>
  );
}
