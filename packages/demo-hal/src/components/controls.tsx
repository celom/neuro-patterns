interface ControlsProps {
  running: boolean;
  speed: 1 | 2 | 5;
  onToggle: () => void;
  onSpeed: (s: 1 | 2 | 5) => void;
  onReset: () => void;
}

export function Controls({ running, speed, onToggle, onSpeed, onReset }: ControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onToggle}
        className="px-2.5 py-1 rounded text-[11px] font-mono border transition-colors"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: running ? 'var(--color-hal-eye)' : 'var(--color-bg-card)',
          color: 'var(--color-text-primary)',
        }}
      >
        {running ? 'PAUSE' : 'PLAY'}
      </button>
      {([1, 2, 5] as const).map((s) => (
        <button
          key={s}
          onClick={() => onSpeed(s)}
          className="px-1.5 py-1 rounded text-[10px] font-mono border transition-colors"
          style={{
            borderColor: speed === s ? 'var(--color-hal-eye)' : 'var(--color-border)',
            backgroundColor: speed === s ? 'var(--color-bg-card)' : 'transparent',
            color: speed === s ? 'var(--color-text-primary)' : 'var(--color-text-dim)',
          }}
        >
          {s}x
        </button>
      ))}
      <button
        onClick={onReset}
        className="px-2 py-1 rounded text-[10px] font-mono border transition-colors"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'transparent',
          color: 'var(--color-text-secondary)',
        }}
      >
        RESET
      </button>
    </div>
  );
}
