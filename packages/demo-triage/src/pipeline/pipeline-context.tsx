import { createContext } from 'react';
import type { PipelineState, PipelineAction } from './pipeline-reducer';
import type { TriagePipeline } from './create-pipeline';
import { INITIAL_STATE } from './pipeline-reducer';

export interface PipelineContextValue {
  state: PipelineState;
  dispatch: React.Dispatch<PipelineAction>;
  pipeline: TriagePipeline | null;
}

export const PipelineContext = createContext<PipelineContextValue>({
  state: INITIAL_STATE,
  dispatch: () => undefined,
  pipeline: null,
});
