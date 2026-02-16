import { useCallback, useRef, useState } from 'react';
import { usePipeline } from '../pipeline/use-pipeline';
import { NotificationCard } from './notification-card';

export function InboxPanel() {
  const { state, dispatch, pipeline } = usePipeline();
  const wasRunningRef = useRef(false);
  const [resolving, setResolving] = useState<
    Map<string, 'engaged' | 'dismissed'>
  >(new Map());

  const handleEngage = useCallback(
    (eventId: string) => {
      setResolving((prev) => new Map(prev).set(eventId, 'engaged'));
      pipeline?.feedbackEngage(eventId);
      if (pipeline) {
        dispatch({
          type: 'STAGE_UPDATED',
          stageStates: pipeline.getStageStates(),
        });
      }
      setTimeout(() => {
        dispatch({ type: 'USER_ENGAGED', eventId });
        setResolving((prev) => {
          const next = new Map(prev);
          next.delete(eventId);
          return next;
        });
        if (wasRunningRef.current) {
          wasRunningRef.current = false;
          dispatch({ type: 'TOGGLE_RUNNING' });
        }
      }, 300);
    },
    [pipeline, dispatch]
  );

  const handleDismiss = useCallback(
    (eventId: string) => {
      setResolving((prev) => new Map(prev).set(eventId, 'dismissed'));
      pipeline?.feedbackDismiss(eventId);
      if (pipeline) {
        dispatch({
          type: 'STAGE_UPDATED',
          stageStates: pipeline.getStageStates(),
        });
      }
      setTimeout(() => {
        dispatch({ type: 'USER_DISMISSED', eventId });
        setResolving((prev) => {
          const next = new Map(prev);
          next.delete(eventId);
          return next;
        });
        if (wasRunningRef.current) {
          wasRunningRef.current = false;
          dispatch({ type: 'TOGGLE_RUNNING' });
        }
      }, 300);
    },
    [pipeline, dispatch]
  );

  const handleHoverStart = useCallback(() => {
    if (state.running) {
      wasRunningRef.current = true;
      dispatch({ type: 'TOGGLE_RUNNING' });
    }
  }, [state.running, dispatch]);

  const handleHoverEnd = useCallback(() => {
    if (wasRunningRef.current) {
      wasRunningRef.current = false;
      dispatch({ type: 'TOGGLE_RUNNING' });
    }
  }, [dispatch]);

  const alerts = state.triaged.filter((t) => t.action === 'alert');
  const queued = state.triaged.filter((t) => t.action === 'queue');
  const archived = state.triaged.filter(
    (t) => t.action === 'archive' || t.action === 'dismiss'
  );

  return (
    <div className="flex flex-col gap-2 overflow-y-auto rounded-lg border border-border-default bg-bg-card p-3 min-w-0">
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
              resolving={resolving.get(item.event.id) ?? null}
              onEngage={handleEngage}
              onDismiss={handleDismiss}
              onHoverStart={handleHoverStart}
              onHoverEnd={handleHoverEnd}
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
              resolving={resolving.get(item.event.id) ?? null}
              onEngage={handleEngage}
              onDismiss={handleDismiss}
              onHoverStart={handleHoverStart}
              onHoverEnd={handleHoverEnd}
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
              resolving={resolving.get(item.event.id) ?? null}
              onEngage={handleEngage}
              onDismiss={handleDismiss}
              onHoverStart={handleHoverStart}
              onHoverEnd={handleHoverEnd}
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
