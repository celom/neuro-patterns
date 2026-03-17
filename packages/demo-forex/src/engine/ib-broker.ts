/**
 * Interactive Brokers order execution adapter via WebSocket bridge.
 *
 * Mirrors engine trade decisions to a real IB account by sending
 * order commands through the bridge server, which forwards them
 * to TWS/IB Gateway via the native socket API.
 */

import type { DiagnosticEvent } from './types';

export interface IBBrokerConfig {
  /** WebSocket URL of the IB bridge server (e.g. 'ws://localhost:4001') */
  bridgeUrl: string;
  /** IB contract symbol (e.g. 'EUR.USD') */
  symbol: string;
  /** Position size in units */
  units: number;
}

export interface IBBroker {
  /** Process a diagnostic event — sends orders for trade-open/close */
  handleEvent(event: DiagnosticEvent): void;
  /** Connect to the bridge for order execution */
  connect(): void;
  /** Disconnect from the bridge */
  disconnect(): void;
  /** Get the last broker error, if any */
  readonly lastError: string | null;
  /** Get the IB order ID for the current open position */
  readonly openOrderId: number | null;
}

/** Messages from bridge acknowledging orders */
interface OrderAckMessage {
  type: 'order-ack';
  orderId: number;
  status: string;
  filled?: number;
  avgFillPrice?: number;
}

interface OrderErrorMessage {
  type: 'order-error';
  orderId: number;
  errorCode: number;
  errorMsg: string;
}

type BridgeOrderMessage = OrderAckMessage | OrderErrorMessage;

export function createIBBroker(config: IBBrokerConfig): IBBroker {
  let ws: WebSocket | null = null;
  let lastError: string | null = null;
  let openOrderId: number | null = null;

  function connect() {
    ws = new WebSocket(config.bridgeUrl);

    ws.onmessage = (event) => {
      try {
        const msg: BridgeOrderMessage = JSON.parse(event.data as string);

        if (msg.type === 'order-ack') {
          openOrderId = msg.orderId;
          if (msg.status === 'Filled') {
            lastError = null;
          } else if (msg.status === 'Cancelled') {
            lastError = `Order ${msg.orderId} cancelled`;
            openOrderId = null;
          }
        } else if (msg.type === 'order-error') {
          lastError = `IB error ${msg.errorCode}: ${msg.errorMsg}`;
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onerror = () => {
      lastError = 'Broker WebSocket connection failed';
    };
  }

  function disconnect() {
    if (ws) {
      try {
        ws.close();
      } catch {
        // Ignore
      }
      ws = null;
    }
  }

  function placeMarketOrder(direction: 'long' | 'short') {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      lastError = 'Broker not connected';
      return;
    }

    ws.send(
      JSON.stringify({
        action: 'place-order',
        symbol: config.symbol,
        direction,
        units: config.units,
        orderType: 'MKT',
      })
    );
  }

  function closePosition() {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      lastError = 'Broker not connected';
      return;
    }

    if (openOrderId === null) return;

    ws.send(
      JSON.stringify({
        action: 'close-position',
        orderId: openOrderId,
      })
    );
    openOrderId = null;
  }

  function handleEvent(event: DiagnosticEvent) {
    if (event.kind === 'trade-open') {
      placeMarketOrder(event.direction);
    } else if (event.kind === 'trade-close') {
      closePosition();
    }
  }

  return {
    handleEvent,
    connect,
    disconnect,
    get lastError() {
      return lastError;
    },
    get openOrderId() {
      return openOrderId;
    },
  };
}
