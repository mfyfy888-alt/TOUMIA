import crypto from 'node:crypto';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { orderItems, orders } from './src/db/schema.ts';
import {
  OrderValidationError,
  createOrderFromServerPrices,
  findOrderForTracking,
  getProductById,
  getRestaurantSettings,
  listCategories,
  listDeliveryZones,
  listOrdersForCustomer,
  listProducts,
  updateCustomerProfile,
  upsertCustomerFromAuth,
} from './src/db/repository.ts';
import { requireUser, tryVerifyUserToken, type AuthRequest } from './src/middleware/auth.ts';
import { mountAdminPanelRoutes, mountProductsPanelRoutes } from './src/server/panel-routes.ts';
import { realtimeHub } from './src/server/realtime.ts';
import { getInternalSyncSecret } from './src/server/sync-secret.ts';
import { normalizeOrderNumber, type OrderStatus } from './src/shared/orders.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env['NODE_ENV'] === 'production';
const port = Number(process.env['PORT'] || 3000);
// Ensure the shared local sync secret is ready for live cross-server hooks.
getInternalSyncSecret();

function isAuthorizedInternalRequest(provided: string): boolean {
  const expected = getInternalSyncSecret();
  if (!expected || !provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'يرجى إدخال الاسم بالكامل (حرفان على الأقل).').max(120),
  phone: z.string().trim().min(8, 'يرجى إدخال رقم هاتف صحيح.').max(25),
  address: z.string().trim().min(5, 'يرجى إدخال العنوان بالتفصيل.').max(400),
  area: z.string().trim().min(2, 'يرجى تحديد المنطقة.').max(120),
  notes: z.string().trim().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().positive().max(50),
        variantId: z.number().int().positive().nullable().optional(),
        addonIds: z.array(z.number().int().positive()).max(30).optional(),
      }),
    )
    .min(1, 'السلة فارغة.'),
});

const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(3, 'يرجى إدخال رقم الطلب.').max(32),
  phone: z.string().trim().min(8, 'يرجى إدخال رقم الهاتف المرتبط بالطلب.').max(25),
});

const updateCustomerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'يرجى إدخال الاسم (حرفان على الأقل).').max(120).optional(),
  phone: z.string().trim().max(25).optional(),
  defaultAddress: z.string().trim().max(400).optional(),
  defaultArea: z.string().trim().max(120).optional(),
});

// Public Storefront Endpoints (NO admin UI or admin routes on this public app)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/products', async (_req, res) => {
  try {
    const rows = await listProducts(false);
    res.json({ products: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر تحميل المنتجات.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'معرف المنتج غير صالح.' });
    return;
  }
  try {
    const product = await getProductById(id);
    if (!product) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    res.json({ product });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر تحميل بيانات المنتج.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    const settings = await getRestaurantSettings();
    res.json({ settings });
  } catch (error) {
    console.error('Failed to load public settings:', error);
    res.status(500).json({ error: 'تعذر تحميل إعدادات المطعم.' });
  }
});

app.get('/api/categories', async (_req, res) => {
  try {
    const rows = await listCategories(true);
    res.json({ categories: rows });
  } catch (error) {
    console.error('Failed to load public categories:', error);
    res.status(500).json({ error: 'تعذر تحميل التصنيفات.' });
  }
});

app.get('/api/delivery-zones', async (_req, res) => {
  try {
    const rows = await listDeliveryZones(true);
    res.json({ zones: rows });
  } catch (error) {
    console.error('Failed to load public delivery zones:', error);
    res.status(500).json({ error: 'تعذر تحميل مناطق التوصيل.' });
  }
});

app.get('/api/customer/me', requireUser, async (req: AuthRequest, res) => {
  const uid = req.user?.uid;
  const email = req.user?.email;
  if (!uid || !email) {
    res.status(401).json({ error: 'تعذر التحقق من بيانات الحساب.' });
    return;
  }
  try {
    const customer = await upsertCustomerFromAuth({
      firebaseUid: uid,
      email,
      fullName: req.user?.name ?? '',
    });
    res.json({ customer });
  } catch (error) {
    console.error('Failed to load customer profile:', error);
    res.status(500).json({ error: 'تعذر تحميل الملف الشخصي.' });
  }
});

app.patch('/api/customer/me', requireUser, async (req: AuthRequest, res) => {
  const uid = req.user?.uid;
  const email = req.user?.email;
  if (!uid || !email) {
    res.status(401).json({ error: 'تعذر التحقق من بيانات الحساب.' });
    return;
  }
  const parsed = updateCustomerProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات الملف غير صالحة.' });
    return;
  }
  try {
    await upsertCustomerFromAuth({
      firebaseUid: uid,
      email,
      fullName: req.user?.name ?? '',
    });
    const updated = await updateCustomerProfile(uid, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    res.json({ customer: updated });
  } catch (error) {
    console.error('Failed to update customer profile:', error);
    res.status(500).json({ error: 'تعذر حفظ بيانات الملف الشخصي.' });
  }
});

app.get('/api/customer/orders', requireUser, async (req: AuthRequest, res) => {
  const uid = req.user?.uid;
  const email = req.user?.email;
  if (!uid || !email) {
    res.status(401).json({ error: 'تعذر التحقق من بيانات الحساب.' });
    return;
  }
  try {
    const customer = await upsertCustomerFromAuth({
      firebaseUid: uid,
      email,
      fullName: req.user?.name ?? '',
    });
    const customerOrders = await listOrdersForCustomer(customer.id);
    res.json({ orders: customerOrders });
  } catch (error) {
    console.error('Failed to load customer orders:', error);
    res.status(500).json({ error: 'تعذر تحميل سجل الطلبات.' });
  }
});

app.post('/api/orders', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات الطلب غير مكتملة.' });
    return;
  }

  try {
    let customerId: number | null = null;
    const verifiedUser = await tryVerifyUserToken(req.headers.authorization);
    if (verifiedUser?.uid && verifiedUser.email) {
      try {
        const customer = await upsertCustomerFromAuth({
          firebaseUid: verifiedUser.uid,
          email: verifiedUser.email,
          fullName: verifiedUser.name ?? parsed.data.customerName,
        });
        customerId = customer.id;
      } catch (err) {
        console.warn('Could not link authenticated customer to order:', err);
      }
    }

    const created = await createOrderFromServerPrices({
      ...parsed.data,
      customerId,
    });
    realtimeHub.broadcastOrderCreated(created);
    res.status(201).json({
      order: {
        orderNumber: created.orderNumber,
        customerName: created.customerName,
        area: created.area,
        notes: created.notes,
        deliveryFee: created.deliveryFee,
        totalPrice: created.totalPrice,
        paymentMethod: created.paymentMethod,
        status: created.status,
        cancelReason: created.cancelReason,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
        items: created.items,
      },
    });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'تعذر تسجيل الطلب حاليًا.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/orders/track', async (req, res) => {
  const parsed = trackOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'يرجى إدخال رقم الطلب ورقم الهاتف.' });
    return;
  }

  try {
    const order = await findOrderForTracking(parsed.data.orderNumber, parsed.data.phone);
    if (!order) {
      res.status(404).json({ error: 'لم نتمكن من العثور على طلب مطابق لرقم الطلب ورقم الهاتف المدخلين.' });
      return;
    }
    res.json({ order });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر متابعة الطلب حاليًا.';
    res.status(500).json({ error: message });
  }
});

// Secret-authenticated internal hook called by standalone admin-server.ts
// to push real-time status updates to customers watching /track
app.post('/api/internal/order-updated', async (req, res) => {
  if (!isAuthorizedInternalRequest(req.header('X-Internal-Secret') || '')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const rawNum = typeof req.body?.orderNumber === 'string' ? req.body.orderNumber : '';
  const orderNumber = normalizeOrderNumber(rawNum);
  if (!orderNumber) {
    res.status(400).json({ error: 'orderNumber is required' });
    return;
  }

  try {
    const [row] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, row.id))
      .orderBy(orderItems.id);

    const publicOrder = {
      orderNumber: row.orderNumber,
      customerName: row.customerName,
      area: row.area,
      notes: row.notes,
      deliveryFee: Number(row.deliveryFee),
      totalPrice: Number(row.totalPrice),
      paymentMethod: row.paymentMethod,
      status: row.status as OrderStatus,
      cancelReason: row.cancelReason ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      items: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        variantName: i.variantName ?? null,
        variantPrice: i.variantPrice !== null ? Number(i.variantPrice) : null,
        addons: Array.isArray(i.addonsJson) ? i.addonsJson : [],
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        subtotal: Number(i.subtotal),
      })),
    };
    const adminOrder = {
      ...publicOrder,
      id: row.id,
      phone: row.phone,
      phoneDisplay: row.phoneDisplay,
      address: row.address,
    };

    realtimeHub.broadcastOrderUpdated(adminOrder, publicOrder);
    res.json({ ok: true });
  } catch (error) {
    console.error('Internal order sync failed:', error);
    res.status(500).json({ error: 'Sync failed' });
  }
});

app.post('/api/internal/products-updated', async (req, res) => {
  if (!isAuthorizedInternalRequest(req.header('X-Internal-Secret') || '')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  try {
    const freshProducts = await listProducts(false);
    realtimeHub.broadcastProductsChanged(freshProducts);
    res.json({ ok: true, count: freshProducts.length });
  } catch (error) {
    console.error('Internal products sync failed:', error);
    res.status(500).json({ error: 'Products sync failed' });
  }
});

// Mount owner-only panels (strictly protected by Google sign-in + admin_users DB check).
// No links or references exist anywhere inside the customer storefront UI.
mountAdminPanelRoutes(app, {
  htmlFile: path.resolve(__dirname, 'admin-panel/index.html'),
  pagePaths: ['/admin-panel', '/admin-panel/'],
  onOrderUpdated(adminOrder, publicOrder) {
    realtimeHub.broadcastOrderUpdated(adminOrder, publicOrder);
  },
  async onProductsChanged() {
    const freshProducts = await listProducts(false);
    realtimeHub.broadcastProductsChanged(freshProducts);
  },
  async onCategoriesChanged() {
    const freshCategories = await listCategories(true);
    realtimeHub.broadcastCategoriesChanged(freshCategories);
  },
});

mountProductsPanelRoutes(app, {
  htmlFile: path.resolve(__dirname, 'products-panel/index.html'),
  pagePaths: ['/products-panel', '/products-panel/'],
  async onProductsChanged() {
    const freshProducts = await listProducts(false);
    realtimeHub.broadcastProductsChanged(freshProducts);
  },
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'المسار المطلوب غير موجود.' });
});

async function startServer() {
  const httpServer = http.createServer(app);
  realtimeHub.attach(httpServer);

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`TOUMIA storefront server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
