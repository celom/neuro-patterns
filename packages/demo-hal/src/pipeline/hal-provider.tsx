import {
  useReducer,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { HalContext } from './hal-context';
import { halReducer, INITIAL_STATE } from './hal-reducer';
import { createHalPipeline, type HalPipeline } from './create-hal-pipeline';
import { createSimulationEngine } from '../simulation/simulation-engine';
import type { PlotBeatId } from '../domain/types';

export function HalProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(halReducer, INITIAL_STATE);

  const pipelineRef = useRef<HalPipeline | null>(null);
  const engineRef = useRef(createSimulationEngine());

  if (!pipelineRef.current) {
    pipelineRef.current = createHalPipeline();
  }

  const processTick = useCallback(() => {
    const pipeline = pipelineRef.current;
    if (!pipeline) return;

    const engine = engineRef.current;
    const result = engine.step(state.simulation, pipeline);

    dispatch({
      type: 'TICK',
      simulation: result.state,
      stageStates: result.stageStates,
    });
  }, [state.simulation]);

  useEffect(() => {
    if (!state.running) return;
    const intervalMs = 2000 / state.speed;
    const id = setInterval(processTick, intervalMs);
    return () => clearInterval(id);
  }, [state.running, state.speed, processTick]);

  const jumpToBeat = useCallback(
    (beatId: PlotBeatId) => {
      const pipeline = pipelineRef.current;
      if (!pipeline) return;
      const engine = engineRef.current;
      const result = engine.jumpToBeat(state.simulation, beatId, pipeline);
      dispatch({
        type: 'JUMP_TO_BEAT',
        simulation: result.state,
        stageStates: result.stageStates,
      });
    },
    [state.simulation]
  );

  return (
    <HalContext.Provider
      value={{
        state,
        dispatch,
        pipeline: pipelineRef.current,
        jumpToBeat,
      }}
    >
      {children}
    </HalContext.Provider>
  );
}
