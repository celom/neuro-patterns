import { usePipeline } from '../pipeline/use-pipeline';

export function Header() {
  const { state, dispatch } = usePipeline();

  return (
    <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-border-default bg-bg-secondary flex-wrap gap-2">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold tracking-tight">
          Neuro Triage Pipeline
        </h1>
        <span className="text-xs text-text-secondary px-2 py-0.5 rounded-full bg-bg-card border border-border-default">
          6 patterns
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => dispatch({ type: 'TOGGLE_RUNNING' })}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            state.running
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
          }`}
        >
          {state.running ? 'Pause' : 'Play'}
        </button>

        <div className="flex items-center gap-1 text-xs">
          <span className="text-text-secondary mr-1">Speed:</span>
          {([1, 2, 5] as const).map((s) => (
            <button
              key={s}
              onClick={() => dispatch({ type: 'SET_SPEED', speed: s })}
              className={`px-2 py-1 rounded transition-colors ${
                state.speed === s
                  ? 'bg-blue-500/30 text-blue-300'
                  : 'bg-bg-card text-text-secondary hover:text-text-primary'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        <button
          onClick={() => dispatch({ type: 'RESET' })}
          className="px-3 py-1.5 rounded-md text-sm text-text-secondary hover:text-text-primary bg-bg-card hover:bg-bg-card/80 transition-colors"
        >
          Reset
        </button>
      </div>
    </header>
  );
}
