import type { SimControls } from './use-simulation';

export function Controls({ sim }: { sim: SimControls<unknown> }) {
  return (
    <div className="flex items-center gap-3 mt-8 px-4 py-3 rounded-lg bg-slate-800/40 border border-slate-700/50">
      <button
        onClick={sim.reset}
        className="px-3 py-1.5 text-xs font-medium rounded bg-slate-700 hover:bg-slate-600 transition-colors cursor-pointer"
      >
        Reset
      </button>
      <button
        onClick={sim.step}
        disabled={sim.isPlaying}
        className="px-3 py-1.5 text-xs font-medium rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
      >
        Step
      </button>
      <button
        onClick={sim.isPlaying ? sim.pause : sim.play}
        className="px-4 py-1.5 text-xs font-medium rounded bg-violet-600 hover:bg-violet-500 transition-colors cursor-pointer"
      >
        {sim.isPlaying ? 'Pause' : 'Play'}
      </button>

      <div className="flex items-center gap-2 ml-auto">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">
          Speed
        </span>
        <input
          type="range"
          min={50}
          max={1500}
          step={50}
          value={1550 - sim.speed}
          onChange={(e) => sim.setSpeed(1550 - Number(e.target.value))}
          className="w-20 accent-violet-500"
        />
      </div>

      <span className="text-[10px] text-slate-600 tabular-nums">
        Step {sim.stepCount}
      </span>
    </div>
  );
}
