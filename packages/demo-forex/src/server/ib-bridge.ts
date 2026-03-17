/**
 * IB TWS API ↔ WebSocket Bridge Server
 *
 * Thin Node.js process that:
 *   1. Connects to TWS / IB Gateway via @stoqey/ib (native TCP socket)
 *   2. Exposes a WebSocket server on a configurable port (default 4001)
 *   3. Relays market data ticks and order execution between browser and TWS
 *
 * Usage:
 *   IB_HOST=127.0.0.1 IB_PORT=7497 BRIDGE_PORT=4001 npx tsx src/server/ib-bridge.ts
 *
 * Environment:
 *   IB_HOST      — TWS/Gateway host (default: 127.0.0.1)
 *   IB_PORT      — TWS/Gateway port (default: 7497 for paper, 7496 for live)
 *   IB_CLIENT_ID — TWS client ID (default: 1)
 *   BRIDGE_PORT  — WebSocket server port (default: 4001)
 */

import { IBApi, EventName, Contract, Order, OrderAction, OrderType, SecType } from '@stoqey/ib';
import { WebSocketServer, WebSocket } from 'ws';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const IB_HOST = process.env['IB_HOST'] ?? '127.0.0.1';
const IB_PORT = parseInt(process.env['IB_PORT'] ?? '7497', 10);
const IB_CLIENT_ID = parseInt(process.env['IB_CLIENT_ID'] ?? '1', 10);
const BRIDGE_PORT = parseInt(process.env['BRIDGE_PORT'] ?? '4001', 10);

// ---------------------------------------------------------------------------
// IB API Connection
// ---------------------------------------------------------------------------

const ib = new IBApi({ host: IB_HOST, port: IB_PORT, clientId: IB_CLIENT_ID });

let ibConnected = false;
let nextOrderId = 0;
let nextReqId = 1;

// Track active market data subscriptions: reqId → symbol
const activeSubscriptions = new Map<number, string>();
// Track connected browser clients
const clients = new Set<WebSocket>();

function broadcast(msg: Record<string, unknown>) {
  const payload = JSON.stringify(msg);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

// ---------------------------------------------------------------------------
// IB Event Handlers
// ---------------------------------------------------------------------------

ib.on(EventName.connected, () => {
  ibConnected = true;
  console.log(`[ib-bridge] Connected to TWS at ${IB_HOST}:${IB_PORT}`);
  ib.reqIds();
  broadcast({ type: 'status', connected: true });
});

ib.on(EventName.disconnected, () => {
  ibConnected = false;
  console.log('[ib-bridge] Disconnected from TWS');
  broadcast({ type: 'status', connected: false });
});

ib.on(EventName.error, (err: Error, code: number, reqId: number) => {
  console.error(`[ib-bridge] IB error [${code}] reqId=${reqId}: ${err.message}`);

  // Non-fatal informational codes (2100-2199 range)
  if (code >= 2100 && code <= 2199) return;

  broadcast({ type: 'status', connected: ibConnected, error: err.message });
});

ib.on(EventName.nextValidId, (orderId: number) => {
  nextOrderId = orderId;
  console.log(`[ib-bridge] Next valid order ID: ${nextOrderId}`);
});

// Market data tick handler — mid-price from bid/ask
const bidPrices = new Map<number, number>();
const askPrices = new Map<number, number>();

ib.on(EventName.tickPrice, (reqId: number, tickType: number, price: number) => {
  // tickType 1 = bid, 2 = ask, 4 = last, 6 = high, 7 = low, 9 = close
  if (tickType === 1) {
    bidPrices.set(reqId, price);
  } else if (tickType === 2) {
    askPrices.set(reqId, price);
  }

  // Emit mid-price when we have both bid and ask
  const bid = bidPrices.get(reqId);
  const ask = askPrices.get(reqId);
  if (bid !== undefined && ask !== undefined && bid > 0 && ask > 0) {
    const mid = (bid + ask) / 2;
    broadcast({
      type: 'tick',
      price: mid,
      timestamp: Date.now(),
    });
  }
});

// Order status handler
ib.on(
  EventName.orderStatus,
  (
    orderId: number,
    status: string,
    filled: number,
    _remaining: number,
    avgFillPrice: number
  ) => {
    broadcast({
      type: 'order-ack',
      orderId,
      status,
      filled,
      avgFillPrice,
    });
  }
);

// ---------------------------------------------------------------------------
// Forex Contract Helper
// ---------------------------------------------------------------------------

function forexContract(symbol: string): Contract {
  // IB forex pairs: e.g. 'EUR.USD' → base=EUR, currency=USD
  const [base, currency] = symbol.split('.');
  return {
    symbol: base,
    secType: SecType.CASH,
    exchange: 'IDEALPRO',
    currency,
  };
}

// ---------------------------------------------------------------------------
// Client Message Handlers
// ---------------------------------------------------------------------------

function handleClientMessage(ws: WebSocket, raw: string) {
  let msg: { action: string; symbol?: string; direction?: string; units?: number; orderId?: number; orderType?: string };
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }

  switch (msg.action) {
    case 'subscribe': {
      if (!msg.symbol || !ibConnected) return;

      const reqId = nextReqId++;
      const contract = forexContract(msg.symbol);
      activeSubscriptions.set(reqId, msg.symbol);

      ib.reqMktData(reqId, contract, '', false, false);
      console.log(`[ib-bridge] Subscribed to ${msg.symbol} (reqId=${reqId})`);
      break;
    }

    case 'unsubscribe': {
      // Cancel all market data for this client
      for (const [reqId, sym] of activeSubscriptions) {
        ib.cancelMktData(reqId);
        console.log(`[ib-bridge] Unsubscribed from ${sym} (reqId=${reqId})`);
      }
      activeSubscriptions.clear();
      bidPrices.clear();
      askPrices.clear();
      break;
    }

    case 'place-order': {
      if (!msg.symbol || !msg.direction || !msg.units || !ibConnected) return;

      const contract = forexContract(msg.symbol);
      const orderId = nextOrderId++;

      const order: Order = {
        action: msg.direction === 'long' ? OrderAction.BUY : OrderAction.SELL,
        orderType: OrderType.MKT,
        totalQuantity: msg.units,
        transmit: true,
      };

      ib.placeOrder(orderId, contract, order);
      console.log(
        `[ib-bridge] Placed ${msg.direction} order #${orderId}: ${msg.units} ${msg.symbol}`
      );

      ws.send(JSON.stringify({ type: 'order-ack', orderId, status: 'Submitted' }));
      break;
    }

    case 'close-position': {
      // Close by placing an opposing order — IB doesn't have a direct "close" API
      // The browser tracks direction; we just need the orderId to reference
      // For simplicity, we cancel the original order if still open
      if (msg.orderId !== undefined && ibConnected) {
        ib.cancelOrder(msg.orderId);
        console.log(`[ib-bridge] Cancel order #${msg.orderId}`);
      }
      break;
    }
  }
}

// ---------------------------------------------------------------------------
// WebSocket Server
// ---------------------------------------------------------------------------

const wss = new WebSocketServer({ port: BRIDGE_PORT });

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[ib-bridge] Browser client connected (${clients.size} total)`);

  // Send current IB connection status
  ws.send(JSON.stringify({ type: 'status', connected: ibConnected }));

  ws.on('message', (data) => {
    handleClientMessage(ws, data.toString());
  });

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`[ib-bridge] Browser client disconnected (${clients.size} remaining)`);
  });
});

// ---------------------------------------------------------------------------
// Connect to TWS
// ---------------------------------------------------------------------------

console.log(`[ib-bridge] Starting bridge server on ws://localhost:${BRIDGE_PORT}`);
console.log(`[ib-bridge] Connecting to TWS at ${IB_HOST}:${IB_PORT} (clientId=${IB_CLIENT_ID})`);
ib.connect();

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[ib-bridge] Shutting down...');
  for (const [reqId] of activeSubscriptions) {
    ib.cancelMktData(reqId);
  }
  ib.disconnect();
  wss.close();
  process.exit(0);
});

process.on('SIGTERM', () => {
  ib.disconnect();
  wss.close();
  process.exit(0);
});
