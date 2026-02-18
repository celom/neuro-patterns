import type { ReactNode } from 'react';

interface StageCardProps {
  label: string;
  active?: boolean;
  children: ReactNode;
}

export function StageCard({ label, active, children }: StageCardProps) {
  return (
    <div
      style={{
        padding: '6px 8px',
        background: 'var(--color-bg-card)',
        borderLeft: active
          ? '2px solid var(--color-tars-active)'
          : '2px solid var(--color-border)',
        marginBottom: 4,
      }}
    >
      <div
        style={{
          fontSize: 9,
          color: active ? 'var(--color-tars-active)' : 'var(--color-text-dim)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginBottom: 4,
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}

export function StageRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, lineHeight: 1.6 }}>
      <span style={{ color: 'var(--color-text-dim)' }}>{label}</span>
      <span style={{ color: color ?? 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}

export function StageBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div style={{ height: 3, background: 'var(--color-bg-primary)', borderRadius: 1, marginTop: 2 }}>
      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 1, transition: 'width 0.3s' }} />
    </div>
  );
}
