import { useContext } from 'react';
import { PipelineContext } from './pipeline-context';

export function usePipeline() {
  const ctx = useContext(PipelineContext);
  if (!ctx.pipeline) {
    throw new Error('usePipeline must be used within a PipelineProvider');
  }
  return ctx;
}
