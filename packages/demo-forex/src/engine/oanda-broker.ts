/**
 * OANDA v20 REST broker adapter for order execution.
 *
 * Mirrors engine trade decisions to a real OANDA account.
 * Listens to DiagnosticEvents from the MicroAdapter and translates
 * trade-open / trade-close into OANDA market orders.
 */

import type { DiagnosticEvent } from './types';

export interface OandaBrokerConfig {
  /** OANDA v20 API token (Bearer) */
  apiToken: string;
  /** OANDA account ID */
  accountId: string;
  /** Instrument, e.g. 'EUR_USD' */
  instrument: string;
  /** Use practice (demo) or live endpoint */
  environment: 'practice' | 'live';
  /** Position size in units (e.g. 100 = $100 notional on EUR/USD) */
  units: number;
}

export interface OandaBroker {
  /** Process a diagnostic event — sends orders for trade-open/close */
  handleEvent(event: DiagnosticEvent): void;
  /** Get the last broker error, if any */
  readonly lastError: string | null;
  /** Get the OANDA trade ID for the current open position */
  readonly openTradeId: string | null;
}

const API_HOSTS = {
  practice: 'https://api-fxpractice.oanda.com',
  live: 'https://api-fxtrade.oanda.com',
} as const;

export function createOandaBroker(config: OandaBrokerConfig): OandaBroker {
  let lastError: string | null = null;
  let openTradeId: string | null = null;

  const host = API_HOSTS[config.environment];
  const headers = {
    Authorization: `Bearer ${config.apiToken}`,
    'Content-Type': 'application/json',
  };

  async function placeMarketOrder(
    direction: 'long' | 'short'
  ): Promise<void> {
    const units = direction === 'long' ? config.units : -config.units;

    try {
      const res = await fetch(
        `${host}/v3/accounts/${config.accountId}/orders`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            order: {
              type: 'MARKET',
              instrument: config.instrument,
              units: String(units),
              timeInForce: 'FOK', // Fill or Kill
            },
          }),
        }
      );

      if (!res.ok) {
        const body = await res.text();
        lastError = `Order failed ${res.status}: ${body}`;
        return;
      }

      const data = (await res.json()) as OrderCreateResponse;
      if (data.orderFillTransaction) {
        openTradeId =
          data.orderFillTransaction.tradeOpened?.tradeID ?? null;
        lastError = null;
      } else if (data.orderCancelTransaction) {
        lastError = `Order cancelled: ${data.orderCancelTransaction.reason}`;
      }
    } catch (err: unknown) {
      lastError =
        err instanceof Error ? err.message : 'Order request failed';
    }
  }

  async function closePosition(): Promise<void> {
    if (!openTradeId) return;

    try {
      const res = await fetch(
        `${host}/v3/accounts/${config.accountId}/trades/${openTradeId}/close`,
        { method: 'PUT', headers }
      );

      if (!res.ok) {
        const body = await res.text();
        lastError = `Close failed ${res.status}: ${body}`;
        return;
      }

      openTradeId = null;
      lastError = null;
    } catch (err: unknown) {
      lastError =
        err instanceof Error ? err.message : 'Close request failed';
    }
  }

  function handleEvent(event: DiagnosticEvent): void {
    if (event.kind === 'trade-open') {
      placeMarketOrder(event.direction);
    } else if (event.kind === 'trade-close') {
      closePosition();
    }
  }

  return {
    handleEvent,
    get lastError() {
      return lastError;
    },
    get openTradeId() {
      return openTradeId;
    },
  };
}

// ---------------------------------------------------------------------------
// OANDA v20 response types (minimal subset)
// ---------------------------------------------------------------------------

interface OrderCreateResponse {
  orderFillTransaction?: {
    id: string;
    tradeOpened?: { tradeID: string; units: string };
    tradeClosed?: { tradeID: string; units: string }[];
  };
  orderCancelTransaction?: {
    id: string;
    reason: string;
  };
}
