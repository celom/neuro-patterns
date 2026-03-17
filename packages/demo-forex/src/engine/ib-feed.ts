/**
 * Interactive Brokers price feed via WebSocket bridge.
 *
 * Connects to the local IB bridge server which relays TWS API
 * market data ticks over WebSocket to the browser.
 */

import type { FeedStatus } from './finnhub-feed';

export interface IBFeedConfig {
  /** WebSocket URL of the IB bridge server (e.g. 'ws://localhost:4001') */
  bridgeUrl: string;
  /** IB contract symbol (e.g. 'EUR.USD') */
  symbol: string;
}

export interface IBFeed {
  connect(onTick: (price: number, timestamp: number) => void): void;
  disconnect(): void;
  readonly status: FeedStatus;
  readonly lastError: string | null;
}

/** Messages sent from bridge → browser */
interface BridgeTickMessage {
  type: 'tick';
  price: number;
  timestamp: number;
}

interface BridgeStatusMessage {
  type: 'status';
  connected: boolean;
  error?: string;
}

interface BridgeOrderAckMessage {
  type: 'order-ack';
  orderId: number;
  status: string;
}

type BridgeMessage = BridgeTickMessage | BridgeStatusMessage | BridgeOrderAckMessage;

export function createIBFeed(config: IBFeedConfig): IBFeed {
  let ws: WebSocket | null = null;
  let status: FeedStatus = 'disconnected';
  let lastError: string | null = null;

  function connect(onTick: (price: number, timestamp: number) => void) {
    status = 'connecting';
    lastError = null;

    ws = new WebSocket(config.bridgeUrl);

    ws.onopen = () => {
      status = 'connected';
      // Request market data subscription
      ws?.send(
        JSON.stringify({
          action: 'subscribe',
          symbol: config.symbol,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg: BridgeMessage = JSON.parse(event.data as string);

        if (msg.type === 'tick') {
          onTick(msg.price, msg.timestamp);
        } else if (msg.type === 'status') {
          if (msg.error) {
            lastError = msg.error;
            status = 'error';
          }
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
      lastError = 'WebSocket connection to IB bridge failed';
    };
  }

  function disconnect() {
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ action: 'unsubscribe' }));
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
