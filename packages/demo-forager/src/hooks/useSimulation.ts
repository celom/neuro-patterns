// ---------------------------------------------------------------------------
// useSimulation — React hook for the cognitive loop lifecycle
// ---------------------------------------------------------------------------

import type { PatternSlot, TickTrace } from '@celom/cognitive-loop';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type ForagerLoop, createForagerLoop } from '../domain/topology';
import type { ForagerState, WorldConfig } from '../simulation/types';
import { DEFAULT_WORLD_CONFIG } from '../simulation/types';
import { World } from '../simulation/world';

export interface SimulationState {
  running: boolean;
  tickRate: number; // ticks per second
  tickCount: number;
  trace: TickTrace<ForagerState> | null;
  traceHistory: TickTrace<ForagerState>[];
  world: World | null;
  creatureAlive: boolean;
}

export interface SimulationControls {
  start: () => void;
  pause: () => void;
  step: () => void;
  reset: () => void;
  setTickRate: (rate: number) => void;
  triggerRegimeChange: () => void;
  setDisabledSlots: (slots: Set<PatternSlot>) => void;
}

const MAX_HISTORY = 100;

export function useSimulation(
  config: WorldConfig = DEFAULT_WORLD_CONFIG,
): [SimulationState, SimulationControls] {
  const [state, setState] = useState<SimulationState>({
    running: false,
    tickRate: 2,
    tickCount: 0,
    trace: null,
    traceHistory: [],
    world: null,
    creatureAlive: true,
  });

  const loopRef = useRef<ForagerLoop | null>(null);
  const worldRef = useRef<World | null>(null);
  const runningRef = useRef(false);
  const tickRateRef = useRef(2);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const disabledSlotsRef = useRef<Set<PatternSlot>>(new Set());

  // Initialize on mount
  useEffect(() => {
    const world = new World(config);
    worldRef.current = world;

    const foragerLoop = createForagerLoop(world, undefined, disabledSlotsRef.current);
    loopRef.current = foragerLoop;

    setState((prev) => ({ ...prev, world }));

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const executeTick = useCallback(() => {
    if (!loopRef.current || !worldRef.current) return;
    if (!worldRef.current.creature.alive) {
      runningRef.current = false;
      setState((prev) => ({ ...prev, running: false, creatureAlive: false }));
      return;
    }

    const trace = loopRef.current.loop.tick();
    setState((prev) => ({
      ...prev,
      tickCount: loopRef.current!.loop.tickCount,
      trace,
      traceHistory: [...prev.traceHistory.slice(-(MAX_HISTORY - 1)), trace],
      creatureAlive: worldRef.current!.creature.alive,
    }));
  }, []);

  const startInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    const ms = Math.max(16, Math.round(1000 / tickRateRef.current));
    intervalRef.current = setInterval(() => {
      if (runningRef.current) executeTick();
    }, ms);
  }, [executeTick]);

  const start = useCallback(() => {
    runningRef.current = true;
    setState((prev) => ({ ...prev, running: true }));
    startInterval();
  }, [startInterval]);

  const pause = useCallback(() => {
    runningRef.current = false;
    if (intervalRef.current) clearInterval(intervalRef.current);
    setState((prev) => ({ ...prev, running: false }));
  }, []);

  const step = useCallback(() => {
    if (runningRef.current) pause();
    executeTick();
  }, [executeTick, pause]);

  const reset = useCallback(() => {
    pause();
    if (worldRef.current) {
      worldRef.current.reset();
      const world = worldRef.current;
      const foragerLoop = createForagerLoop(world, undefined, disabledSlotsRef.current);
      loopRef.current = foragerLoop;

      setState({
        running: false,
        tickRate: tickRateRef.current,
        tickCount: 0,
        trace: null,
        traceHistory: [],
        world,
        creatureAlive: true,
      });
    }
  }, [pause]);

  const setTickRate = useCallback(
    (rate: number) => {
      tickRateRef.current = rate;
      setState((prev) => ({ ...prev, tickRate: rate }));
      if (runningRef.current) startInterval();
    },
    [startInterval],
  );

  const triggerRegimeChange = useCallback(() => {
    if (worldRef.current) {
      worldRef.current.triggerRegimeChange();
    }
  }, []);

  const setDisabledSlots = useCallback(
    (slots: Set<PatternSlot>) => {
      disabledSlotsRef.current = slots;
      // Rebuild the loop with new topology
      if (worldRef.current) {
        const world = worldRef.current;
        const foragerLoop = createForagerLoop(world, undefined, slots);
        loopRef.current = foragerLoop;
      }
    },
    [],
  );

  return [
    state,
    { start, pause, step, reset, setTickRate, triggerRegimeChange, setDisabledSlots },
  ];
}
