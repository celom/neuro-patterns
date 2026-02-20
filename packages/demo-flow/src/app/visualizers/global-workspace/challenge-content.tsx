import { CodeBlock } from '../../code-block';

// ── Smart Notification Center (primary) ───────────────────────────────────────

const TRADITIONAL_CODE = `class NotificationCenter {
  constructor(
    private slack: SlackService,
    private calendar: CalendarService,
    private email: EmailService,
  ) {}

  async onEvent(event: AppEvent) {
    if (event.type === 'slack.message')
      this.show(this.slack.format(event));
    if (event.type === 'calendar.reminder')
      this.show(this.calendar.format(event));
    if (event.type === 'email.received')
      this.show(this.email.format(event));
    // Adding a source? Edit this method.
    // No priority — everything shows at once.
    // Calendar can't defer to an urgent Slack ping.
  }

  show(n: UINotification) {
    this.banners.push(n); // notification soup
  }
}`;

const WORKSPACE_CODE = `import { createWorkspace } from '@neuro-patterns/core';

const slackSource = {
  propose: (event) => event.type === 'slack.message'
    ? { content: event, source: 'slack',
        salience: event.isMention ? 0.9 : 0.3 }
    : null,
  receive: (broadcast) => {
    // Slack sees calendar won \u2192 snooze non-urgent
    if (broadcast.source === 'calendar') snoozeThread();
  },
};

const calendarSource = {
  propose: (event) => event.type === 'calendar'
    ? { content: event, source: 'calendar',
        salience: minutesUntil(event) < 5 ? 0.95 : 0.2 }
    : null,
  receive: (broadcast) => {
    // Calendar sees urgent Slack \u2192 defer reminder
    if (broadcast.salience > 0.8) deferReminder();
  },
};

// O(N) wiring \u2014 add sources without editing others
const center = createWorkspace();
center.subscribe('slack', slackSource);
center.subscribe('calendar', calendarSource);
// One notification wins each cycle \u2014 no soup
const focus = center.ignite();`;

const TRADITIONAL_PROBLEMS = [
  'O(N\u00b2) coupling \u2014 NotificationCenter has a direct dependency on every source',
  'Adding a source requires editing the onEvent method every time',
  'No prioritization \u2014 all notifications shown equally, causing fatigue',
  'Sources are blind \u2014 calendar can\u2019t defer to an urgent Slack ping',
];

const WORKSPACE_WINS = [
  'O(N) wiring \u2014 each source subscribes once, no knowledge of others',
  'Open for extension \u2014 adding email is just center.subscribe()',
  'Salience-based priority \u2014 urgent @mentions beat low-priority reminders',
  'Mutual awareness \u2014 sources react to what won (Slack snoozes, Calendar defers)',
];

// ── AI Agent Tool Router (secondary) ──────────────────────────────────────────

const TRADITIONAL_TOOL_CODE = `function routeQuery(query: string) {
  if (query.match(/search|find|look up/i))
    return searchTool.run(query);
  if (query.match(/code|implement|debug/i))
    return codeTool.run(query);
  return defaultTool.run(query);
  // "search for code examples" \u2192 wrong tool wins
  // Tools can't see each other's results
}`;

const WORKSPACE_TOOL_CODE = `const agent = createWorkspace();
agent.subscribe('search', {
  propose: (q) => ({
    content: q, source: 'search',
    salience: searchRelevance(q),
  }),
  receive: (b) => enrichWithContext(b.content),
});
agent.subscribe('code', {
  propose: (q) => ({
    content: q, source: 'code',
    salience: codeRelevance(q),
  }),
  receive: (b) => applyCodeContext(b.content),
});
// Most relevant tool wins, ALL others see it`;

// ── Shared ────────────────────────────────────────────────────────────────────

const DX_METRICS = [
  { label: 'Coupling', before: 'O(N\u00b2)', after: 'O(N)' },
  { label: 'Awareness', before: 'none', after: 'mutual' },
  { label: 'Priority', before: 'FIFO', after: 'salience' },
];

const PATTERN_MAP = [
  {
    role: 'Specialist',
    notifications: 'Each source (Slack, Calendar\u2026)',
    eoc: 'Fire, Police, Medical\u2026',
    agents: 'Each AI tool',
  },
  {
    role: 'Broadcast',
    notifications: 'Event + urgency score',
    eoc: 'Event + dispatch priority',
    agents: 'Query + confidence score',
  },
  {
    role: 'Workspace',
    notifications: 'The notification center',
    eoc: 'Dispatch channel',
    agents: 'The orchestrator',
  },
];

// ── Component ─────────────────────────────────────────────────────────────────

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
            #31 &middot; Intermediate
          </span>
        </div>
        <h3 className="text-base font-semibold tracking-tight mb-1.5">
          Smart Notification Center
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Replace notification soup with a focus-aware system where sources
          compete by urgency and react to what won &mdash; like an Emergency
          Operations Center where departments independently coordinate after
          receiving a shared dispatch.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {['focus-mode', 'salience routing', 'mutual awareness', 'O(N) wiring'].map(
            (tag) => (
              <span
                key={tag}
                className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
              >
                {tag}
              </span>
            ),
          )}
        </div>
      </div>

      {/* Traditional approach */}
      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; Independent Push
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            notification-center.ts
          </span>
        </div>
        <CodeBlock code={TRADITIONAL_CODE} />
        <div className="px-4 py-3 border-t border-slate-700/20 bg-slate-900/30 space-y-1.5">
          {TRADITIONAL_PROBLEMS.map((p, i) => (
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

      {/* Workspace approach */}
      <div className="rounded-lg border border-violet-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-violet-500/5 border-b border-violet-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span className="text-[11px] font-medium text-violet-400">
              Global Workspace &mdash; Focus Center
            </span>
          </div>
          <span className="text-[10px] font-mono text-violet-400/50">
            focus-center.ts
          </span>
        </div>
        <CodeBlock code={WORKSPACE_CODE} />
        <div className="px-4 py-3 border-t border-violet-500/10 bg-violet-500/[0.02] space-y-1.5">
          {WORKSPACE_WINS.map((w, i) => (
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

      {/* Secondary: AI Agent Tool Router */}
      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-800/30 border-b border-slate-700/20">
          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
            Also applies to: AI Agent Tool Router
          </span>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            Multiple tools compete by relevance. The most confident tool
            wins each turn and broadcasts its result to all others &mdash;
            enabling cross-tool enrichment without direct wiring.
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-slate-700/20">
          <div>
            <div className="px-3 py-1.5 bg-slate-800/20 border-b border-slate-700/20">
              <span className="text-[9px] font-medium text-slate-500">
                If/Else Router
              </span>
            </div>
            <CodeBlock code={TRADITIONAL_TOOL_CODE} />
          </div>
          <div>
            <div className="px-3 py-1.5 bg-violet-500/5 border-b border-violet-500/10">
              <span className="text-[9px] font-medium text-violet-400/70">
                Global Workspace
              </span>
            </div>
            <CodeBlock code={WORKSPACE_TOOL_CODE} />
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
          The real value isn&rsquo;t in{' '}
          <em>who wins</em> the competition &mdash; it&rsquo;s in{' '}
          <strong className="text-slate-300">
            what happens after the broadcast
          </strong>
          . Every specialist receives the winning event and reacts
          independently. Police wasn&rsquo;t told to secure the perimeter;
          it decided on its own after receiving the fire alert. Coordinated
          response emerges from shared information, not central command.
          This is how your brain works: the workspace broadcasts, and dozens
          of specialist processes update their behavior in response.
        </p>
      </div>

      {/* Pattern mapping */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div
              key={i}
              className="grid grid-cols-[70px_1fr_1fr_1fr] gap-3 items-center"
            >
              <span className="text-[10px] font-mono text-violet-400/70 text-right">
                {m.role}
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.notifications}
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.eoc}
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">
                {m.agents}
              </span>
            </div>
          ))}
          <div className="grid grid-cols-[70px_1fr_1fr_1fr] gap-3 pt-1 border-t border-slate-700/20">
            <span />
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              Notification Center
            </span>
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              Emergency Ops Center
            </span>
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              Agent Orchestration
            </span>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the{' '}
          <strong className="text-slate-400">Simulation</strong> tab to see an
          Emergency Operations Center in action &mdash; watch how each
          department reacts to the winning dispatch.
        </p>
      </div>
    </div>
  );
}
