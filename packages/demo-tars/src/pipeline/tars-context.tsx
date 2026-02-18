import { createContext } from 'react';
import type { TarsState, TarsPersonalityParam } from '../domain/types';
import { INITIAL_STATE } from './tars-reducer';

export interface TarsContextValue {
  state: TarsState;
  sendMessage: (text: string) => void;
  setPersonality: (param: TarsPersonalityParam, value: number) => void;
  resetSession: () => void;
}

// eslint-disable-next-line @typescript-eslint/no-empty-function
const noop = () => {};

export const TarsContext = createContext<TarsContextValue>({
  state: INITIAL_STATE,
  sendMessage: noop,
  setPersonality: noop,
  resetSession: noop,
});
