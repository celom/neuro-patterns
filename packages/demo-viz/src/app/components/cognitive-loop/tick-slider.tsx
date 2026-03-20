import { useState, useEffect, useRef } from 'react';

interface TickSliderProps {
  max: number;
  value: number;
  onChange: (tick: number) => void;
}

export function TickSlider({ max, value, onChange }: TickSliderProps) {
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (playing) {
      timer.current = setInterval(() => {
        onChange(value >= max ? 0 : value + 1);
      }, 600);
    }
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, value, max, onChange]);

  return (
    <div className="flex items-center gap-4 px-4 py-3 bg-surface-raised border-t border-border-subtle">
      <button
        onClick={() => setPlaying(!playing)}
        className="text-xs font-medium px-3 py-1.5 rounded bg-neural-700/30 text-neural-300 hover:bg-neural-700/50 transition-colors"
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => {
          setPlaying(false);
          onChange(Number(e.target.value));
        }}
        className="flex-1 accent-neural-500"
      />
      <span className="text-xs font-mono text-text-muted w-16 text-right">
        tick {value}/{max}
      </span>
    </div>
  );
}
