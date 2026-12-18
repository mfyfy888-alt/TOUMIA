import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { WebSocket, WebSocketServer } from 'ws';
import type { AdminOrderDTO, ProductDTO } from './src/db/repository.ts';
import { verifyAdminIdentity } from './src/middleware/auth.ts';
import { mountAdminPanelRoutes } from './src/server/panel-routes.ts';
import { getInternalSyncSecret } from './src/server/sync-secret.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const adminPort = Number(process.env['ADMIN_PORT'] || 3001);
const adminHost = process.env['ADMIN_HOST'] || '127.0.0.1';
const storefrontInternalUrl = (
  process.env['STOREFRONT_INTERNAL_URL'] || 'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const adminSockets = new Set<WebSocket>();

function broadcastAdminEvent(payload: {
  type: 'order:updated' | 'product:updated';
  order?: AdminOrderDTO;
  product?: ProductDTO;
}) {
  const serialized = JSON.stringify(payload);
  for (const ws of adminSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

async function notifyStorefrontOrderUpdated(orderNumber: string) {
  const internalSyncSecret = getInternalSyncSecret();
  try {
    await fetch(`${storefrontInternalUrl}/api/internal/order-updated`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': internalSyncSecret,
      },
      body: JSON.stringify({ orderNumber }),
    });
  } catch (err) {
    console.warn('Could not notify storefront live socket:', err);
  }
}

async function notifyStorefrontProductsUpdated() {
  const internalSyncSecret = getInternalSyncSecret();
  try {
    await fetch(`${storefrontInternalUrl}/api/internal/products-updated`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': internalSyncSecret,
      },
      body: JSON.stringify({ updatedAt: new Date().toISOString() }),
    });
  } catch (err) {
    console.warn('Could not notify storefront of product update:', err);
  }
}

const adminPanelFile = path.resolve(__dirname, 'admin-panel/index.html');
mountAdminPanelRoutes(app, {
  htmlFile: adminPanelFile,
  pagePaths: ['/'],
  onOrderUpdated(adminOrder, publicOrder) {
    broadcastAdminEvent({ type: 'order:updated', order: adminOrder });
    void notifyStorefrontOrderUpdated(publicOrder.orderNumber);
  },
  onProductsChanged(product) {
    if (product) {
      broadcastAdminEvent({ type: 'product:updated', product });
    }
    void notifyStorefrontProductsUpdated();
  },
});

app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    res.status(404).json({ error: 'المسار المطلوب غير موجود.' });
    return;
  }
  res.sendFile(adminPanelFile);
});

const httpServer = http.createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (ws) => {
  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString('utf8')) as { type?: string; token?: string };
      if (msg.type === 'subscribe:admin' && msg.token) {
        const verified = await verifyAdminIdentity(msg.token);
        if (!verified) {
          ws.send(JSON.stringify({ type: 'error', message: 'غير مصرح.' }));
          return;
        }
        adminSockets.add(ws);
        ws.send(JSON.stringify({ type: 'subscribed:admin' }));
      }
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'رسالة غير صالحة.' }));
    }
  });
  ws.on('close', () => adminSockets.delete(ws));
  ws.on('error', () => adminSockets.delete(ws));
});

httpServer.listen(adminPort, adminHost, () => {
  console.log(`TOUMIA Admin Server running privately on http://${adminHost}:${adminPort}`);
});
