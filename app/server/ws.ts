// Live order status. A customer's order page opens /ws/orders/:id and receives an
// event each time the status changes.

import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { OrderStatus, OrderStatusEvent } from '../shared/types.js';
import { sessionFromRawRequest } from './sessions.js';
import { orderById } from './store.js';

const subscribers = new Map<string, Set<WebSocket>>();

function refuse(socket: import('node:stream').Duplex, status: number, reason: string): void {
  socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

export function attachOrderSocket(server: Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    const match = /^\/ws\/orders\/([^/]+)$/.exec(pathname);
    // Other upgrade requests (the dev server's hot reload, for one) are not ours.
    if (!match) return;

    const account = sessionFromRawRequest(req)?.account;
    if (!account) {
      refuse(socket, 401, 'Unauthorized');
      return;
    }
    const order = orderById(decodeURIComponent(match[1]!));
    // Someone else's order looks the same as a missing one.
    if (!order || order.customerId !== account.id) {
      refuse(socket, 404, 'Not Found');
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      const set = subscribers.get(order.id) ?? new Set<WebSocket>();
      set.add(ws);
      subscribers.set(order.id, set);
      // Subscribed and told the current status in one step, so a change made while the
      // page was connecting is not lost between the page's load and this socket.
      const current = orderById(order.id);
      if (current) ws.send(JSON.stringify({ orderId: current.id, status: current.status, at: new Date().toISOString() }));
      ws.on('close', () => {
        set.delete(ws);
        if (set.size === 0) subscribers.delete(order.id);
      });
      ws.on('error', () => ws.close());
    });
  });
}

export function publishOrderStatus(orderId: string, status: OrderStatus): void {
  const event: OrderStatusEvent = { orderId, status, at: new Date().toISOString() };
  const message = JSON.stringify(event);
  for (const ws of subscribers.get(orderId) ?? []) {
    if (ws.readyState === ws.OPEN) ws.send(message);
  }
}

export function closeOrderSockets(orderId?: string): void {
  const ids = orderId ? [orderId] : [...subscribers.keys()];
  for (const id of ids) {
    for (const ws of subscribers.get(id) ?? []) ws.close();
    subscribers.delete(id);
  }
}
