import { useContext } from 'react';
import { HalContext, type HalContextValue } from './hal-context';

export function useHal(): HalContextValue {
  const ctx = useContext(HalContext);
  if (!ctx.pipeline) {
    throw new Error('useHal must be used within a HalProvider');
  }
  return ctx;
}
