import {
  createWorkspace,
  type Broadcast,
  type Specialist,
  type Workspace,
} from '@neuro-patterns/neuro-patterns';

// ── Types ─────────────────────────────────────────────────────────────────────

export type Phase = 'propose' | 'compete' | 'broadcast' | 'respond';
export type DeptId =
  | 'fire'
  | 'police'
  | 'medical'
  | 'comms'
  | 'logistics'
  | 'intel';

export interface DeptDefinition {
  id: DeptId;
  name: string;
  icon: string;
  abbr: string;
  color: string;
}

export interface Scenario {
  name: string;
  label: string;
  weights: Record<DeptId, number>;
  proposals: Record<DeptId, string>;
}

export interface DeptState {
  id: DeptId;
  name: string;
  icon: string;
  abbr: string;
  color: string;
  proposal: string;
  salience: number;
  isWinner: boolean;
  received: boolean;
  reactionAction: string;
  busy: number;
}

export interface BroadcastLogEntry {
  source: DeptId;
  sourceName: string;
  sourceColor: string;
  event: string;
  salience: number;
}

export interface State {
  phase: Phase;
  departments: DeptState[];
  scenarioIndex: number;
  winnerId: DeptId | null;
  winnerEvent: string;
  systemResponse: string;
  broadcastLog: BroadcastLogEntry[];
  winnerHistory: DeptId[];
  time: number;
  cycleCount: number;
}

// ── Constants ─────────────────────────────────────────────────────────────────

export const DEPT_DEFS: DeptDefinition[] = [
  { id: 'fire', name: 'Fire', icon: '\u{1F525}', abbr: 'FI', color: '#f97316' },
  { id: 'police', name: 'Police', icon: '\u{1F6E1}', abbr: 'PO', color: '#3b82f6' },
  { id: 'medical', name: 'Medical', icon: '\u{1F3E5}', abbr: 'ME', color: '#10b981' },
  { id: 'comms', name: 'Comms', icon: '\u{1F4E1}', abbr: 'CO', color: '#8b5cf6' },
  { id: 'logistics', name: 'Logistics', icon: '\u{1F69B}', abbr: 'LO', color: '#f59e0b' },
  { id: 'intel', name: 'Intel', icon: '\u{1F50D}', abbr: 'IN', color: '#06b6d4' },
];

export const SCENARIOS: Scenario[] = [
  {
    name: 'structureFire',
    label: 'Structure Fire',
    weights: { fire: 0.9, police: 0.3, medical: 0.4, comms: 0.3, logistics: 0.35, intel: 0.2 },
    proposals: {
      fire: 'Structure fire, Oak St',
      police: 'Traffic diversion needed',
      medical: 'Burns team on standby',
      comms: 'Fire alert to residents',
      logistics: 'Water tanker dispatch',
      intel: 'Building blueprints pulled',
    },
  },
  {
    name: 'multiVehicle',
    label: 'Multi-Vehicle Accident',
    weights: { fire: 0.35, police: 0.75, medical: 0.85, comms: 0.3, logistics: 0.4, intel: 0.2 },
    proposals: {
      fire: 'Fuel spill on highway',
      police: 'Highway 9 road closure',
      medical: 'Multiple trauma victims',
      comms: 'Traffic advisory issued',
      logistics: 'Tow trucks en route',
      intel: 'Dashcam footage review',
    },
  },
  {
    name: 'powerOutage',
    label: 'Power Outage',
    weights: { fire: 0.2, police: 0.3, medical: 0.35, comms: 0.5, logistics: 0.85, intel: 0.3 },
    proposals: {
      fire: 'Generator fire risk check',
      police: 'Traffic signal override',
      medical: 'Hospital backup power',
      comms: 'Emergency broadcast active',
      logistics: 'Generator fleet deployed',
      intel: 'Grid failure analysis',
    },
  },
  {
    name: 'securityThreat',
    label: 'Security Threat',
    weights: { fire: 0.2, police: 0.85, medical: 0.3, comms: 0.4, logistics: 0.25, intel: 0.7 },
    proposals: {
      fire: 'Hazmat team standby',
      police: 'Threat zone lockdown',
      medical: 'Triage center prepped',
      comms: 'Shelter-in-place alert',
      logistics: 'Evacuation buses staged',
      intel: 'Suspect profile compiled',
    },
  },
  {
    name: 'floodWarning',
    label: 'Flood Warning',
    weights: { fire: 0.5, police: 0.35, medical: 0.3, comms: 0.55, logistics: 0.8, intel: 0.25 },
    proposals: {
      fire: 'Swift-water rescue ready',
      police: 'Flood zone barricades',
      medical: 'Evacuation shelters open',
      comms: 'Flood warning broadcast',
      logistics: 'Sandbag distribution',
      intel: 'River level monitoring',
    },
  },
  {
    name: 'massCasualty',
    label: 'Mass Casualty',
    weights: { fire: 0.7, police: 0.45, medical: 0.9, comms: 0.5, logistics: 0.4, intel: 0.3 },
    proposals: {
      fire: 'Search and rescue ops',
      police: 'Scene perimeter control',
      medical: 'Mass triage activated',
      comms: 'Hospital network alerted',
      logistics: 'Supply convoy dispatched',
      intel: 'Casualty count tracking',
    },
  },
];

/** When dept X wins, what does every other dept do? (30 entries — winner excluded) */
export const REACTIONS: Record<DeptId, Record<DeptId, string>> = {
  fire: {
    fire: '', // self — never used
    police: 'Securing perimeter',
    medical: 'Staging ambulances',
    comms: 'Issuing fire alert',
    logistics: 'Deploying trucks',
    intel: 'Checking building records',
  },
  police: {
    fire: 'Clearing hydrants',
    police: '',
    medical: 'Prepping trauma kits',
    comms: 'Broadcasting lockdown',
    logistics: 'Staging barricades',
    intel: 'Running suspect checks',
  },
  medical: {
    fire: 'Clearing access routes',
    police: 'Crowd control active',
    medical: '',
    comms: 'Hospital alert sent',
    logistics: 'Supply run initiated',
    intel: 'Patient data compiled',
  },
  comms: {
    fire: 'Monitoring channels',
    police: 'Relaying coordinates',
    medical: 'Updating dispatch',
    comms: '',
    logistics: 'Routing deliveries',
    intel: 'Scanning frequencies',
  },
  logistics: {
    fire: 'Fueling equipment',
    police: 'Transporting units',
    medical: 'Delivering supplies',
    comms: 'Updating ETAs',
    logistics: '',
    intel: 'Mapping supply routes',
  },
  intel: {
    fire: 'Assessing hazards',
    police: 'Sharing threat data',
    medical: 'Profiling casualties',
    comms: 'Briefing media team',
    logistics: 'Flagging road closures',
    intel: '',
  },
};

/** System-level summary when a given dept wins */
const SYSTEM_RESPONSES: Record<DeptId, string> = {
  fire: 'Perimeter secured, ambulances staging, fire alert issued, trucks deploying, building assessed',
  police: 'Hydrants cleared, trauma kits ready, lockdown broadcast, barricades staged, suspects checked',
  medical: 'Access cleared, crowd controlled, hospitals alerted, supplies running, patient data compiled',
  comms: 'Channels monitored, coordinates relayed, dispatch updated, deliveries routed, frequencies scanned',
  logistics: 'Equipment fueled, units transported, supplies delivered, ETAs updated, routes mapped',
  intel: 'Hazards assessed, threat data shared, casualties profiled, media briefed, road closures flagged',
};

export const PHASE_META: Record<
  Phase,
  { label: string; badge: string; mechanism: string }
> = {
  propose: {
    label: 'PROPOSE',
    badge: 'bg-violet-500/15 border-violet-500/30 text-violet-400',
    mechanism:
      'Each department evaluates its sector and submits an event to the dispatch channel.',
  },
  compete: {
    label: 'COMPETE',
    badge: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    mechanism:
      'The dispatch bottleneck fires \u2014 only the highest-priority event wins access.',
  },
  broadcast: {
    label: 'BROADCAST',
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    mechanism:
      'The winning event is transmitted to every department simultaneously.',
  },
  respond: {
    label: 'RESPOND',
    badge: 'bg-rose-500/15 border-rose-500/30 text-rose-400',
    mechanism:
      'Each department independently decides how to react \u2014 coordinated response emerges.',
  },
};

// ── Workspace helper ──────────────────────────────────────────────────────────

export interface EOCWorkspace {
  workspace: Workspace<string>;
  specialists: Map<DeptId, Specialist<string>>;
  receivedBy: Set<DeptId>;
}

export function createEOCWorkspace(): EOCWorkspace {
  const workspace = createWorkspace<string>();
  const specialists = new Map<DeptId, Specialist<string>>();
  const receivedBy = new Set<DeptId>();

  for (const def of DEPT_DEFS) {
    const specialist: Specialist<string> = {
      propose: () => null,
      receive: () => {
        receivedBy.add(def.id);
      },
    };
    specialists.set(def.id, specialist);
    workspace.subscribe(def.id, specialist);
  }

  return { workspace, specialists, receivedBy };
}

// ── State machine ─────────────────────────────────────────────────────────────

function emptyBusy(): Record<DeptId, number> {
  return { fire: 0, police: 0, medical: 0, comms: 0, logistics: 0, intel: 0 };
}

export function initState(): State {
  return {
    phase: 'propose',
    departments: DEPT_DEFS.map((d) => ({
      id: d.id,
      name: d.name,
      icon: d.icon,
      abbr: d.abbr,
      color: d.color,
      proposal: '',
      salience: 0,
      isWinner: false,
      received: false,
      reactionAction: '',
      busy: 0,
    })),
    scenarioIndex: 0,
    winnerId: null,
    winnerEvent: '',
    systemResponse: '',
    broadcastLog: [],
    winnerHistory: [],
    time: 0,
    cycleCount: 0,
  };
}

// Track busy state across cycles (persisted via closure in stepState wrapper)
let busyState: Record<DeptId, number> = emptyBusy();

export function resetBusyState(): void {
  busyState = emptyBusy();
}

export function stepState(s: State, aw: EOCWorkspace): State {
  const time = s.time + 1;

  // ── PROPOSE: advance scenario, compute salience with busy penalty, submit ──
  if (s.phase === 'propose') {
    let scenarioIndex = s.scenarioIndex;
    if (s.cycleCount > 0 && s.cycleCount % 6 === 0) {
      scenarioIndex = (s.scenarioIndex + 1) % SCENARIOS.length;
    }

    const scenario = SCENARIOS[scenarioIndex];
    aw.receivedBy.clear();

    // Decay busy by 0.3 each cycle
    for (const key of Object.keys(busyState) as DeptId[]) {
      busyState[key] = Math.max(0, busyState[key] - 0.3);
    }

    const departments: DeptState[] = DEPT_DEFS.map((def) => {
      const baseWeight = scenario.weights[def.id];
      const noise = (Math.random() - 0.5) * 0.15;
      const effectiveSalience = Math.max(
        0,
        Math.min(1, baseWeight * (1 - busyState[def.id] * 0.4) + noise),
      );

      aw.workspace.submit({
        content: scenario.proposals[def.id],
        source: def.id,
        salience: effectiveSalience,
      });

      return {
        id: def.id,
        name: def.name,
        icon: def.icon,
        abbr: def.abbr,
        color: def.color,
        proposal: scenario.proposals[def.id],
        salience: effectiveSalience,
        isWinner: false,
        received: false,
        reactionAction: '',
        busy: busyState[def.id],
      };
    });

    return {
      ...s,
      phase: 'compete',
      departments,
      scenarioIndex,
      winnerId: null,
      winnerEvent: '',
      systemResponse: '',
      time,
    };
  }

  // ── COMPETE: ignite workspace, identify winner ──
  if (s.phase === 'compete') {
    const result: Broadcast<string> | null = aw.workspace.ignite();
    const winnerId = result ? (result.source as DeptId) : null;

    const departments = s.departments.map((dept) => ({
      ...dept,
      isWinner: dept.id === winnerId,
      received:
        winnerId !== null && dept.id !== winnerId && aw.receivedBy.has(dept.id),
    }));

    return { ...s, phase: 'broadcast', departments, winnerId, time };
  }

  // ── BROADCAST: set winner event text (separate phase for visual timing) ──
  if (s.phase === 'broadcast') {
    const winner = s.departments.find((d) => d.isWinner);
    const winnerEvent = winner ? winner.proposal : '';

    return { ...s, phase: 'respond', winnerEvent, time };
  }

  // ── RESPOND: look up reactions, update busy, compute system response ──
  const winner = s.departments.find((d) => d.isWinner);
  const winnerId = s.winnerId;

  // Look up reactions from matrix
  const departments = s.departments.map((dept) => {
    if (!winnerId || dept.id === winnerId) return dept;
    const reaction = REACTIONS[winnerId]?.[dept.id] ?? '';
    return { ...dept, reactionAction: reaction };
  });

  // Update busy state
  if (winnerId) {
    const scenario = SCENARIOS[s.scenarioIndex];
    busyState[winnerId] = Math.min(1, busyState[winnerId] + 0.6);
    for (const dept of departments) {
      if (dept.id !== winnerId) {
        const weight = scenario.weights[dept.id];
        busyState[dept.id] = Math.min(1, busyState[dept.id] + 0.2 + weight * 0.2);
      }
    }
  }

  // Update busy on department states
  const departmentsWithBusy = departments.map((dept) => ({
    ...dept,
    busy: busyState[dept.id],
  }));

  const systemResponse = winnerId ? SYSTEM_RESPONSES[winnerId] : '';

  const winnerHistory = [
    ...s.winnerHistory,
    ...(winnerId ? [winnerId] : []),
  ].slice(-30);

  const broadcastLog = [
    ...s.broadcastLog,
    ...(winnerId && winner
      ? [
          {
            source: winnerId,
            sourceName: winner.name,
            sourceColor: winner.color,
            event: s.winnerEvent,
            salience: winner.salience,
          },
        ]
      : []),
  ].slice(-8);

  return {
    ...s,
    phase: 'propose',
    departments: departmentsWithBusy,
    winnerHistory,
    broadcastLog,
    systemResponse,
    cycleCount: s.cycleCount + 1,
    time,
  };
}

// ── Narrative generators ──────────────────────────────────────────────────────

function currentScenario(s: State): Scenario {
  return SCENARIOS[s.scenarioIndex];
}

export function getWhat(s: State): string {
  if (s.cycleCount < 1) {
    return 'Six departments scan their sectors, each evaluating events in their domain. The dispatch channel awaits.';
  }

  const scenario = currentScenario(s);

  if (s.phase === 'propose') {
    const highPriority = s.departments
      .filter((d) => d.salience > 0.5)
      .sort((a, b) => b.salience - a.salience);
    if (highPriority.length >= 3) {
      const names = highPriority.slice(0, 3).map((d) => d.name).join(', ');
      return `${scenario.label} \u2014 ${names} all report high-priority events. The dispatch channel can only carry one.`;
    }
    return `${scenario.label} \u2014 six departments scan their sectors and submit events to dispatch.`;
  }

  if (s.phase === 'compete') {
    return `Dispatch selects the highest-priority event from ${scenario.label}. Only one gets through.`;
  }

  if (s.phase === 'broadcast') {
    const winner = s.departments.find((d) => d.isWinner);
    if (winner) {
      return `"${s.winnerEvent}" \u2014 ${winner.name}'s report transmitted to all departments simultaneously.`;
    }
    return 'The winning event is broadcast to all departments.';
  }

  // respond
  const winner = s.departments.find((d) => d.isWinner);
  if (winner) {
    const reactors = s.departments.filter((d) => d.id !== s.winnerId && d.reactionAction);
    if (reactors.length > 0) {
      return `Coordinated response underway \u2014 ${reactors.length} departments react independently to ${winner.name}'s alert.`;
    }
  }
  return 'Each department decides how to respond to the broadcast.';
}

export function getWhy(s: State): string {
  if (s.phase === 'propose') {
    return 'Each department evaluates urgency independently. Busy departments naturally yield priority \u2014 creating organic turn-taking.';
  }

  if (s.phase === 'compete') {
    return 'The workspace ignites \u2014 only one event can occupy the dispatch channel. This serial bottleneck forces triage.';
  }

  if (s.phase === 'broadcast') {
    return 'Every department receives the winning event. The broadcast is the mechanism \u2014 but the real value is what comes next.';
  }

  // respond
  const winner = s.departments.find((d) => d.isWinner);
  if (winner) {
    return `${winner.name} didn\u2019t tell anyone what to do \u2014 each department decided on its own. Police wasn\u2019t ordered to secure the perimeter; it chose to based on receiving the fire alert.`;
  }
  return 'No department was told what to do \u2014 coordinated response emerges from independent reactions to shared information.';
}

export function getDispatchInsight(s: State): string {
  if (s.winnerHistory.length < 3) {
    return 'Gathering data\u2026 watch how departments react to each broadcast.';
  }

  const recent = s.winnerHistory.slice(-6);
  const unique = new Set(recent).size;

  // Check busy feedback
  const highBusy = s.departments.filter((d) => d.busy > 0.6);
  if (highBusy.length >= 2) {
    const names = highBusy.map((d) => d.name).join(' & ');
    return `${names} are running hot \u2014 their busy state is reducing their effective salience, letting other departments step up. Organic turn-taking in action.`;
  }

  if (unique <= 2) {
    const dominant = [...s.departments].sort((a, b) => b.salience - a.salience)[0];
    return `${dominant.name} keeps winning dispatch \u2014 but watch its busy indicator climb. Soon it\u2019ll yield priority to fresher departments.`;
  }

  if (unique >= 5) {
    return 'Dispatch is rotating across many departments \u2014 the busy feedback loop prevents any single department from monopolizing the channel.';
  }

  return 'Unlike Pandemonium (who wins?), the workspace\u2019s value is in what happens AFTER \u2014 watch the reactions, not just the competition.';
}
