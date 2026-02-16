import { usePipeline } from '../pipeline/use-pipeline';
import type { NotificationChannel } from '../domain/types';

const CHANNEL_BADGE: Record<NotificationChannel, { label: string; color: string }> = {
  email: { label: 'Email', color: 'bg-blue-500/20 text-blue-300' },
  slack: { label: 'Slack', color: 'bg-purple-500/20 text-purple-300' },
  calendar: { label: 'Cal', color: 'bg-orange-500/20 text-orange-300' },
  github: { label: 'GH', color: 'bg-gray-500/20 text-gray-300' },
  system: { label: 'Sys', color: 'bg-red-500/20 text-red-300' },
};

export function EventStream() {
  const { state } = usePipeline();

  return (
    <div className="flex flex-col gap-1 overflow-y-auto rounded-lg border border-border-default bg-bg-card p-3 min-w-0">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1">
        Incoming Events
      </h3>
      {state.events.length === 0 && (
        <p className="text-xs text-text-secondary italic">
          Press Play to start...
        </p>
      )}
      {state.events.slice(0, 20).map((evt) => {
        const badge = CHANNEL_BADGE[evt.channel];
        return (
          <div
            key={evt.id}
            className="flex flex-col gap-0.5 p-1.5 rounded bg-bg-primary/50 text-xs"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${badge.color}`}
              >
                {badge.label}
              </span>
              <span className="text-text-secondary text-[10px] break-words min-w-0">
                {evt.sender}
              </span>
            </div>
            <span className="text-text-primary font-medium break-words">
              {evt.title}
            </span>
          </div>
        );
      })}
    </div>
  );
}
