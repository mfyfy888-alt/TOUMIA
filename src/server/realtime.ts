import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { verifyAdminIdentity } from '../middleware/auth.ts';
import {
  findOrderForTracking,
  type AdminOrderDTO,
  type CategoryDTO,
  type ProductDTO,
  type PublicOrderDTO,
} from '../db/repository.ts';
import { normalizeOrderNumber } from '../shared/orders.ts';

interface SocketState {
  isAdmin: boolean;
  isStorefront: boolean;
  subscribedOrderNumber: string | null;
}

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Map<WebSocket, SocketState>();
  private adminSockets = new Set<WebSocket>();
  private storefrontSockets = new Set<WebSocket>();
  private orderRooms = new Map<string, Set<WebSocket>>();

  attach(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws) => {
      const state: SocketState = {
        isAdmin: false,
        isStorefront: false,
        subscribedOrderNumber: null,
      };
      this.clients.set(ws, state);

      ws.on('message', async (raw) => {
        try {
          const text = typeof raw === 'string' ? raw : raw.toString('utf8');
          const msg = JSON.parse(text) as Record<string, unknown>;

          if (msg.type === 'subscribe:storefront') {
            state.isStorefront = true;
            this.storefrontSockets.add(ws);
            this.safeSend(ws, { type: 'subscribed:storefront' });
            return;
          }

          if (msg.type === 'subscribe:order') {
            const orderNumber =
              typeof msg.orderNumber === 'string' ? normalizeOrderNumber(msg.orderNumber) : '';
            const phone = typeof msg.phone === 'string' ? msg.phone : '';
            const verified = await findOrderForTracking(orderNumber, phone);
            if (!verified) {
              this.safeSend(ws, {
                type: 'error',
                message: 'تعذر التحقق من الطلب للمتابعة اللحظية.',
              });
              return;
            }
            this.removeFromOrderRoom(ws, state);
            state.subscribedOrderNumber = verified.orderNumber;
            const room = this.orderRooms.get(verified.orderNumber) ?? new Set<WebSocket>();
            room.add(ws);
            this.orderRooms.set(verified.orderNumber, room);
            this.safeSend(ws, { type: 'subscribed:order', order: verified });
            return;
          }

          if (msg.type === 'subscribe:admin') {
            const token = typeof msg.token === 'string' ? msg.token : '';
            if (!token) {
              this.safeSend(ws, { type: 'error', message: 'رمز المصادقة مفقود.' });
              return;
            }
            const verifiedAdmin = await verifyAdminIdentity(token);
            if (!verifiedAdmin) {
              this.safeSend(ws, {
                type: 'error',
                message: 'غير مصرح بالاشتراك في تحديثات الإدارة.',
              });
              return;
            }
            state.isAdmin = true;
            this.adminSockets.add(ws);
            this.safeSend(ws, { type: 'subscribed:admin' });
            return;
          }

          if (msg.type === 'ping') {
            this.safeSend(ws, { type: 'pong' });
          }
        } catch (err) {
          console.error('WebSocket message error:', err);
          this.safeSend(ws, { type: 'error', message: 'حدث خطأ أثناء الاتصال اللحظي.' });
        }
      });

      ws.on('close', () => this.cleanup(ws));
      ws.on('error', () => this.cleanup(ws));
    });
  }

  private removeFromOrderRoom(ws: WebSocket, state: SocketState) {
    if (!state.subscribedOrderNumber) return;
    const room = this.orderRooms.get(state.subscribedOrderNumber);
    if (room) {
      room.delete(ws);
      if (room.size === 0) {
        this.orderRooms.delete(state.subscribedOrderNumber);
      }
    }
    state.subscribedOrderNumber = null;
  }

  private cleanup(ws: WebSocket) {
    const state = this.clients.get(ws);
    if (state) {
      this.removeFromOrderRoom(ws, state);
      if (state.isAdmin) this.adminSockets.delete(ws);
      if (state.isStorefront) this.storefrontSockets.delete(ws);
    }
    this.clients.delete(ws);
  }

  private safeSend(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  broadcastOrderCreated(adminOrder: AdminOrderDTO) {
    for (const ws of this.adminSockets) {
      this.safeSend(ws, { type: 'order:created', order: adminOrder });
    }
  }

  broadcastOrderUpdated(adminOrder: AdminOrderDTO, publicOrder: PublicOrderDTO) {
    for (const ws of this.adminSockets) {
      this.safeSend(ws, { type: 'order:updated', order: adminOrder });
    }
    const room = this.orderRooms.get(publicOrder.orderNumber);
    if (room) {
      for (const ws of room) {
        this.safeSend(ws, { type: 'order:updated', order: publicOrder });
      }
    }
  }

  broadcastProductsChanged(products: ProductDTO[]) {
    for (const ws of this.storefrontSockets) {
      this.safeSend(ws, { type: 'products:updated', products });
    }
    for (const ws of this.adminSockets) {
      this.safeSend(ws, { type: 'products:updated', products });
    }
  }

  broadcastCategoriesChanged(categories: CategoryDTO[]) {
    for (const ws of this.storefrontSockets) {
      this.safeSend(ws, { type: 'categories:updated', categories });
    }
    for (const ws of this.adminSockets) {
      this.safeSend(ws, { type: 'categories:updated', categories });
    }
  }
}

export const realtimeHub = new RealtimeHub();
