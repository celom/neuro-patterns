import { useContext } from 'react';
import { TarsContext } from './tars-context';

export function useTars() {
  return useContext(TarsContext);
}
