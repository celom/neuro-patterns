export interface FinnhubFeedConfig {
  apiKey: string;
  symbol: string;
}

export type FeedStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface FinnhubFeed {
  connect(onTick: (price: number, timestamp: number) => void): void;
  disconnect(): void;
  readonly status: FeedStatus;
  readonly lastError: string | null;
}

export function createFinnhubFeed(config: FinnhubFeedConfig): FinnhubFeed {
  let ws: WebSocket | null = null;
  let status: FeedStatus = 'disconnected';
  let lastError: string | null = null;

  function connect(onTick: (price: number, timestamp: number) => void) {
    status = 'connecting';
    lastError = null;

    ws = new WebSocket(`wss://ws.finnhub.io?token=${config.apiKey}`);

    ws.onopen = () => {
      status = 'connected';
      ws?.send(
        JSON.stringify({ type: 'subscribe', symbol: config.symbol })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type: string;
          data?: { p: number; t: number }[];
        };
        if (msg.type === 'trade' && msg.data && msg.data.length > 0) {
          // Take the latest tick from the batch
          const latest = msg.data[msg.data.length - 1];
          onTick(latest.p, latest.t);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      status = 'disconnected';
    };

    ws.onerror = () => {
      status = 'error';
      lastError = 'WebSocket connection failed';
    };
  }

  function disconnect() {
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({ type: 'unsubscribe', symbol: config.symbol })
          );
        }
        ws.close();
      } catch {
        // Ignore close errors
      }
      ws = null;
      status = 'disconnected';
    }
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
