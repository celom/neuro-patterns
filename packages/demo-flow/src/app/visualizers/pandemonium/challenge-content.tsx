import { CodeBlock } from '../../code-block';

// ── NPC Behavior System (primary example) ──────────────────────────────────

const TRADITIONAL_NPC_CODE = `function selectBehavior(env: Environment) {
  // Hardcoded priority chain — first match wins
  if (env.threat > 0.7) return flee();        // always first
  if (env.hunger > 0.7) return forage();      // never if threat > 0.7
  if (env.energy < 0.3) return rest();
  if (env.nearbyAllies > 2) return socialize();
  return explore();

  // Hungry AND threatened? Always flees. No nuance.
  // Adding "negotiate" means editing the chain.
  // Personality requires a separate tree per archetype.
}`;

const PANDEMONIUM_NPC_CODE = `import {
  createPandemonium,
  winnerTakeAll,
  topK,
  softmax,
} from '@neuro-patterns/core';

// Each behavioral drive is an independent specialist
const fightDemon = { evaluate: (env) => ({
  output: () => engage(env.threatSource),
  strength: threatResponse(env) * energyFactor(env),
}) };
const fleeDemon = { evaluate: (env) => ({
  output: () => retreat(env.safeDirection),
  strength: fleeUrgency(env.threat),
}) };
const forageDemon = { evaluate: (env) => ({
  output: () => seekFood(env.nearestFood),
  strength: hungerDrive(env) * safetyFactor(env),
}) };
// ...rest, socialize, explore

// Compose: behaviors + inhibition
const creature = createPandemonium(behaviors, softmax(5));
const [action] = creature.compete(environment);
action.output();

// Decisive creature? winnerTakeAll()
// Strategic creature? topK(3) for layered plans
// Swap the strategy, not the behaviors`;

const NPC_PROBLEMS = [
  'Order-dependent \u2014 threat always checked first; hungry creature near mild danger always flees',
  'Can\u2019t represent ambiguity \u2014 \u201Chungry near danger\u201D is genuinely hard but gets a hardcoded answer',
  'Adding behaviors requires editing the chain and risking regressions',
  'Personality requires separate behavior trees per NPC archetype',
];

const NPC_WINS = [
  'Best behavior wins regardless of code order \u2014 hunger can beat mild threat',
  'Ambiguity is explicit \u2014 when fight and forage both bid high, the engine knows',
  'Open for extension \u2014 adding \u201Cnegotiate\u201D is additive; existing drives untouched',
  'Personality via strategy swap \u2014 same behaviors, different inhibition = different creature',
];

// ── AI Prompt Router (secondary example) ───────────────────────────────────

const TRADITIONAL_ROUTER_CODE = `function routePrompt(query: string) {
  if (query.match(/code|function|debug/i))
    return codeModel.respond(query);
  if (query.match(/story|poem|creative/i))
    return creativeModel.respond(query);
  if (query.match(/analyze|data|chart/i))
    return analysisModel.respond(query);
  return generalModel.respond(query);

  // "analyze this code" → analysis model wins.
  // But the code model should see it too.
}`;

const PANDEMONIUM_ROUTER_CODE = `const codeExpert = { evaluate: (q) => ({
  output: () => codeModel.respond(q),
  strength: codeRelevance(q),      // 0.8 for code-related
}) };
const analyst = { evaluate: (q) => ({
  output: () => analysisModel.respond(q),
  strength: analysisRelevance(q),  // 0.7 for data queries
}) };
// ...creative, translation, general

const router = createPandemonium(experts, topK(2));
const winners = router.compete(query);
// "analyze this code" → both analyst AND code expert`;

// ── Shared constants ───────────────────────────────────────────────────────

const DX_METRICS = [
  {
    label: 'Ambiguity',
    before: 'silent first-match',
    after: 'explicit bids',
  },
  {
    label: 'Extensibility',
    before: 'edit the chain',
    after: 'add a behavior',
  },
  {
    label: 'Personality',
    before: 'separate trees',
    after: 'swap the strategy',
  },
];

const PATTERN_MAP = [
  {
    role: 'Demon',
    creature: 'Each behavioral drive (fight, flee, forage\u2026)',
    router: 'Each specialist model',
  },
  {
    role: 'Bid',
    creature: 'Drive\u2019s urgency score + action',
    router: 'Model\u2019s confidence + response',
  },
  {
    role: 'Inhibition',
    creature: 'How drives resolve (decisive/strategic/adaptive)',
    router: 'How models are selected',
  },
  {
    role: 'Pandemonium',
    creature: 'The behavior engine',
    router: 'The query router',
  },
];

// ── Component ──────────────────────────────────────────────────────────────

export function ChallengeContent() {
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
          NPC Behavior Selection
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Build a behavior selection system for game NPCs that handles
          ambiguous situations &mdash; hungry near a predator, exhausted in
          the open &mdash; without a hardcoded priority chain.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {[
            'parallel competition',
            'action selection',
            'personality',
            'game AI',
          ].map((tag) => (
            <span
              key={tag}
              className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* ── Primary Example: NPC Behavior ── */}

      {/* Traditional approach */}
      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; If/Else Behavior Tree
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            npc-behavior.ts
          </span>
        </div>
        <CodeBlock code={TRADITIONAL_NPC_CODE} />
        <div className="px-4 py-3 border-t border-slate-700/20 bg-slate-900/30 space-y-1.5">
          {NPC_PROBLEMS.map((p, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-red-400/50 text-[10px] mt-px shrink-0">
                &times;
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">
                {p}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Pandemonium approach */}
      <div className="rounded-lg border border-violet-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-violet-500/5 border-b border-violet-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span className="text-[11px] font-medium text-violet-400">
              Pandemonium &mdash; Competing Behavioral Drives
            </span>
          </div>
          <span className="text-[10px] font-mono text-violet-400/50">
            creature-engine.ts
          </span>
        </div>
        <CodeBlock code={PANDEMONIUM_NPC_CODE} />
        <div className="px-4 py-3 border-t border-violet-500/10 bg-violet-500/[0.02] space-y-1.5">
          {NPC_WINS.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-emerald-400/60 text-[10px] mt-px shrink-0">
                &#10003;
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {w}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Secondary Example: AI Prompt Router ── */}

      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-800/30 border-b border-slate-700/20">
          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
            Also applies to: AI Prompt Router
          </span>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            Route user prompts to specialist AI models (code, creative,
            analysis, translation). Traditional: keyword if/else chain.
            Pandemonium: each specialist evaluates query features and bids
            with confidence.
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-slate-700/20">
          <div>
            <div className="px-3 py-1.5 bg-slate-800/20 border-b border-slate-700/20">
              <span className="text-[9px] font-medium text-slate-500">
                If/Else Chain
              </span>
            </div>
            <CodeBlock code={TRADITIONAL_ROUTER_CODE} />
          </div>
          <div>
            <div className="px-3 py-1.5 bg-violet-500/5 border-b border-violet-500/10">
              <span className="text-[9px] font-medium text-violet-400/70">
                Pandemonium
              </span>
            </div>
            <CodeBlock code={PANDEMONIUM_ROUTER_CODE} />
          </div>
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
          The if/else chain is a <em>serial pipeline</em> &mdash; it commits
          to the first plausible action. The Pandemonium Engine is a{' '}
          <strong className="text-slate-300">parallel competition</strong>:
          every behavioral drive evaluates the environment independently,
          bids with confidence, and the inhibition strategy decides. A
          creature that&apos;s hungry near a predator doesn&apos;t just flee
          &mdash; it surfaces the genuine tension between survival drives.
        </p>
      </div>

      {/* Pattern mapping (two-column for both examples) */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div key={i} className="grid grid-cols-[60px_1fr_1fr] gap-3 items-center">
              <span className="text-[10px] font-mono text-violet-400/70 text-right">
                {m.role}
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.creature}
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">
                {m.router}
              </span>
            </div>
          ))}
          {/* Column headers (after first row context makes them clear) */}
          <div className="grid grid-cols-[60px_1fr_1fr] gap-3 pt-1 border-t border-slate-700/20">
            <span />
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              Creature Behavior
            </span>
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              AI Router
            </span>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the{' '}
          <strong className="text-slate-400">Simulation</strong> tab and try
          the three inhibition strategies &mdash; Decisive, Strategic, and
          Adaptive &mdash; to see how the same environment produces different
          behavioral outcomes.
        </p>
      </div>
    </div>
  );
}
