import { useCallback } from 'react';
import { usePipeline } from '../pipeline/use-pipeline';
import { NotificationCard } from './notification-card';

export function InboxPanel() {
  const { state, dispatch, pipeline } = usePipeline();

  const handleEngage = useCallback(
    (eventId: string) => {
      pipeline?.feedbackEngage(eventId);
      dispatch({ type: 'USER_ENGAGED', eventId });
    },
    [pipeline, dispatch]
  );

  const handleDismiss = useCallback(
    (eventId: string) => {
      pipeline?.feedbackDismiss(eventId);
      dispatch({ type: 'USER_DISMISSED', eventId });
    },
    [pipeline, dispatch]
  );

  const alerts = state.triaged.filter((t) => t.action === 'alert');
  const queued = state.triaged.filter((t) => t.action === 'queue');
  const archived = state.triaged.filter(
    (t) => t.action === 'archive' || t.action === 'dismiss'
  );

  return (
    <div className="w-[240px] flex-shrink-0 flex flex-col gap-2 overflow-y-auto rounded-lg border border-border-default bg-bg-card p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1">
        Triaged Inbox
      </h3>

      {state.triaged.length === 0 && (
        <p className="text-xs text-text-secondary italic">
          No notifications yet...
        </p>
      )}

      {alerts.length > 0 && (
        <Section label="Alerts" count={alerts.length} color="text-red-400">
          {alerts.slice(0, 5).map((item) => (
            <NotificationCard
              key={item.event.id}
              item={item}
              onEngage={handleEngage}
              onDismiss={handleDismiss}
            />
          ))}
        </Section>
      )}

      {queued.length > 0 && (
        <Section label="Queued" count={queued.length} color="text-amber-400">
          {queued.slice(0, 5).map((item) => (
            <NotificationCard
              key={item.event.id}
              item={item}
              onEngage={handleEngage}
              onDismiss={handleDismiss}
            />
          ))}
        </Section>
      )}

      {archived.length > 0 && (
        <Section
          label="Archived"
          count={archived.length}
          color="text-blue-400"
        >
          {archived.slice(0, 3).map((item) => (
            <NotificationCard
              key={item.event.id}
              item={item}
              onEngage={handleEngage}
              onDismiss={handleDismiss}
            />
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({
  label,
  count,
  color,
  children,
}: {
  label: string;
  count: number;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className={`text-[10px] font-semibold uppercase ${color}`}>
          {label}
        </span>
        <span className="text-[10px] text-text-secondary">{count}</span>
      </div>
      {children}
    </div>
  );
}
