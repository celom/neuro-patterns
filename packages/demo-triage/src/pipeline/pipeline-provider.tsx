import { useReducer, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { PipelineContext } from './pipeline-context';
import { pipelineReducer, INITIAL_STATE } from './pipeline-reducer';
import { createTriagePipeline, type TriagePipeline } from './create-pipeline';
import { createEventGenerator } from '../simulation/event-generator';

const CONSOLIDATION_INTERVAL = 10; // consolidate every N events

export function PipelineProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(pipelineReducer, INITIAL_STATE);

  const pipelineRef = useRef<TriagePipeline | null>(null);
  const generatorRef = useRef(createEventGenerator());
  const tickCountRef = useRef(0);

  if (!pipelineRef.current) {
    pipelineRef.current = createTriagePipeline();
  }

  const processTick = useCallback(() => {
    const pipeline = pipelineRef.current;
    if (!pipeline) return;

    const event = generatorRef.current.next();
    dispatch({ type: 'EVENT_ARRIVED', event });

    const result = pipeline.process(event);
    dispatch({ type: 'EVENT_TRIAGED', result });
    dispatch({ type: 'STAGE_UPDATED', stageStates: pipeline.getStageStates() });

    tickCountRef.current++;
    if (tickCountRef.current % CONSOLIDATION_INTERVAL === 0) {
      pipeline.consolidate();
      dispatch({ type: 'CONSOLIDATION_CYCLE' });
    }
  }, []);

  useEffect(() => {
    if (!state.running) return;

    const intervalMs = 2000 / state.speed;
    const id = setInterval(processTick, intervalMs);
    return () => clearInterval(id);
  }, [state.running, state.speed, processTick]);

  const handleEngage = useCallback((eventId: string) => {
    pipelineRef.current?.feedbackEngage(eventId);
    dispatch({ type: 'USER_ENGAGED', eventId });
  }, []);

  const handleDismiss = useCallback((eventId: string) => {
    pipelineRef.current?.feedbackDismiss(eventId);
    dispatch({ type: 'USER_DISMISSED', eventId });
  }, []);

  const handleReset = useCallback(() => {
    pipelineRef.current = createTriagePipeline();
    generatorRef.current = createEventGenerator();
    tickCountRef.current = 0;
    dispatch({ type: 'RESET' });
  }, []);

  return (
    <PipelineContext.Provider
      value={{
        state,
        dispatch,
        pipeline: pipelineRef.current,
      }}
    >
      {children}
    </PipelineContext.Provider>
  );
}

export { type TriagePipeline };
export { usePipeline } from './use-pipeline';
