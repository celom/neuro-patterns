import { useCallback, useRef, useState } from 'react';
import type { TickTrace } from '@neuro-patterns/cognitive-loop';
import type { SensorReading } from '../domain/types';
import { createSignalGenerator } from '../domain/signal-generator';
import { createMonitor } from '../pipeline/create-monitor';

export interface MonitorState {
  traces: TickTrace<SensorReading>[];
  isRunning: boolean;
  tickCount: number;
}

const MAX_TRACES = 200;

export function useMonitor() {
  const [state, setState] = useState<MonitorState>({
    traces: [],
    isRunning: false,
    tickCount: 0,
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const loopRef = useRef<ReturnType<typeof createMonitor> | null>(null);
  const tracesRef = useRef<TickTrace<SensorReading>[]>([]);

  const start = useCallback(() => {
    if (intervalRef.current) return;

    const generator = createSignalGenerator();
    const loop = createMonitor({
      generator,
      channel: 'sensor-alpha',
    });
    loopRef.current = loop;
    tracesRef.current = [];

    setState((s) => ({ ...s, isRunning: true, traces: [], tickCount: 0 }));

    intervalRef.current = setInterval(() => {
      const trace = loop.tick();
      const traces = tracesRef.current;
      traces.push(trace);
      if (traces.length > MAX_TRACES) traces.shift();
      tracesRef.current = traces;

      setState({
        traces: [...traces],
        isRunning: true,
        tickCount: loop.tickCount,
      });
    }, 100);
  }, []);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    loopRef.current = null;
    setState((s) => ({ ...s, isRunning: false }));
  }, []);

  const toggle = useCallback(() => {
    if (state.isRunning) {
      stop();
    } else {
      start();
    }
  }, [state.isRunning, start, stop]);

  return { ...state, start, stop, toggle };
}
