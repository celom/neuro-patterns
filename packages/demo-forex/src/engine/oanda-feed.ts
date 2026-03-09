import type { FeedStatus } from './finnhub-feed';

export interface OandaFeedConfig {
  /** OANDA v20 API token (Bearer) */
  apiToken: string;
  /** OANDA account ID */
  accountId: string;
  /** Instrument, e.g. 'EUR_USD' */
  instrument: string;
  /** Use practice (demo) or live endpoint */
  environment: 'practice' | 'live';
}

export interface OandaFeed {
  connect(onTick: (price: number, timestamp: number) => void): void;
  disconnect(): void;
  readonly status: FeedStatus;
  readonly lastError: string | null;
}

const STREAM_HOSTS = {
  practice: 'https://stream-fxpractice.oanda.com',
  live: 'https://stream-fxtrade.oanda.com',
} as const;

export function createOandaFeed(config: OandaFeedConfig): OandaFeed {
  let status: FeedStatus = 'disconnected';
  let lastError: string | null = null;
  let abortController: AbortController | null = null;

  async function connect(
    onTick: (price: number, timestamp: number) => void
  ): Promise<void> {
    status = 'connecting';
    lastError = null;

    const host = STREAM_HOSTS[config.environment];
    const url = `${host}/v3/accounts/${config.accountId}/pricing/stream?instruments=${config.instrument}`;

    abortController = new AbortController();

    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${config.apiToken}`,
          'Content-Type': 'application/json',
        },
        signal: abortController.signal,
      });

      if (!response.ok) {
        status = 'error';
        lastError = `OANDA API ${response.status}: ${response.statusText}`;
        return;
      }

      if (!response.body) {
        status = 'error';
        lastError = 'No response body (streaming not supported)';
        return;
      }

      status = 'connected';
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      // Read the chunked stream
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        // Keep the last incomplete line in the buffer
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          try {
            const msg = JSON.parse(trimmed) as OandaStreamMessage;
            if (msg.type === 'PRICE') {
              // Mid-price from best bid/ask
              const bid = parseFloat(msg.bids[0].price);
              const ask = parseFloat(msg.asks[0].price);
              const mid = (bid + ask) / 2;
              const timestamp = new Date(msg.time).getTime();
              onTick(mid, timestamp);
            }
            // HEARTBEAT messages are silently ignored (keep-alive)
          } catch {
            // Skip malformed lines
          }
        }
      }

      // Stream ended normally
      status = 'disconnected';
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        status = 'disconnected';
      } else {
        status = 'error';
        lastError =
          err instanceof Error ? err.message : 'Stream connection failed';
      }
    }
  }

  function disconnect() {
    if (abortController) {
      abortController.abort();
      abortController = null;
    }
    status = 'disconnected';
  }

  return {
    connect,
    disconnect,
    get status() {
      return status;
    },
    get lastError() {
      return lastError;
    },
  };
}

// ---------------------------------------------------------------------------
// OANDA v20 streaming message types
// ---------------------------------------------------------------------------

interface OandaPriceMessage {
  type: 'PRICE';
  time: string;
  bids: { price: string; liquidity: number }[];
  asks: { price: string; liquidity: number }[];
  closeoutBid: string;
  closeoutAsk: string;
  tradeable: boolean;
  instrument: string;
}

interface OandaHeartbeatMessage {
  type: 'HEARTBEAT';
  time: string;
}

type OandaStreamMessage = OandaPriceMessage | OandaHeartbeatMessage;
