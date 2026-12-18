import type { Express } from 'express';
import { z } from 'zod';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import {
  createAddon,
  createCategory,
  createDeliveryZone,
  createProduct,
  deleteAddon,
  deleteCategory,
  deleteDeliveryZone,
  deleteProduct,
  duplicateProduct,
  getAdminStats,
  getRestaurantSettings,
  listAddons,
  listCategories,
  listDeliveryZones,
  listOrdersForAdmin,
  listProducts,
  replaceProductOptions,
  updateAddon,
  updateCategory,
  updateDeliveryZone,
  updateOrderStatus,
  updateProduct,
  updateRestaurantSettings,
  type AdminOrderDTO,
  type ProductDTO,
  type PublicOrderDTO,
} from '../db/repository.ts';
import { requireAdmin, type AuthRequest } from '../middleware/auth.ts';
import { ALL_ORDER_STATUSES, isSafeImageUrl } from '../shared/orders.ts';

const safeOptionalImageSchema = z
  .string()
  .trim()
  .refine((v) => !v || isSafeImageUrl(v), 'رابط الصورة غير صالح.');

const productSchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال اسم المنتج.').max(150),
  description: z.string().trim().min(5, 'يرجى إدخال وصف المنتج.').max(1000),
  price: z.number().finite().positive('السعر يجب أن يكون أكبر من صفر.').max(100000),
  discountPrice: z.number().finite().positive().max(100000).nullable().optional(),
  imageUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, 'رابط الصورة غير صالح. استخدم رابطًا يبدأ بـ https:// أو مسارًا محليًا.'),
  extraImages: z
    .array(z.string().trim().refine(isSafeImageUrl, 'أحد روابط الصور الإضافية غير صالح.'))
    .max(6)
    .optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  category: z.string().trim().min(2, 'يرجى تحديد القسم.').max(100).optional(),
  isAvailable: z.boolean().default(true),
  isBestSeller: z.boolean().optional().default(false),
  isNew: z.boolean().optional().default(false),
  preparationTime: z.string().trim().max(80).optional().default(''),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

const updateProductSchema = productSchema.partial();

const productOptionsSchema = z.object({
  variants: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'اسم الحجم مطلوب.').max(80),
        price: z.number().finite().positive('سعر الحجم يجب أن يكون أكبر من صفر.').max(100000),
        isAvailable: z.boolean().optional().default(true),
        sortOrder: z.number().int().min(0).max(999).optional(),
      }),
    )
    .max(20)
    .optional(),
  addons: z
    .array(
      z.object({
        addonId: z.number().int().positive(),
        isRequired: z.boolean().optional().default(false),
      }),
    )
    .max(30)
    .optional(),
});

const addonSchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال اسم الإضافة.').max(100),
  price: z.number().finite().min(0, 'السعر لا يمكن أن يكون سالبًا.').max(10000),
  isAvailable: z.boolean().optional().default(true),
});
const updateAddonSchema = addonSchema.partial();

const updateOrderStatusSchema = z.object({
  status: z.enum(ALL_ORDER_STATUSES as unknown as [string, ...string[]]),
  cancelReason: z.string().trim().max(300).optional(),
});

const categorySchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال اسم القسم.').max(100),
  nameEn: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(400).optional().default(''),
  imageUrl: safeOptionalImageSchema.optional().default(''),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});
const updateCategorySchema = categorySchema.partial();

const deliveryZoneSchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال اسم المنطقة.').max(120),
  fee: z.number().finite().min(0, 'رسوم التوصيل لا يمكن أن تكون سالبة.').max(10000),
  minOrder: z.number().finite().min(0, 'الحد الأدنى لا يمكن أن يكون سالبًا.').max(100000),
  isActive: z.boolean().optional().default(true),
});
const updateDeliveryZoneSchema = deliveryZoneSchema.partial();

const updateSettingsSchema = z.object({
  restaurantName: z.string().trim().min(2, 'يرجى إدخال اسم المطعم.').max(120).optional(),
  tagline: z.string().trim().max(300).optional(),
  phone: z.string().trim().min(6, 'يرجى إدخال رقم هاتف صحيح.').max(40).optional(),
  address: z.string().trim().min(4, 'يرجى إدخال العنوان.').max(300).optional(),
  openingHours: z.string().trim().min(3, 'يرجى إدخال مواعيد العمل.').max(200).optional(),
  defaultDeliveryFee: z.number().finite().min(0).max(10000).optional(),
  minOrderAmount: z.number().finite().min(0).max(100000).optional(),
});

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; cause?: { code?: string } };
  return err.code === '23505' || err.cause?.code === '23505';
}

const publicFirebaseWebConfig = {
  apiKey: firebaseConfig.apiKey,
  authDomain: firebaseConfig.authDomain,
  projectId: firebaseConfig.projectId,
  appId: firebaseConfig.appId,
  messagingSenderId: firebaseConfig.messagingSenderId,
};

export interface AdminPanelCallbacks {
  htmlFile: string;
  pagePaths: string[];
  onOrderUpdated: (adminOrder: AdminOrderDTO, publicOrder: PublicOrderDTO) => void | Promise<void>;
  onProductsChanged: (product?: ProductDTO) => void | Promise<void>;
  onCategoriesChanged?: () => void | Promise<void>;
}

export function mountAdminPanelRoutes(app: Express, callbacks: AdminPanelCallbacks) {
  app.get('/api/admin/config', (_req, res) => {
    res.json(publicFirebaseWebConfig);
  });

  app.get('/api/admin/me', requireAdmin, (req: AuthRequest, res) => {
    res.json({
      admin: {
        email: req.user?.email ?? '',
        name: req.user?.name ?? req.user?.email ?? '',
        role: req.adminRole ?? 'admin',
      },
    });
  });

  app.get('/api/admin/orders', requireAdmin, async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
      const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
      const rows = await listOrdersForAdmin({ search, status, fromDate, toDate });
      res.json({ orders: rows });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الطلبات.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف الطلب غير صالح.' });
      return;
    }

    const parsed = updateOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'حالة الطلب المحددة غير صالحة.' });
      return;
    }

    const { status, cancelReason } = parsed.data;
    if (status === 'cancelled' && (!cancelReason || cancelReason.trim().length < 3)) {
      res.status(400).json({ error: 'يرجى تسجيل سبب الإلغاء (3 أحرف على الأقل).' });
      return;
    }

    try {
      const updated = await updateOrderStatus(
        id,
        status as Parameters<typeof updateOrderStatus>[1],
        cancelReason,
      );
      if (!updated) {
        res.status(404).json({ error: 'الطلب غير موجود.' });
        return;
      }
      await callbacks.onOrderUpdated(updated.adminOrder, updated.publicOrder);
      res.json({ order: updated.adminOrder });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث حالة الطلب.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/admin/products', requireAdmin, async (_req, res) => {
    try {
      const rows = await listProducts(false);
      res.json({ products: rows });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل المنتجات.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات المنتج غير صالحة.' });
      return;
    }

    try {
      const created = await createProduct(parsed.data);
      await callbacks.onProductsChanged(created);
      res.status(201).json({ product: created });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة المنتج.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }

    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات التحديث غير صالحة.' });
      return;
    }

    try {
      const updated = await updateProduct(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged(updated);
      res.json({ product: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث بيانات المنتج.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/products/:id/duplicate', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }
    try {
      const cloned = await duplicateProduct(id);
      if (!cloned) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged(cloned);
      res.status(201).json({ product: cloned });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر نسخ المنتج.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/products/:id/options', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }
    const parsed = productOptionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات الاختيارات غير صالحة.' });
      return;
    }
    try {
      const updated = await replaceProductOptions(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged(updated);
      res.json({ product: updated });
    } catch (error) {
      console.error('Failed to update product options:', error);
      res.status(500).json({ error: 'تعذر حفظ أحجام وإضافات المنتج.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }
    try {
      const removed = await deleteProduct(id);
      if (!removed) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر حذف المنتج.';
      res.status(500).json({ error: message });
    }
  });

  // Addons management
  app.get('/api/admin/addons', requireAdmin, async (_req, res) => {
    try {
      const rows = await listAddons();
      res.json({ addons: rows });
    } catch (error) {
      console.error('Failed to list addons:', error);
      res.status(500).json({ error: 'تعذر تحميل الإضافات.' });
    }
  });

  app.post('/api/admin/addons', requireAdmin, async (req, res) => {
    const parsed = addonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات الإضافة غير صالحة.' });
      return;
    }
    try {
      const created = await createAddon(parsed.data);
      res.status(201).json({ addon: created });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        res.status(409).json({ error: 'توجد إضافة بنفس هذا الاسم بالفعل.' });
        return;
      }
      console.error('Failed to create addon:', error);
      res.status(500).json({ error: 'تعذر إنشاء الإضافة.' });
    }
  });

  app.patch('/api/admin/addons/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف الإضافة غير صالح.' });
      return;
    }
    const parsed = updateAddonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات التحديث غير صالحة.' });
      return;
    }
    try {
      const updated = await updateAddon(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'الإضافة غير موجودة.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.json({ addon: updated });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        res.status(409).json({ error: 'توجد إضافة بنفس هذا الاسم بالفعل.' });
        return;
      }
      console.error('Failed to update addon:', error);
      res.status(500).json({ error: 'تعذر تحديث الإضافة.' });
    }
  });

  app.delete('/api/admin/addons/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف الإضافة غير صالح.' });
      return;
    }
    try {
      const removed = await deleteAddon(id);
      if (!removed) {
        res.status(404).json({ error: 'الإضافة غير موجودة.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete addon:', error);
      res.status(500).json({ error: 'تعذر حذف الإضافة.' });
    }
  });

  app.get('/api/admin/stats', requireAdmin, async (_req, res) => {
    try {
      const stats = await getAdminStats();
      res.json({ stats });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل الإحصائيات.';
      res.status(500).json({ error: message });
    }
  });

  // Categories management
  app.get('/api/admin/categories', requireAdmin, async (_req, res) => {
    try {
      const rows = await listCategories(false);
      res.json({ categories: rows });
    } catch (error) {
      console.error('Failed to list categories:', error);
      res.status(500).json({ error: 'تعذر تحميل الأقسام.' });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات القسم غير صالحة.' });
      return;
    }
    try {
      const created = await createCategory(parsed.data);
      await callbacks.onCategoriesChanged?.();
      res.status(201).json({ category: created });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        res.status(409).json({ error: 'يوجد قسم بنفس هذا الاسم بالفعل.' });
        return;
      }
      console.error('Failed to create category:', error);
      res.status(500).json({ error: 'تعذر إضافة القسم.' });
    }
  });

  app.patch('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف القسم غير صالح.' });
      return;
    }
    const parsed = updateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات التحديث غير صالحة.' });
      return;
    }
    try {
      const updated = await updateCategory(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'القسم غير موجود.' });
        return;
      }
      await callbacks.onCategoriesChanged?.();
      await callbacks.onProductsChanged();
      res.json({ category: updated });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        res.status(409).json({ error: 'يوجد قسم بنفس هذا الاسم بالفعل.' });
        return;
      }
      console.error('Failed to update category:', error);
      res.status(500).json({ error: 'تعذر تحديث القسم.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف القسم غير صالح.' });
      return;
    }
    try {
      const removed = await deleteCategory(id);
      if (!removed) {
        res.status(404).json({ error: 'القسم غير موجود.' });
        return;
      }
      await callbacks.onCategoriesChanged?.();
      await callbacks.onProductsChanged();
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete category:', error);
      res.status(500).json({ error: 'تعذر حذف القسم.' });
    }
  });

  // Delivery zones management
  app.get('/api/admin/delivery-zones', requireAdmin, async (_req, res) => {
    try {
      const rows = await listDeliveryZones(false);
      res.json({ zones: rows });
    } catch (error) {
      console.error('Failed to list delivery zones:', error);
      res.status(500).json({ error: 'تعذر تحميل مناطق التوصيل.' });
    }
  });

  app.post('/api/admin/delivery-zones', requireAdmin, async (req, res) => {
    const parsed = deliveryZoneSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات المنطقة غير صالحة.' });
      return;
    }
    try {
      const created = await createDeliveryZone(parsed.data);
      res.status(201).json({ zone: created });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        res.status(409).json({ error: 'توجد منطقة توصيل بنفس هذا الاسم بالفعل.' });
        return;
      }
      console.error('Failed to create delivery zone:', error);
      res.status(500).json({ error: 'تعذر إضافة منطقة التوصيل.' });
    }
  });

  app.patch('/api/admin/delivery-zones/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنطقة غير صالح.' });
      return;
    }
    const parsed = updateDeliveryZoneSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات التحديث غير صالحة.' });
      return;
    }
    try {
      const updated = await updateDeliveryZone(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'المنطقة غير موجودة.' });
        return;
      }
      res.json({ zone: updated });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        res.status(409).json({ error: 'توجد منطقة توصيل بنفس هذا الاسم بالفعل.' });
        return;
      }
      console.error('Failed to update delivery zone:', error);
      res.status(500).json({ error: 'تعذر تحديث منطقة التوصيل.' });
    }
  });

  app.delete('/api/admin/delivery-zones/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنطقة غير صالح.' });
      return;
    }
    try {
      const removed = await deleteDeliveryZone(id);
      if (!removed) {
        res.status(404).json({ error: 'المنطقة غير موجودة.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete delivery zone:', error);
      res.status(500).json({ error: 'تعذر حذف منطقة التوصيل.' });
    }
  });

  // Restaurant settings management
  app.get('/api/admin/settings', requireAdmin, async (_req, res) => {
    try {
      const settings = await getRestaurantSettings();
      res.json({ settings });
    } catch (error) {
      console.error('Failed to load restaurant settings:', error);
      res.status(500).json({ error: 'تعذر تحميل إعدادات المطعم.' });
    }
  });

  app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات الإعدادات غير صالحة.' });
      return;
    }
    try {
      const settings = await updateRestaurantSettings(parsed.data);
      res.json({ settings });
    } catch (error) {
      console.error('Failed to update restaurant settings:', error);
      res.status(500).json({ error: 'تعذر حفظ إعدادات المطعم.' });
    }
  });

  for (const pagePath of callbacks.pagePaths) {
    app.get(pagePath, (_req, res) => {
      res.sendFile(callbacks.htmlFile);
    });
  }
}

export interface ProductsPanelCallbacks {
  htmlFile: string;
  pagePaths: string[];
  onProductsChanged: () => void | Promise<void>;
}

export function mountProductsPanelRoutes(app: Express, callbacks: ProductsPanelCallbacks) {
  app.get('/api/products-admin/config', (_req, res) => {
    res.json(publicFirebaseWebConfig);
  });

  app.get('/api/products-admin/me', requireAdmin, (req: AuthRequest, res) => {
    res.json({
      admin: {
        email: req.user?.email ?? '',
        name: req.user?.name ?? req.user?.email ?? '',
        role: req.adminRole ?? 'admin',
      },
    });
  });

  app.get('/api/products-admin/categories', requireAdmin, async (_req, res) => {
    try {
      const rows = await listCategories(false);
      res.json({ categories: rows });
    } catch (error) {
      console.error('Failed to list categories:', error);
      res.status(500).json({ error: 'تعذر تحميل الأقسام.' });
    }
  });

  app.get('/api/products-admin/addons', requireAdmin, async (_req, res) => {
    try {
      const rows = await listAddons();
      res.json({ addons: rows });
    } catch (error) {
      console.error('Failed to list addons:', error);
      res.status(500).json({ error: 'تعذر تحميل الإضافات.' });
    }
  });

  app.get('/api/products-admin/items', requireAdmin, async (_req, res) => {
    try {
      const items = await listProducts(false);
      res.json({ products: items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحميل المنتجات.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/products-admin/items', requireAdmin, async (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات المنتج غير صالحة.' });
      return;
    }

    try {
      const created = await createProduct(parsed.data);
      await callbacks.onProductsChanged();
      res.status(201).json({ product: created });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر إضافة المنتج.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/products-admin/items/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }

    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات التحديث غير صالحة.' });
      return;
    }

    try {
      const updated = await updateProduct(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.json({ product: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث بيانات المنتج.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/products-admin/items/:id/duplicate', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }
    try {
      const cloned = await duplicateProduct(id);
      if (!cloned) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.status(201).json({ product: cloned });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر نسخ المنتج.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/products-admin/items/:id/options', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }
    const parsed = productOptionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'بيانات الاختيارات غير صالحة.' });
      return;
    }
    try {
      const updated = await replaceProductOptions(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.json({ product: updated });
    } catch (error) {
      console.error('Failed to update product options:', error);
      res.status(500).json({ error: 'تعذر حفظ أحجام وإضافات المنتج.' });
    }
  });

  app.delete('/api/products-admin/items/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'معرف المنتج غير صالح.' });
      return;
    }

    try {
      const removed = await deleteProduct(id);
      if (!removed) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      await callbacks.onProductsChanged();
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر حذف المنتج.';
      res.status(500).json({ error: message });
    }
  });

  for (const pagePath of callbacks.pagePaths) {
    app.get(pagePath, (_req, res) => {
      res.sendFile(callbacks.htmlFile);
    });
  }
}
