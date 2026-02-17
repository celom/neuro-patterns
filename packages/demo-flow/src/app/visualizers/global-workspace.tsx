import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Specialist {
  name: string;
  salience: number;
  phase: number; // offset for sine wave pattern
  received: boolean;
}

interface State {
  specialists: Specialist[];
  broadcastSource: number; // index of broadcasting specialist
  time: number;
}

const SPECIALIST_NAMES = ['Vision', 'Audio', 'Language', 'Memory', 'Motor'];
const PHASES = [0, 1.2, 2.5, 3.8, 5.0];

function init(): State {
  return {
    specialists: SPECIALIST_NAMES.map((name, i) => ({
      name,
      salience: 0,
      phase: PHASES[i],
      received: false,
    })),
    broadcastSource: -1,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;

  // Each specialist has a cyclic salience pattern
  const specialists = s.specialists.map((sp) => ({
    ...sp,
    salience: Math.max(
      0,
      Math.min(
        1,
        0.5 +
          0.4 * Math.sin(time * 0.18 + sp.phase) +
          (Math.random() - 0.5) * 0.15
      )
    ),
    received: false,
  }));

  // Highest salience wins the workspace
  let maxIdx = 0;
  let maxSal = 0;
  specialists.forEach((sp, i) => {
    if (sp.salience > maxSal) {
      maxSal = sp.salience;
      maxIdx = i;
    }
  });

  // All non-source specialists receive the broadcast
  specialists.forEach((sp, i) => {
    if (i !== maxIdx) sp.received = true;
  });

  return { specialists, broadcastSource: maxIdx, time };
}

export function GlobalWorkspaceViz() {
  const sim = useSimulation(init, step);
  const { specialists, broadcastSource } = sim.state;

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
          Global Workspace Broadcast
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Specialists compete for access to a shared workspace. The most salient
          broadcast wins and is disseminated to all subscribers.
        </p>
      </div>

      {/* Radial-ish layout: specialists around a central workspace */}
      <div className="relative">
        {/* Workspace hub */}
        <div className="flex justify-center mb-6">
          <div
            className="w-20 h-20 rounded-full border-2 flex items-center justify-center bar-transition"
            style={{
              borderColor:
                broadcastSource >= 0
                  ? 'rgba(59, 130, 246, 0.6)'
                  : 'rgba(51, 65, 85, 0.5)',
              backgroundColor:
                broadcastSource >= 0
                  ? 'rgba(59, 130, 246, 0.1)'
                  : 'transparent',
              boxShadow:
                broadcastSource >= 0
                  ? '0 0 20px rgba(59, 130, 246, 0.2)'
                  : 'none',
            }}
          >
            <div className="text-center">
              <div className="text-[9px] text-slate-500 uppercase tracking-wider">
                Workspace
              </div>
              {broadcastSource >= 0 && (
                <div className="text-[10px] text-blue-400 font-mono mt-0.5">
                  {specialists[broadcastSource].name}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Specialists */}
        <div className="space-y-2">
          {specialists.map((sp, i) => {
            const isBroadcasting = i === broadcastSource;
            return (
              <div key={sp.name} className="flex items-center gap-3">
                {/* Name + status */}
                <div className="w-20 flex items-center gap-2">
                  {isBroadcasting && (
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-400 bar-transition" />
                  )}
                  {sp.received && !isBroadcasting && (
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-400/30 bar-transition" />
                  )}
                  {!isBroadcasting && !sp.received && (
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-700 bar-transition" />
                  )}
                  <span
                    className="text-[11px] font-mono bar-transition"
                    style={{
                      color: isBroadcasting
                        ? 'rgb(147, 197, 253)'
                        : 'rgb(100, 116, 139)',
                    }}
                  >
                    {sp.name}
                  </span>
                </div>

                {/* Salience bar */}
                <div className="flex-1 relative h-6 bg-slate-800/40 rounded overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 rounded bar-transition"
                    style={{
                      width: `${sp.salience * 100}%`,
                      backgroundColor: isBroadcasting
                        ? 'rgba(59, 130, 246, 0.6)'
                        : 'rgba(59, 130, 246, 0.2)',
                    }}
                  />
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className="text-[10px] text-white/50 font-mono">
                      {sp.salience.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Broadcast indicator */}
                <div className="w-20 text-right">
                  {isBroadcasting && (
                    <span className="text-[10px] text-blue-400 font-medium">
                      BROADCAST
                    </span>
                  )}
                  {sp.received && !isBroadcasting && (
                    <span className="text-[10px] text-blue-400/40">
                      received
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-5 flex items-center gap-4 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-blue-500/60" />
          <span>Salience (broadcasting)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-blue-500/20" />
          <span>Salience (competing)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          <span>Active broadcast</span>
        </div>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
