import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

type Channel = 'dopamine' | 'norepinephrine' | 'acetylcholine' | 'serotonin';

interface ChannelState {
  tonic: number;
  phasic: number;
  effective: number;
  setPoint: number;
}

interface GainOutput {
  label: string;
  value: number;
}

interface State {
  channels: Record<Channel, ChannelState>;
  gains: GainOutput[];
  lastDrive: string;
  time: number;
}

const CHANNEL_META: Record<
  Channel,
  { label: string; short: string; color: string; setPoint: number }
> = {
  dopamine: {
    label: 'Dopamine',
    short: 'DA',
    color: 'rgba(245, 158, 11, 0.6)',
    setPoint: 0.4,
  },
  norepinephrine: {
    label: 'Norepinephrine',
    short: 'NE',
    color: 'rgba(239, 68, 68, 0.6)',
    setPoint: 0.3,
  },
  acetylcholine: {
    label: 'Acetylcholine',
    short: 'ACh',
    color: 'rgba(59, 130, 246, 0.6)',
    setPoint: 0.5,
  },
  serotonin: {
    label: 'Serotonin',
    short: '5-HT',
    color: 'rgba(16, 185, 129, 0.6)',
    setPoint: 0.5,
  },
};

const CHANNELS: Channel[] = [
  'dopamine',
  'norepinephrine',
  'acetylcholine',
  'serotonin',
];

function clamp(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function init(): State {
  const channels = {} as Record<Channel, ChannelState>;
  for (const ch of CHANNELS) {
    const sp = CHANNEL_META[ch].setPoint;
    channels[ch] = { tonic: sp, phasic: 0, effective: sp, setPoint: sp };
  }
  return { channels, gains: [], lastDrive: '', time: 0 };
}

function step(s: State): State {
  const time = s.time + 1;
  const ch = { ...s.channels } as Record<Channel, ChannelState>;

  // Copy channel states
  for (const k of CHANNELS) {
    ch[k] = { ...ch[k] };
  }

  // 1. Random drive arrives
  const driveChannel = CHANNELS[Math.floor(Math.random() * CHANNELS.length)];
  const driveMagnitude = (Math.random() - 0.3) * 0.3;
  const driveMode = Math.random() > 0.4 ? 'phasic' : 'tonic';
  const lastDrive = `${CHANNEL_META[driveChannel].short} ${driveMode} ${driveMagnitude > 0 ? '+' : ''}${driveMagnitude.toFixed(2)}`;

  if (driveMode === 'tonic') {
    ch[driveChannel].tonic = clamp(ch[driveChannel].tonic + driveMagnitude);
  } else {
    ch[driveChannel].phasic = clamp(ch[driveChannel].phasic + driveMagnitude);
  }

  // 2. Cross-channel interactions
  // DA-NE reciprocal: high DA suppresses NE
  if (ch.dopamine.effective > 0.6) {
    ch.norepinephrine.tonic = clamp(
      ch.norepinephrine.tonic - 0.02 * (ch.dopamine.effective - 0.6)
    );
  }
  // NE-5HT antagonism: high NE suppresses 5-HT
  if (ch.norepinephrine.effective > 0.5) {
    ch.serotonin.tonic = clamp(
      ch.serotonin.tonic - 0.02 * (ch.norepinephrine.effective - 0.5)
    );
  }
  // DA-5HT opponency
  if (ch.dopamine.effective > 0.5) {
    ch.serotonin.tonic = clamp(
      ch.serotonin.tonic - 0.01 * (ch.dopamine.effective - 0.5)
    );
  }

  // 3. Homeostatic drift toward set-points
  for (const k of CHANNELS) {
    const drift = (ch[k].setPoint - ch[k].tonic) * 0.05;
    ch[k].tonic = clamp(ch[k].tonic + drift);
  }

  // 4. Phasic decay
  for (const k of CHANNELS) {
    ch[k].phasic = ch[k].phasic * 0.7;
  }

  // 5. Compute effective levels
  for (const k of CHANNELS) {
    ch[k].effective = clamp(ch[k].tonic + ch[k].phasic);
  }

  // 6. Compute gain outputs
  const gains: GainOutput[] = [
    {
      label: 'Competition temp',
      value: 0.2 + ch.dopamine.effective * 0.8,
    },
    {
      label: 'Precision gain',
      value: 0.1 + ch.norepinephrine.effective * 0.9,
    },
    {
      label: 'Learning rate',
      value: 0.05 + ch.acetylcholine.effective * 0.45,
    },
    {
      label: 'Temporal window',
      value: ch.serotonin.effective,
    },
  ];

  return { channels: ch, gains, lastDrive, time };
}

export function NeuromodulatoryDialViz() {
  const sim = useSimulation(init, step, 500);
  const { channels, gains, lastDrive } = sim.state;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-amber-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Meta-Cognition
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Neuromodulatory Dial
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Four modulatory channels with tonic/phasic duality. Cross-channel
          interactions and homeostatic drift. Gain functions reconfigure
          downstream patterns.
        </p>
      </div>

      {/* Drive indicator */}
      <div className="mb-5 px-3 py-2 rounded bg-slate-800/30 border border-slate-700/30">
        <span className="text-[10px] text-slate-500 mr-2">Last drive:</span>
        <span className="text-[11px] text-amber-400/80 font-mono">
          {lastDrive || 'none'}
        </span>
      </div>

      {/* Channel gauges */}
      <div className="space-y-3">
        {CHANNELS.map((ch) => {
          const state = channels[ch];
          const meta = CHANNEL_META[ch];
          return (
            <div key={ch}>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono w-8 text-right text-slate-400">
                  {meta.short}
                </span>

                {/* Tonic bar */}
                <div className="flex-1 relative h-6 bg-slate-800/40 rounded overflow-hidden">
                  {/* Set-point marker */}
                  <div
                    className="absolute inset-y-0 w-px bg-white/15"
                    style={{ left: `${state.setPoint * 100}%` }}
                  />
                  {/* Tonic level */}
                  <div
                    className="absolute inset-y-0 left-0 rounded bar-transition"
                    style={{
                      width: `${state.tonic * 100}%`,
                      backgroundColor: meta.color,
                      opacity: 0.5,
                    }}
                  />
                  {/* Phasic spike overlay */}
                  {state.phasic > 0.01 && (
                    <div
                      className="absolute inset-y-0 rounded bar-transition"
                      style={{
                        left: `${state.tonic * 100}%`,
                        width: `${Math.min(
                          100 - state.tonic * 100,
                          state.phasic * 100
                        )}%`,
                        backgroundColor: meta.color,
                        opacity: 0.8,
                      }}
                    />
                  )}
                  <div className="absolute inset-0 flex items-center px-2 justify-between">
                    <span className="text-[9px] text-white/50 font-mono">
                      tonic: {state.tonic.toFixed(2)}
                    </span>
                    {state.phasic > 0.01 && (
                      <span className="text-[9px] text-white/40 font-mono">
                        +{state.phasic.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Effective level */}
                <span className="text-[10px] font-mono w-10 text-right text-slate-400">
                  {state.effective.toFixed(2)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cross-channel interaction legend */}
      <div className="mt-5 px-3 py-2 rounded bg-slate-800/20 space-y-1">
        <span className="text-[9px] text-slate-500 uppercase tracking-wider block mb-1">
          Cross-channel rules
        </span>
        <div className="text-[10px] text-slate-500 space-y-0.5">
          <div>
            DA{' '}
            <span className="text-red-400/50">
              &#8722;&#8722;&#9655;
            </span>{' '}
            NE (high DA suppresses NE)
          </div>
          <div>
            NE{' '}
            <span className="text-red-400/50">
              &#8722;&#8722;&#9655;
            </span>{' '}
            5-HT (urgency overrides patience)
          </div>
          <div>
            DA{' '}
            <span className="text-red-400/50">
              &#8596;
            </span>{' '}
            5-HT (mutual antagonism)
          </div>
        </div>
      </div>

      {/* Gain function outputs */}
      <div className="mt-5">
        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide block mb-2">
          Gain Outputs
        </span>
        <div className="grid grid-cols-2 gap-2">
          {gains.map((g) => (
            <div key={g.label} className="flex items-center gap-2">
              <span className="text-[9px] text-slate-500 w-28">{g.label}</span>
              <div className="flex-1 h-2 bg-slate-800/40 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bar-transition"
                  style={{
                    width: `${g.value * 100}%`,
                    backgroundColor: 'rgba(245, 158, 11, 0.4)',
                  }}
                />
              </div>
              <span className="text-[9px] text-slate-500 font-mono w-8 text-right">
                {g.value.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
