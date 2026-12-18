import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { mountProductsPanelRoutes } from './src/server/panel-routes.ts';
import { getInternalSyncSecret } from './src/server/sync-secret.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const productsPort = Number(process.env['PRODUCTS_PORT'] || 3002);
const productsHost = process.env['PRODUCTS_HOST'] || '127.0.0.1';
const storefrontInternalUrl = (
  process.env['STOREFRONT_INTERNAL_URL'] || 'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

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

const panelFile = path.resolve(__dirname, 'products-panel/index.html');
mountProductsPanelRoutes(app, {
  htmlFile: panelFile,
  pagePaths: ['/'],
  onProductsChanged() {
    void notifyStorefrontProductsUpdated();
  },
});

app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    res.status(404).json({ error: 'المسار المطلوب غير موجود.' });
    return;
  }
  res.sendFile(panelFile);
});

const httpServer = http.createServer(app);
httpServer.listen(productsPort, productsHost, () => {
  console.log(`TOUMIA Products Server running privately on http://${productsHost}:${productsPort}`);
});
