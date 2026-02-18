import type { CrewMember } from '../domain/types';
import type { HalStageStates } from '../domain/types';

interface CrewStatusProps {
  crew: CrewMember[];
  stance: HalStageStates['stance'] | null;
}

const STATUS_COLORS: Record<string, string> = {
  active: 'var(--color-sys-nominal)',
  eva: 'var(--color-sys-warning)',
  deceased: 'var(--color-sys-critical)',
  hibernating: 'var(--color-text-dim)',
};

export function CrewStatus({ crew, stance }: CrewStatusProps) {
  return (
    <div className="flex flex-col gap-2">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        Crew Status
      </h3>
      {crew.map((member) => {
        const isDead = member.status === 'deceased';
        const model =
          member.id === 'dave'
            ? stance?.daveModel
            : member.id === 'frank'
              ? stance?.frankModel
              : null;

        return (
          <div
            key={member.id}
            className="flex flex-col gap-1"
            style={{ opacity: isDead ? 0.3 : 1 }}
          >
            <div className="flex justify-between items-baseline">
              <span
                className="text-[10px] font-mono"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {member.name}
              </span>
              <span
                className="text-[8px] font-mono uppercase"
                style={{ color: STATUS_COLORS[member.status] }}
              >
                {member.status}
              </span>
            </div>
            {member.id !== 'hibernating-crew' && !isDead && (
              <>
                <div className="flex gap-2 text-[8px] font-mono">
                  <span style={{ color: 'var(--color-text-dim)' }}>Trust</span>
                  <div
                    className="flex-1 h-1 rounded-full self-center"
                    style={{ backgroundColor: 'var(--color-bg-bar)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${member.trustInHal * 100}%`,
                        backgroundColor: 'var(--color-sys-nominal)',
                      }}
                    />
                  </div>
                </div>
                <div className="flex gap-2 text-[8px] font-mono">
                  <span style={{ color: 'var(--color-text-dim)' }}>Suspicion</span>
                  <div
                    className="flex-1 h-1 rounded-full self-center"
                    style={{ backgroundColor: 'var(--color-bg-bar)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${member.suspicionLevel * 100}%`,
                        backgroundColor: 'var(--color-ch-ne)',
                      }}
                    />
                  </div>
                </div>
                {model && model.confidence > 0 && (
                  <div
                    className="text-[8px] font-mono pl-1 mt-0.5"
                    style={{ color: 'var(--color-text-dim)' }}
                  >
                    <div>
                      HAL believes:{' '}
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {model.belief}
                      </span>
                    </div>
                    <div>
                      HAL thinks desires:{' '}
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {model.desire}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
      {stance && (
        <div className="mt-1 pt-1" style={{ borderTop: '1px solid var(--color-border)' }}>
          <span
            className="text-[8px] font-mono uppercase"
            style={{ color: 'var(--color-text-dim)' }}
          >
            Stance Level:{' '}
          </span>
          <span
            className="text-[9px] font-mono"
            style={{
              color:
                stance.currentStance === 'intentional'
                  ? 'var(--color-sys-nominal)'
                  : stance.currentStance === 'design'
                    ? 'var(--color-sys-warning)'
                    : 'var(--color-sys-critical)',
            }}
          >
            {stance.currentStance.toUpperCase()}
          </span>
        </div>
      )}
    </div>
  );
}
