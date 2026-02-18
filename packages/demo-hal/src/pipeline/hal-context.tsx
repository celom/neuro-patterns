import { createContext } from 'react';
import type { HalAppState, HalAction } from './hal-reducer';
import type { HalPipeline } from './create-hal-pipeline';
import type { PlotBeatId } from '../domain/types';
import { INITIAL_STATE } from './hal-reducer';

export interface HalContextValue {
  state: HalAppState;
  dispatch: React.Dispatch<HalAction>;
  pipeline: HalPipeline | null;
  jumpToBeat: (beatId: PlotBeatId) => void;
}

export const HalContext = createContext<HalContextValue>({
  state: INITIAL_STATE,
  dispatch: () => undefined,
  pipeline: null,
  jumpToBeat: () => undefined,
});
