import { useState, useCallback, useRef, useEffect } from 'react';
import { createTickSimulator } from '../engine/tick-simulator';
import {
  createMicroAdapter,
  DEFAULT_CONFIG,
} from '../engine/micro-adapter';
import {
  createFinnhubFeed,
  type FeedStatus,
} from '../engine/finnhub-feed';
import { createOandaFeed } from '../engine/oanda-feed';
import { createOandaBroker, type OandaBroker } from '../engine/oanda-broker';
import type { EngineSnapshot, DiagnosticEvent, SessionData } from '../engine/types';

const MAX_HISTORY = 300;
const MAX_EVENTS = 500;
const STORAGE_KEY = 'neuro-forex-session';

const SPEEDS = [
  { label: '0.5x', ms: 120 },
  { label: '1x', ms: 60 },
  { label: '2x', ms: 30 },
  { label: '5x', ms: 12 },
] as const;

export type SpeedOption = (typeof SPEEDS)[number];
export type FeedMode = 'simulated' | 'live' | 'oanda';

export { SPEEDS };

const FINNHUB_SYMBOL = 'OANDA:EUR_USD';
const OANDA_INSTRUMENT = 'EUR_USD';

export interface OandaCredentials {
  apiToken: string;
  accountId: string;
  environment: 'practice' | 'live';
  units: number;
}

export function useForexEngine() {
  const [history, setHistory] = useState<EngineSnapshot[]>([]);
  const [running, setRunning] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [mode, setMode] = useState<FeedMode>('simulated');
  const [apiKey, setApiKey] = useState(
    () => (import.meta.env.VITE_FINNHUB_API_KEY as string) ?? ''
  );
  const [oandaCreds, setOandaCreds] = useState<OandaCredentials>({
    apiToken: (import.meta.env.VITE_OANDA_API_TOKEN as string) ?? '',
    accountId: (import.meta.env.VITE_OANDA_ACCOUNT_ID as string) ?? '',
    environment: 'practice',
    units: 100,
  });
  const [feedStatus, setFeedStatus] = useState<FeedStatus>('disconnected');
  const [feedError, setFeedError] = useState<string | null>(null);
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [brokerError, setBrokerError] = useState<string | null>(null);

  const initEngine = useCallback(() => {
    const engine = createMicroAdapter(DEFAULT_CONFIG);
    if (unsubRef.current) unsubRef.current();
    unsubRef.current = engine.onEvent((evt) => {
      setEvents((prev) => {
        const next = [...prev, evt];
        return next.length > MAX_EVENTS ? next.slice(-MAX_EVENTS) : next;
      });
    });
    return engine;
  }, []);

  const engineRef = useRef<ReturnType<typeof createMicroAdapter>>(null!);
  const unsubRef = useRef<(() => void) | null>(null);
  if (!engineRef.current) {
    engineRef.current = initEngine();
  }
  const simRef = useRef(
    createTickSimulator({
      basePrice: 1.085,
      minRegimeTicks: 25,
      maxRegimeTicks: 60,
    })
  );
  const feedRef = useRef<ReturnType<typeof createFinnhubFeed> | ReturnType<typeof createOandaFeed> | null>(null);
  const brokerRef = useRef<OandaBroker | null>(null);

  // Push a price into the engine and append to history
  const pushPrice = useCallback((price: number) => {
    const snapshot = engineRef.current.step(price);
    setHistory((prev) => {
      const next = [...prev, snapshot];
      return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
    });
  }, []);

  // Simulated step
  const step = useCallback(() => {
    const tick = simRef.current.nextTick();
    pushPrice(tick.price);
  }, [pushPrice]);

  const start = useCallback(() => setRunning(true), []);
  const stop = useCallback(() => setRunning(false), []);

  const reset = useCallback(() => {
    setRunning(false);
    // Disconnect live feed if active
    if (feedRef.current) {
      feedRef.current.disconnect();
      feedRef.current = null;
      setFeedStatus('disconnected');
    }
    brokerRef.current = null;
    setBrokerError(null);
    simRef.current.reset();
    engineRef.current = initEngine();
    setHistory([]);
    setEvents([]);
  }, [initEngine]);

  const switchMode = useCallback(
    (newMode: FeedMode) => {
      // Stop and clean up before switching
      setRunning(false);
      if (feedRef.current) {
        feedRef.current.disconnect();
        feedRef.current = null;
        setFeedStatus('disconnected');
      }
      brokerRef.current = null;
      setBrokerError(null);
      engineRef.current = initEngine();
      setHistory([]);
      setEvents([]);
      setFeedError(null);
      setMode(newMode);
    },
    [initEngine]
  );

  // Simulated mode: interval-driven
  useEffect(() => {
    if (mode !== 'simulated' || !running) return;
    const id = setInterval(step, SPEEDS[speedIdx].ms);
    return () => clearInterval(id);
  }, [mode, running, step, speedIdx]);

  // Live mode (Finnhub): WebSocket-driven
  useEffect(() => {
    if (mode !== 'live' || !running) return;

    if (!apiKey) {
      setFeedError('API key required');
      setRunning(false);
      return;
    }

    const feed = createFinnhubFeed({ apiKey, symbol: FINNHUB_SYMBOL });
    feedRef.current = feed;
    setFeedStatus('connecting');
    setFeedError(null);

    // Throttle: process at most 1 tick per 50ms
    let lastTickTime = 0;

    feed.connect((price: number) => {
      const now = Date.now();
      if (now - lastTickTime < 50) return;
      lastTickTime = now;
      pushPrice(price);
    });

    // Poll feed status
    const statusPoll = setInterval(() => {
      setFeedStatus(feed.status);
      if (feed.lastError) {
        setFeedError(feed.lastError);
      }
    }, 500);

    return () => {
      clearInterval(statusPoll);
      feed.disconnect();
      feedRef.current = null;
      setFeedStatus('disconnected');
    };
  }, [mode, running, apiKey, pushPrice]);

  // OANDA mode: streaming prices + broker execution
  useEffect(() => {
    if (mode !== 'oanda' || !running) return;

    if (!oandaCreds.apiToken || !oandaCreds.accountId) {
      setFeedError('OANDA API token and account ID required');
      setRunning(false);
      return;
    }

    // Set up price feed
    const feed = createOandaFeed({
      apiToken: oandaCreds.apiToken,
      accountId: oandaCreds.accountId,
      instrument: OANDA_INSTRUMENT,
      environment: oandaCreds.environment,
    });
    feedRef.current = feed;
    setFeedStatus('connecting');
    setFeedError(null);

    // Set up broker for order execution
    const broker = createOandaBroker({
      apiToken: oandaCreds.apiToken,
      accountId: oandaCreds.accountId,
      instrument: OANDA_INSTRUMENT,
      environment: oandaCreds.environment,
      units: oandaCreds.units,
    });
    brokerRef.current = broker;

    // Forward engine events to the broker
    const unsubBroker = engineRef.current.onEvent((evt) => {
      broker.handleEvent(evt);
      if (broker.lastError) {
        setBrokerError(broker.lastError);
      }
    });

    // Throttle: process at most 1 tick per 50ms
    let lastTickTime = 0;

    feed.connect((price: number) => {
      const now = Date.now();
      if (now - lastTickTime < 50) return;
      lastTickTime = now;
      pushPrice(price);
    });

    // Poll feed status
    const statusPoll = setInterval(() => {
      setFeedStatus(feed.status);
      if (feed.lastError) {
        setFeedError(feed.lastError);
      }
      if (broker.lastError) {
        setBrokerError(broker.lastError);
      }
    }, 500);

    return () => {
      clearInterval(statusPoll);
      unsubBroker();
      feed.disconnect();
      feedRef.current = null;
      brokerRef.current = null;
      setFeedStatus('disconnected');
    };
  }, [mode, running, oandaCreds, pushPrice]);

  const latest = history.length > 0 ? history[history.length - 1] : null;

  // --- Session persistence ---
  const [hasSavedSession, setHasSavedSession] = useState(
    () => localStorage.getItem(STORAGE_KEY) !== null
  );

  const saveSession = useCallback(() => {
    const data = engineRef.current.exportSession();
    // Attach events from React state (engine doesn't track them)
    data.events = events.slice(-MAX_EVENTS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    setHasSavedSession(true);
  }, [events]);

  const loadSession = useCallback(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const data: SessionData = JSON.parse(raw);
      if (data.version !== 1) return;

      // Create fresh engine and restore learned state
      setRunning(false);
      engineRef.current = initEngine();
      engineRef.current.importSession(data);

      // Restore events
      setEvents(data.events ?? []);
      // Clear price history — EMAs will re-warm from fresh ticks
      setHistory([]);
    } catch {
      // Corrupted data — ignore
    }
  }, [initEngine]);

  const clearSavedSession = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setHasSavedSession(false);
  }, []);

  return {
    history,
    running,
    latest,
    step,
    start,
    stop,
    reset,
    speedIdx,
    setSpeedIdx,
    mode,
    switchMode,
    apiKey,
    setApiKey,
    oandaCreds,
    setOandaCreds,
    feedStatus,
    feedError,
    brokerError,
    events,
    saveSession,
    loadSession,
    clearSavedSession,
    hasSavedSession,
  };
}
