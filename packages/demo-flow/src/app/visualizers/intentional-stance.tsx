import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

type StanceLevel = 'intentional' | 'design' | 'physical';

interface HistoryEntry {
  predicted: number;
  actual: number;
  accurate: boolean;
}

interface State {
  behavior: number[];
  belief: number;
  desire: number;
  prediction: number;
  accuracy: number;
  stance: StanceLevel;
  history: HistoryEntry[];
  accuracyWindow: number[];
  goal: number; // hidden goal the system moves toward
  chaosPhase: number; // periodic chaos that breaks intentional stance
  time: number;
}

const WINDOW_SIZE = 8;
const DEMOTION_THRESHOLD = 0.5;

const STANCE_META: Record<
  StanceLevel,
  { label: string; color: string; level: number }
> = {
  intentional: { label: 'Intentional', color: 'rgba(244, 63, 94, 0.6)', level: 2 },
  design: { label: 'Design', color: 'rgba(245, 158, 11, 0.5)', level: 1 },
  physical: { label: 'Physical', color: 'rgba(100, 116, 139, 0.4)', level: 0 },
};

function init(): State {
  return {
    behavior: [],
    belief: 50,
    desire: 70,
    prediction: 50,
    accuracy: 1,
    stance: 'intentional',
    history: [],
    accuracyWindow: [],
    goal: 70,
    chaosPhase: 0,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;
  const chaosPhase = s.chaosPhase + 0.08;

  // The observed system has a hidden goal it moves toward
  // Periodically it becomes "chaotic" (breaks intentional stance)
  const isChaotic = Math.sin(chaosPhase) > 0.6;
  const goal = isChaotic
    ? Math.random() * 100
    : 50 + 30 * Math.sin(time * 0.05);

  // System behavior: moves toward goal with noise
  const prevBehavior =
    s.behavior.length > 0 ? s.behavior[s.behavior.length - 1] : 50;
  const actual = isChaotic
    ? Math.random() * 100
    : Math.max(
        5,
        Math.min(
          95,
          prevBehavior +
            (goal - prevBehavior) * 0.2 +
            (Math.random() - 0.5) * 8
        )
      );

  // Score previous prediction
  const predictionError = Math.abs(s.prediction - actual);
  const isAccurate = predictionError < 15;
  const accuracyScore = isAccurate ? 1 : 0;

  const accuracyWindow = [...s.accuracyWindow, accuracyScore].slice(
    -WINDOW_SIZE
  );
  const avgAccuracy =
    accuracyWindow.length > 0
      ? accuracyWindow.reduce((a, b) => a + b, 0) / accuracyWindow.length
      : 1;

  // Stance demotion/promotion
  let stance = s.stance;
  const stances: StanceLevel[] = ['physical', 'design', 'intentional'];
  const currentLevel = STANCE_META[stance].level;
  if (avgAccuracy < DEMOTION_THRESHOLD && currentLevel > 0) {
    stance = stances[currentLevel - 1];
  } else if (avgAccuracy >= DEMOTION_THRESHOLD && currentLevel < 2) {
    stance = stances[currentLevel + 1];
  }

  // Infer belief: latest observation IS the belief
  const belief = actual;

  // Infer desire: direction of recent movement
  const desire =
    s.behavior.length >= 2
      ? actual + (actual - s.behavior[s.behavior.length - 1]) * 3
      : actual;

  // Generate prediction: belief moves toward desire
  const prediction = Math.max(
    5,
    Math.min(95, belief + (desire - belief) * 0.3)
  );

  // Update history
  const entry: HistoryEntry = {
    predicted: s.prediction,
    actual,
    accurate: isAccurate,
  };
  const history = [...s.history, entry].slice(-20);
  const behavior = [...s.behavior, actual].slice(-20);

  return {
    behavior,
    belief,
    desire: Math.max(5, Math.min(95, desire)),
    prediction,
    accuracy: avgAccuracy,
    stance,
    history,
    accuracyWindow,
    goal,
    chaosPhase,
    time,
  };
}

export function IntentionalStanceViz() {
  const sim = useSimulation(init, step);
  const { behavior, belief, desire, prediction, accuracy, stance, history } =
    sim.state;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-rose-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Modal Reasoning
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Intentional Stance Adapter
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Observes a system, infers beliefs and desires, predicts behavior.
          When predictions fail, the stance demotes from intentional to design to
          physical.
        </p>
      </div>

      {/* Behavior timeline */}
      <div className="mb-5">
        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide block mb-2">
          Observed Behavior
        </span>
        <div className="flex gap-px items-end h-16 overflow-hidden">
          {behavior.map((val, i) => (
            <div
              key={i}
              className="flex-1 min-w-[4px] rounded-t bar-transition"
              style={{
                height: `${val}%`,
                backgroundColor: 'rgba(244, 63, 94, 0.3)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Belief / Desire / Prediction */}
      <div className="space-y-2 mb-5">
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-blue-400/60 font-mono w-16 text-right">
            Belief
          </span>
          <div className="flex-1 relative h-5 bg-slate-800/30 rounded overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded bar-transition bg-blue-500/30"
              style={{ width: `${Math.max(0, Math.min(100, belief))}%` }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[9px] text-white/40 font-mono">
                {belief.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-emerald-400/60 font-mono w-16 text-right">
            Desire
          </span>
          <div className="flex-1 relative h-5 bg-slate-800/30 rounded overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded bar-transition bg-emerald-500/25"
              style={{ width: `${Math.max(0, Math.min(100, desire))}%` }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[9px] text-white/40 font-mono">
                {desire.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-rose-400/60 font-mono w-16 text-right">
            Predict
          </span>
          <div className="flex-1 relative h-5 bg-slate-800/30 rounded overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded bar-transition bg-rose-500/25"
              style={{ width: `${Math.max(0, Math.min(100, prediction))}%` }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[9px] text-white/40 font-mono">
                {prediction.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Prediction accuracy timeline */}
      <div className="mb-5">
        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide block mb-2">
          Prediction Accuracy
        </span>
        <div className="flex gap-1 items-end h-6">
          {history.map((h, i) => (
            <div
              key={i}
              className="flex-1 h-full rounded bar-transition"
              style={{
                backgroundColor: h.accurate
                  ? 'rgba(16, 185, 129, 0.4)'
                  : 'rgba(239, 68, 68, 0.4)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Stance indicator */}
      <div className="flex items-center gap-4 px-4 py-3 rounded-lg bg-slate-800/30 border border-slate-700/30">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">
          Current Stance
        </span>
        <div className="flex items-center gap-3 ml-auto">
          {(['physical', 'design', 'intentional'] as const).map((s) => {
            const meta = STANCE_META[s];
            const isActive = stance === s;
            return (
              <div key={s} className="flex items-center gap-1.5">
                <div
                  className="w-3 h-3 rounded-full bar-transition"
                  style={{
                    backgroundColor: isActive
                      ? meta.color
                      : 'rgba(51, 65, 85, 0.4)',
                    boxShadow: isActive
                      ? `0 0 8px ${meta.color}`
                      : 'none',
                  }}
                />
                <span
                  className="text-[10px] font-mono bar-transition"
                  style={{
                    color: isActive
                      ? 'rgb(226, 232, 240)'
                      : 'rgb(71, 85, 105)',
                  }}
                >
                  {meta.label}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <div className="w-12 h-1.5 bg-slate-800/40 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bar-transition"
              style={{
                width: `${accuracy * 100}%`,
                backgroundColor:
                  accuracy > DEMOTION_THRESHOLD
                    ? 'rgba(16, 185, 129, 0.5)'
                    : 'rgba(239, 68, 68, 0.5)',
              }}
            />
          </div>
          <span className="text-[9px] text-slate-500 font-mono">
            {(accuracy * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-4 text-[10px] text-slate-500">
        <span>System periodically becomes chaotic, breaking predictions.</span>
        <span>Stance demotes when accuracy drops below 50%.</span>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
