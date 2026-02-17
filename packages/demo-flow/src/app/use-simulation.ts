import { useState, useCallback, useEffect, useRef } from 'react';

export interface SimControls<S> {
  state: S;
  stepCount: number;
  isPlaying: boolean;
  step: () => void;
  play: () => void;
  pause: () => void;
  reset: () => void;
  speed: number;
  setSpeed: (ms: number) => void;
}

export function useSimulation<S>(
  init: () => S,
  stepFn: (s: S) => S,
  defaultSpeed = 600
): SimControls<S> {
  const [state, setState] = useState(init);
  const [isPlaying, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(defaultSpeed);
  const [stepCount, setStepCount] = useState(0);

  const fnRef = useRef(stepFn);
  fnRef.current = stepFn;
  const initRef = useRef(init);
  initRef.current = init;

  const doStep = useCallback(() => {
    setState((s) => fnRef.current(s));
    setStepCount((n) => n + 1);
  }, []);

  const reset = useCallback(() => {
    setState(initRef.current());
    setStepCount(0);
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(doStep, speed);
    return () => clearInterval(id);
  }, [isPlaying, speed, doStep]);

  return {
    state,
    stepCount,
    isPlaying,
    step: doStep,
    play: () => setPlaying(true),
    pause: () => setPlaying(false),
    reset,
    speed,
    setSpeed,
  };
}
