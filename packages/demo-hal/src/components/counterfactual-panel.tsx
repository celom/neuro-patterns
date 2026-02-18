import type { HalStageStates } from '../domain/types';

interface CounterfactualPanelProps {
  counterfactual: HalStageStates['counterfactual'];
}

export function CounterfactualPanel({ counterfactual }: CounterfactualPanelProps) {
  const maxContrast = Math.max(1, ...counterfactual.scenarios.map((s) => s.contrastiveValue));

  return (
    <div className="flex flex-col gap-1.5">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        What If...
      </h3>
      {counterfactual.scenarios.map((scenario, i) => {
        const pct = (Math.abs(scenario.contrastiveValue) / maxContrast) * 100;
        const intensity = Math.abs(scenario.contrastiveValue) / 100;

        return (
          <div key={i} className="flex flex-col gap-0.5">
            <span
              className="text-[9px] font-mono leading-tight"
              style={{
                color: `oklch(${0.55 + intensity * 0.15} 0.18 ${60 - intensity * 35})`,
              }}
            >
              {scenario.description}
            </span>
            <div className="flex items-center gap-1.5">
              <div
                className="flex-1 h-1 rounded-full"
                style={{ backgroundColor: 'var(--color-bg-bar)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: `oklch(0.60 0.20 ${60 - intensity * 35})`,
                  }}
                />
              </div>
              <span
                className="text-[8px] font-mono tabular-nums w-6 text-right"
                style={{ color: 'var(--color-text-dim)' }}
              >
                {Math.round(Math.abs(scenario.contrastiveValue))}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
