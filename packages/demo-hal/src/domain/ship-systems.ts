import type { SystemReading, SystemId } from './types';

export const NOMINAL_READINGS: Record<
  SystemId,
  { label: string; nominal: number }
> = {
  'life-support': { label: 'Life Support', nominal: 98 },
  navigation: { label: 'Navigation', nominal: 95 },
  communications: { label: 'Communications', nominal: 92 },
  telescope: { label: 'Telescope Array', nominal: 90 },
  propulsion: { label: 'Propulsion', nominal: 97 },
  'pod-bay': { label: 'Pod Bay', nominal: 99 },
};

export function createInitialSystems(): SystemReading[] {
  return (Object.entries(NOMINAL_READINGS) as [SystemId, { label: string; nominal: number }][]).map(
    ([id, config]) => ({
      systemId: id,
      nominal: config.nominal,
      actual: config.nominal,
      label: config.label,
      status: 'nominal' as const,
    })
  );
}

export function jitterSystems(systems: SystemReading[]): SystemReading[] {
  return systems.map((s) => {
    if (s.status === 'offline') return s;
    const jitter = (Math.random() - 0.5) * 2;
    const actual = Math.max(0, Math.min(100, s.actual + jitter));
    return {
      ...s,
      actual,
      status:
        actual >= s.nominal * 0.9
          ? ('nominal' as const)
          : actual >= s.nominal * 0.6
            ? ('warning' as const)
            : ('critical' as const),
    };
  });
}
