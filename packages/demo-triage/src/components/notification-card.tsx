import type { TriagedNotification, NotificationChannel } from '../domain/types';

const CHANNEL_BADGE: Record<NotificationChannel, { label: string; color: string }> = {
  email: { label: 'Email', color: 'bg-blue-500/20 text-blue-300' },
  slack: { label: 'Slack', color: 'bg-purple-500/20 text-purple-300' },
  calendar: { label: 'Cal', color: 'bg-orange-500/20 text-orange-300' },
  github: { label: 'GH', color: 'bg-gray-500/20 text-gray-300' },
  system: { label: 'Sys', color: 'bg-red-500/20 text-red-300' },
};

const ACTION_COLOR: Record<string, string> = {
  alert: 'bg-red-500',
  queue: 'bg-amber-500',
  archive: 'bg-blue-500',
  dismiss: 'bg-gray-500',
};

interface NotificationCardProps {
  item: TriagedNotification;
  resolving?: 'engaged' | 'dismissed' | null;
  onEngage: (id: string) => void;
  onDismiss: (id: string) => void;
  onHoverStart?: () => void;
  onHoverEnd?: () => void;
}

export function NotificationCard({
  item,
  resolving,
  onEngage,
  onDismiss,
  onHoverStart,
  onHoverEnd,
}: NotificationCardProps) {
  const badge = CHANNEL_BADGE[item.event.channel];
  const barColor = ACTION_COLOR[item.action] ?? 'bg-gray-500';

  return (
    <div
      className={`flex flex-col gap-1.5 p-2 rounded-md text-xs transition-all duration-300 ${
        resolving === 'engaged'
          ? 'bg-emerald-500/20 ring-1 ring-emerald-500/40 opacity-0 scale-95'
          : resolving === 'dismissed'
            ? 'bg-gray-500/20 ring-1 ring-gray-500/40 opacity-0 scale-95'
            : 'bg-bg-primary/50'
      }`}
      onMouseEnter={onHoverStart}
      onMouseLeave={onHoverEnd}
    >
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="flex items-start gap-1.5 min-w-0 flex-1">
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${badge.color}`}
          >
            {badge.label}
          </span>
          <span className="font-medium break-words min-w-0">
            {item.event.title}
          </span>
        </div>
        <span className="text-[10px] text-text-secondary uppercase font-semibold shrink-0">
          {item.action}
        </span>
      </div>

      {/* Priority bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 rounded-full bg-bg-secondary overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${item.priorityScore}%` }}
          />
        </div>
        <span className="font-mono text-[10px] text-text-secondary w-6 text-right">
          {Math.round(item.priorityScore)}
        </span>
      </div>

      {/* Actions */}
      <div className="flex gap-1.5">
        <button
          onClick={() => onEngage(item.event.id)}
          disabled={!!resolving}
          className="flex-1 py-0.5 rounded bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors text-[10px] font-medium"
        >
          Engage
        </button>
        <button
          onClick={() => onDismiss(item.event.id)}
          disabled={!!resolving}
          className="flex-1 py-0.5 rounded bg-gray-500/15 text-gray-400 hover:bg-gray-500/25 disabled:opacity-50 transition-colors text-[10px] font-medium"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
