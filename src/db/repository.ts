import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, ilike, inArray, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  addons,
  categories,
  customers,
  deliveryZones,
  orderItems,
  orders,
  productAddons,
  productVariants,
  products,
  restaurantSettings,
  type AddonRow,
  type CategoryRow,
  type CustomerRow,
  type DeliveryZoneRow,
  type OrderItemRow,
  type OrderRow,
  type ProductRow,
  type ProductVariantRow,
  type RestaurantSettingsRow,
  type SelectedAddonSnapshot,
} from './schema.ts';
import { computeConfiguredUnitPrice } from '../shared/catalog.ts';
import {
  computeDashboardStats,
  normalizeOrderNumber,
  normalizePhone,
  type DashboardStats,
  type OrderStatus,
} from '../shared/orders.ts';

export interface ProductVariantDTO {
  id: number;
  productId: number;
  name: string;
  price: number;
  isAvailable: boolean;
  sortOrder: number;
}

export interface AddonDTO {
  id: number;
  name: string;
  price: number;
  isAvailable: boolean;
  createdAt: string;
}

export interface ProductAddonDTO {
  addonId: number;
  name: string;
  price: number;
  isAvailable: boolean;
  isRequired: boolean;
}

export interface ProductDTO {
  id: number;
  name: string;
  description: string;
  price: number;
  discountPrice: number | null;
  imageUrl: string;
  extraImages: string[];
  categoryId: number | null;
  category: string;
  isAvailable: boolean;
  isBestSeller: boolean;
  isNew: boolean;
  preparationTime: string;
  sortOrder: number;
  variants: ProductVariantDTO[];
  addons: ProductAddonDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemDTO {
  id: number;
  productId: number | null;
  productName: string;
  variantName: string | null;
  variantPrice: number | null;
  addons: SelectedAddonSnapshot[];
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PublicOrderDTO {
  orderNumber: string;
  customerName: string;
  area: string;
  notes: string;
  deliveryFee: number;
  totalPrice: number;
  paymentMethod: string;
  status: OrderStatus;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
}

export interface AdminOrderDTO extends PublicOrderDTO {
  id: number;
  phone: string;
  phoneDisplay: string;
  address: string;
}

export interface CategoryDTO {
  id: number;
  name: string;
  nameEn: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

function toVariantDTO(row: ProductVariantRow): ProductVariantDTO {
  return {
    id: row.id,
    productId: row.productId,
    name: row.name,
    price: Number(row.price),
    isAvailable: row.isAvailable,
    sortOrder: row.sortOrder,
  };
}

function toAddonDTO(row: AddonRow): AddonDTO {
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    isAvailable: row.isAvailable,
    createdAt: row.createdAt.toISOString(),
  };
}

function toCategoryDTO(row: CategoryRow): CategoryDTO {
  return {
    id: row.id,
    name: row.name,
    nameEn: row.nameEn,
    description: row.description,
    imageUrl: row.imageUrl,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

function toProductDTO(
  row: ProductRow,
  variants: ProductVariantDTO[] = [],
  linkedAddons: ProductAddonDTO[] = [],
): ProductDTO {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    discountPrice: row.discountPrice !== null ? Number(row.discountPrice) : null,
    imageUrl: row.imageUrl,
    extraImages: Array.isArray(row.extraImages) ? row.extraImages : [],
    categoryId: row.categoryId,
    category: row.category,
    isAvailable: row.isAvailable,
    isBestSeller: row.isBestSeller,
    isNew: row.isNew,
    preparationTime: row.preparationTime,
    sortOrder: row.sortOrder,
    variants,
    addons: linkedAddons,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toItemDTO(row: OrderItemRow): OrderItemDTO {
  return {
    id: row.id,
    productId: row.productId,
    productName: row.productName,
    variantName: row.variantName ?? null,
    variantPrice: row.variantPrice !== null ? Number(row.variantPrice) : null,
    addons: Array.isArray(row.addonsJson) ? row.addonsJson : [],
    quantity: row.quantity,
    unitPrice: Number(row.unitPrice),
    subtotal: Number(row.subtotal),
  };
}

function toPublicOrderDTO(row: OrderRow, items: OrderItemRow[]): PublicOrderDTO {
  return {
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
    items: items.map(toItemDTO),
  };
}

function toAdminOrderDTO(row: OrderRow, items: OrderItemRow[]): AdminOrderDTO {
  return {
    ...toPublicOrderDTO(row, items),
    id: row.id,
    phone: row.phone,
    phoneDisplay: row.phoneDisplay,
    address: row.address,
  };
}

function generateOrderNumber(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `TM-${code}`;
}

async function hydrateProducts(rows: ProductRow[]): Promise<ProductDTO[]> {
  if (rows.length === 0) return [];
  const productIds = rows.map((r) => r.id);

  const [variantRows, addonLinkRows] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(asc(productVariants.sortOrder), asc(productVariants.id)),
    db
      .select({
        productId: productAddons.productId,
        addonId: productAddons.addonId,
        isRequired: productAddons.isRequired,
        name: addons.name,
        price: addons.price,
        isAvailable: addons.isAvailable,
      })
      .from(productAddons)
      .innerJoin(addons, eq(productAddons.addonId, addons.id))
      .where(inArray(productAddons.productId, productIds))
      .orderBy(asc(addons.id)),
  ]);

  const variantsByProduct = new Map<number, ProductVariantDTO[]>();
  for (const v of variantRows) {
    const arr = variantsByProduct.get(v.productId) ?? [];
    arr.push(toVariantDTO(v));
    variantsByProduct.set(v.productId, arr);
  }

  const addonsByProduct = new Map<number, ProductAddonDTO[]>();
  for (const a of addonLinkRows) {
    const arr = addonsByProduct.get(a.productId) ?? [];
    arr.push({
      addonId: a.addonId,
      name: a.name,
      price: Number(a.price),
      isAvailable: a.isAvailable,
      isRequired: a.isRequired,
    });
    addonsByProduct.set(a.productId, arr);
  }

  return rows.map((row) =>
    toProductDTO(row, variantsByProduct.get(row.id) ?? [], addonsByProduct.get(row.id) ?? []),
  );
}

async function resolveCategoryMeta(input: {
  categoryId?: number | null;
  category?: string;
}): Promise<{ categoryId: number | null; categoryName: string }> {
  if (typeof input.categoryId === 'number' && input.categoryId > 0) {
    const [cat] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, input.categoryId))
      .limit(1);
    if (cat) {
      return { categoryId: cat.id, categoryName: cat.name };
    }
  }
  const fallbackName = (input.category ?? '').trim();
  if (fallbackName) {
    const [cat] = await db
      .select()
      .from(categories)
      .where(eq(categories.name, fallbackName))
      .limit(1);
    if (cat) {
      return { categoryId: cat.id, categoryName: cat.name };
    }
    return { categoryId: null, categoryName: fallbackName };
  }
  return { categoryId: null, categoryName: 'عام' };
}

export async function listProducts(onlyAvailable = false): Promise<ProductDTO[]> {
  try {
    const rows = onlyAvailable
      ? await db
          .select()
          .from(products)
          .where(eq(products.isAvailable, true))
          .orderBy(asc(products.sortOrder), asc(products.id))
      : await db.select().from(products).orderBy(asc(products.sortOrder), asc(products.id));
    return await hydrateProducts(rows);
  } catch (error) {
    console.error('Failed to list products:', error);
    throw new Error('تعذر تحميل المنتجات من قاعدة البيانات.', { cause: error });
  }
}

export async function getProductById(id: number): Promise<ProductDTO | null> {
  try {
    const rows = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (rows.length === 0) return null;
    const hydrated = await hydrateProducts(rows);
    return hydrated[0] ?? null;
  } catch (error) {
    console.error('Failed to fetch product:', error);
    throw new Error('تعذر تحميل بيانات المنتج.', { cause: error });
  }
}

export interface UpsertProductInput {
  name: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  imageUrl: string;
  extraImages?: string[];
  categoryId?: number | null;
  category?: string;
  isAvailable?: boolean;
  isBestSeller?: boolean;
  isNew?: boolean;
  preparationTime?: string;
  sortOrder?: number;
}

export async function createProduct(input: UpsertProductInput): Promise<ProductDTO> {
  try {
    const now = new Date();
    const { categoryId, categoryName } = await resolveCategoryMeta({
      categoryId: input.categoryId,
      category: input.category,
    });
    const discountVal =
      typeof input.discountPrice === 'number' &&
      Number.isFinite(input.discountPrice) &&
      input.discountPrice > 0 &&
      input.discountPrice < input.price
        ? input.discountPrice.toFixed(2)
        : null;

    const [created] = await db
      .insert(products)
      .values({
        name: input.name.trim(),
        description: input.description.trim(),
        price: input.price.toFixed(2),
        discountPrice: discountVal,
        imageUrl: input.imageUrl.trim(),
        extraImages: input.extraImages ?? [],
        categoryId,
        category: categoryName,
        isAvailable: input.isAvailable ?? true,
        isBestSeller: input.isBestSeller ?? false,
        isNew: input.isNew ?? false,
        preparationTime: input.preparationTime?.trim() ?? '',
        sortOrder: input.sortOrder ?? 0,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toProductDTO(created, [], []);
  } catch (error) {
    console.error('Failed to create product:', error);
    throw new Error('تعذر إضافة المنتج الجديد.', { cause: error });
  }
}

export async function updateProduct(
  id: number,
  input: Partial<UpsertProductInput>,
): Promise<ProductDTO | null> {
  try {
    const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!existing) return null;

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.description !== undefined) patch.description = input.description.trim();
    if (input.price !== undefined) patch.price = input.price.toFixed(2);
    if (input.discountPrice !== undefined) {
      const basePrice = input.price ?? Number(existing.price);
      patch.discountPrice =
        typeof input.discountPrice === 'number' &&
        Number.isFinite(input.discountPrice) &&
        input.discountPrice > 0 &&
        input.discountPrice < basePrice
          ? input.discountPrice.toFixed(2)
          : null;
    }
    if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl.trim();
    if (input.extraImages !== undefined) patch.extraImages = input.extraImages;
    if (input.categoryId !== undefined || input.category !== undefined) {
      const { categoryId, categoryName } = await resolveCategoryMeta({
        categoryId: input.categoryId,
        category: input.category ?? existing.category,
      });
      patch.categoryId = categoryId;
      patch.category = categoryName;
    }
    if (input.isAvailable !== undefined) patch.isAvailable = input.isAvailable;
    if (input.isBestSeller !== undefined) patch.isBestSeller = input.isBestSeller;
    if (input.isNew !== undefined) patch.isNew = input.isNew;
    if (input.preparationTime !== undefined) patch.preparationTime = input.preparationTime.trim();
    if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;

    const [updated] = await db
      .update(products)
      .set(patch)
      .where(eq(products.id, id))
      .returning();
    if (!updated) return null;
    const hydrated = await hydrateProducts([updated]);
    return hydrated[0] ?? null;
  } catch (error) {
    console.error('Failed to update product:', error);
    throw new Error('تعذر تحديث بيانات المنتج.', { cause: error });
  }
}

export async function duplicateProduct(id: number): Promise<ProductDTO | null> {
  try {
    const source = await getProductById(id);
    if (!source) return null;

    return await db.transaction(async (tx) => {
      const now = new Date();
      const [created] = await tx
        .insert(products)
        .values({
          name: `${source.name} (نسخة)`,
          description: source.description,
          price: source.price.toFixed(2),
          discountPrice: source.discountPrice !== null ? source.discountPrice.toFixed(2) : null,
          imageUrl: source.imageUrl,
          extraImages: source.extraImages,
          categoryId: source.categoryId,
          category: source.category,
          isAvailable: false,
          isBestSeller: false,
          isNew: source.isNew,
          preparationTime: source.preparationTime,
          sortOrder: source.sortOrder + 1,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (source.variants.length > 0) {
        await tx.insert(productVariants).values(
          source.variants.map((v) => ({
            productId: created.id,
            name: v.name,
            price: v.price.toFixed(2),
            isAvailable: v.isAvailable,
            sortOrder: v.sortOrder,
          })),
        );
      }

      if (source.addons.length > 0) {
        await tx.insert(productAddons).values(
          source.addons.map((a) => ({
            productId: created.id,
            addonId: a.addonId,
            isRequired: a.isRequired,
          })),
        );
      }

      const [variantRows, addonRows] = await Promise.all([
        tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, created.id))
          .orderBy(asc(productVariants.sortOrder), asc(productVariants.id)),
        tx
          .select({
            addonId: productAddons.addonId,
            isRequired: productAddons.isRequired,
            name: addons.name,
            price: addons.price,
            isAvailable: addons.isAvailable,
          })
          .from(productAddons)
          .innerJoin(addons, eq(productAddons.addonId, addons.id))
          .where(eq(productAddons.productId, created.id)),
      ]);

      return toProductDTO(
        created,
        variantRows.map(toVariantDTO),
        addonRows.map((a) => ({
          addonId: a.addonId,
          name: a.name,
          price: Number(a.price),
          isAvailable: a.isAvailable,
          isRequired: a.isRequired,
        })),
      );
    });
  } catch (error) {
    console.error('Failed to duplicate product:', error);
    throw new Error('تعذر نسخ المنتج.', { cause: error });
  }
}

export async function deleteProduct(id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete product:', error);
    throw new Error('تعذر حذف المنتج.', { cause: error });
  }
}

export async function replaceProductOptions(
  productId: number,
  input: {
    variants?: Array<{
      name: string;
      price: number;
      isAvailable?: boolean;
      sortOrder?: number;
    }>;
    addons?: Array<{
      addonId: number;
      isRequired?: boolean;
    }>;
  },
): Promise<ProductDTO | null> {
  const existing = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  if (existing.length === 0) return null;

  await db.transaction(async (tx) => {
    if (input.variants !== undefined) {
      await tx.delete(productVariants).where(eq(productVariants.productId, productId));
      if (input.variants.length > 0) {
        await tx.insert(productVariants).values(
          input.variants.map((v, idx) => ({
            productId,
            name: v.name.trim(),
            price: v.price.toFixed(2),
            isAvailable: v.isAvailable ?? true,
            sortOrder: v.sortOrder ?? idx,
          })),
        );
      }
    }

    if (input.addons !== undefined) {
      await tx.delete(productAddons).where(eq(productAddons.productId, productId));
      if (input.addons.length > 0) {
        const unique = new Map<number, boolean>();
        for (const a of input.addons) {
          unique.set(a.addonId, Boolean(a.isRequired));
        }
        await tx.insert(productAddons).values(
          Array.from(unique.entries()).map(([addonId, isRequired]) => ({
            productId,
            addonId,
            isRequired,
          })),
        );
      }
    }

    await tx
      .update(products)
      .set({ updatedAt: new Date() })
      .where(eq(products.id, productId));
  });

  return await getProductById(productId);
}

// ---------- Addons ----------
export async function listAddons(): Promise<AddonDTO[]> {
  const rows = await db.select().from(addons).orderBy(asc(addons.id));
  return rows.map(toAddonDTO);
}

export async function createAddon(input: {
  name: string;
  price: number;
  isAvailable?: boolean;
}): Promise<AddonDTO> {
  const [created] = await db
    .insert(addons)
    .values({
      name: input.name.trim(),
      price: input.price.toFixed(2),
      isAvailable: input.isAvailable ?? true,
    })
    .returning();
  return toAddonDTO(created);
}

export async function updateAddon(
  id: number,
  input: Partial<{ name: string; price: number; isAvailable: boolean }>,
): Promise<AddonDTO | null> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.price !== undefined) patch.price = input.price.toFixed(2);
  if (input.isAvailable !== undefined) patch.isAvailable = input.isAvailable;
  const [updated] = await db.update(addons).set(patch).where(eq(addons.id, id)).returning();
  return updated ? toAddonDTO(updated) : null;
}

export async function deleteAddon(id: number): Promise<boolean> {
  const deleted = await db
    .delete(addons)
    .where(eq(addons.id, id))
    .returning({ id: addons.id });
  return deleted.length > 0;
}

export class OrderValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface OrderItemRequest {
  productId: number;
  quantity: number;
  variantId?: number | null;
  addonIds?: number[];
}

export async function createOrderFromServerPrices(input: {
  customerName: string;
  phone: string;
  address: string;
  area: string;
  notes: string;
  customerId?: number | null;
  items: OrderItemRequest[];
}): Promise<AdminOrderDTO> {
  const normalizedPhone = normalizePhone(input.phone);
  if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    throw new OrderValidationError('يرجى إدخال رقم هاتف صحيح (10 إلى 15 رقمًا).', 400);
  }

  if (input.items.length === 0) {
    throw new OrderValidationError('السلة فارغة. يرجى اختيار منتج واحد على الأقل.', 400);
  }

  const productIds = Array.from(new Set(input.items.map((i) => i.productId)));

  try {
    return await db.transaction(async (tx) => {
      const [dbProducts, dbVariants, dbProductAddons] = await Promise.all([
        tx.select().from(products).where(inArray(products.id, productIds)),
        tx.select().from(productVariants).where(inArray(productVariants.productId, productIds)),
        tx
          .select({
            productId: productAddons.productId,
            addonId: productAddons.addonId,
            isRequired: productAddons.isRequired,
            name: addons.name,
            price: addons.price,
            isAvailable: addons.isAvailable,
          })
          .from(productAddons)
          .innerJoin(addons, eq(productAddons.addonId, addons.id))
          .where(inArray(productAddons.productId, productIds)),
      ]);

      const productMap = new Map<number, ProductRow>(dbProducts.map((p) => [p.id, p]));
      const variantsByProduct = new Map<number, ProductVariantRow[]>();
      for (const v of dbVariants) {
        const arr = variantsByProduct.get(v.productId) ?? [];
        arr.push(v);
        variantsByProduct.set(v.productId, arr);
      }
      const addonsByProduct = new Map<
        number,
        Array<{ addonId: number; isRequired: boolean; name: string; price: number; isAvailable: boolean }>
      >();
      for (const a of dbProductAddons) {
        const arr = addonsByProduct.get(a.productId) ?? [];
        arr.push({
          addonId: a.addonId,
          isRequired: a.isRequired,
          name: a.name,
          price: Number(a.price),
          isAvailable: a.isAvailable,
        });
        addonsByProduct.set(a.productId, arr);
      }

      let subtotalCents = 0;
      const pricedItems: Array<{
        productId: number;
        productName: string;
        variantName: string | null;
        variantPrice: number | null;
        addons: SelectedAddonSnapshot[];
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }> = [];

      for (const reqItem of input.items) {
        const product = productMap.get(reqItem.productId);
        if (!product) {
          throw new OrderValidationError('أحد المنتجات المختارة غير موجود.', 400);
        }
        if (!product.isAvailable) {
          throw new OrderValidationError(`المنتج "${product.name}" غير متاح حاليًا.`, 409);
        }

        const qty = Math.floor(reqItem.quantity);
        if (!Number.isFinite(qty) || qty <= 0 || qty > 50) {
          throw new OrderValidationError('الكمية المختارة غير صالحة.', 400);
        }

        const availVariants = (variantsByProduct.get(product.id) ?? []).filter((v) => v.isAvailable);
        let chosenVariantName: string | null = null;
        let chosenVariantPrice: number | null = null;

        if (reqItem.variantId) {
          const matchedVariant = availVariants.find((v) => v.id === reqItem.variantId);
          if (!matchedVariant) {
            throw new OrderValidationError(`الحجم المختار للمنتج "${product.name}" غير متاح.`, 400);
          }
          chosenVariantName = matchedVariant.name;
          chosenVariantPrice = Number(matchedVariant.price);
        } else if (availVariants.length > 0) {
          throw new OrderValidationError(`يرجى اختيار الحجم المطلوب للمنتج "${product.name}".`, 400);
        }

        const linkedAddons = (addonsByProduct.get(product.id) ?? []).filter((a) => a.isAvailable);
        const requestedAddonIds = Array.from(new Set(reqItem.addonIds ?? []));
        const chosenAddons: SelectedAddonSnapshot[] = [];

        for (const aid of requestedAddonIds) {
          const match = linkedAddons.find((a) => a.addonId === aid);
          if (!match) {
            throw new OrderValidationError(`إحدى الإضافات المختارة غير متاحة للمنتج "${product.name}".`, 400);
          }
          chosenAddons.push({ id: match.addonId, name: match.name, price: match.price });
        }

        for (const requiredAddon of linkedAddons.filter((a) => a.isRequired)) {
          if (!requestedAddonIds.includes(requiredAddon.addonId)) {
            throw new OrderValidationError(
              `يجب اختيار الإضافة الإلزامية "${requiredAddon.name}" للمنتج "${product.name}".`,
              400,
            );
          }
        }

        const unitPrice = computeConfiguredUnitPrice({
          basePrice: Number(product.price),
          discountPrice: product.discountPrice !== null ? Number(product.discountPrice) : null,
          variantPrice: chosenVariantPrice,
          addons: chosenAddons,
        });
        const unitCents = Math.round(unitPrice * 100);
        const lineCents = unitCents * qty;
        subtotalCents += lineCents;

        pricedItems.push({
          productId: product.id,
          productName: product.name,
          variantName: chosenVariantName,
          variantPrice: chosenVariantPrice,
          addons: chosenAddons,
          quantity: qty,
          unitPrice: unitCents / 100,
          subtotal: lineCents / 100,
        });
      }

      const itemsTotal = subtotalCents / 100;
      const areaClean = input.area.trim();
      const [settingsRow] = await tx.select().from(restaurantSettings).limit(1);
      const [matchedZone] = await tx
        .select()
        .from(deliveryZones)
        .where(and(eq(deliveryZones.name, areaClean), eq(deliveryZones.isActive, true)))
        .limit(1);

      const minOrder = matchedZone
        ? Number(matchedZone.minOrder)
        : settingsRow
          ? Number(settingsRow.minOrderAmount)
          : 0;
      if (minOrder > 0 && itemsTotal < minOrder) {
        throw new OrderValidationError(
          `الحد الأدنى للطلب لهذه المنطقة هو ${minOrder} جنيه مصري.`,
          400,
        );
      }

      const deliveryFee = matchedZone
        ? Number(matchedZone.fee)
        : settingsRow
          ? Number(settingsRow.defaultDeliveryFee)
          : 0;
      const grandTotal = Number((itemsTotal + deliveryFee).toFixed(2));
      const now = new Date();
      const orderNumber = generateOrderNumber();

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: input.customerId ?? null,
          customerName: input.customerName.trim(),
          phone: normalizedPhone,
          phoneDisplay: input.phone.trim(),
          address: input.address.trim(),
          area: areaClean,
          notes: input.notes.trim(),
          deliveryFee: deliveryFee.toFixed(2),
          totalPrice: grandTotal.toFixed(2),
          paymentMethod: 'cash_on_delivery',
          status: 'received',
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const createdItems = await tx
        .insert(orderItems)
        .values(
          pricedItems.map((item) => ({
            orderId: createdOrder.id,
            productId: item.productId,
            productName: item.productName,
            variantName: item.variantName,
            variantPrice: item.variantPrice !== null ? item.variantPrice.toFixed(2) : null,
            addonsJson: item.addons,
            quantity: item.quantity,
            unitPrice: item.unitPrice.toFixed(2),
            subtotal: item.subtotal.toFixed(2),
          })),
        )
        .returning();

      return toAdminOrderDTO(createdOrder, createdItems);
    });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      throw error;
    }
    console.error('Failed to create order:', error);
    throw new Error('تعذر تسجيل الطلب حاليًا. يرجى المحاولة مرة أخرى.', { cause: error });
  }
}

export async function findOrderForTracking(
  rawOrderNumber: string,
  rawPhone: string,
): Promise<PublicOrderDTO | null> {
  const orderNumber = normalizeOrderNumber(rawOrderNumber);
  const phone = normalizePhone(rawPhone);
  if (!orderNumber || !phone) {
    return null;
  }

  try {
    const matched = await db
      .select()
      .from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), eq(orders.phone, phone)))
      .limit(1);

    if (matched.length === 0) {
      return null;
    }

    const order = matched[0];
    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id))
      .orderBy(orderItems.id);

    return toPublicOrderDTO(order, items);
  } catch (error) {
    console.error('Failed to track order:', error);
    throw new Error('تعذر متابعة الطلب حاليًا.', { cause: error });
  }
}

export async function listOrdersForAdmin(filters: {
  search?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
}): Promise<AdminOrderDTO[]> {
  try {
    const conditions = [];

    if (filters.status && filters.status !== 'all') {
      conditions.push(eq(orders.status, filters.status));
    }

    if (filters.fromDate) {
      const start = new Date(`${filters.fromDate}T00:00:00.000Z`);
      if (!Number.isNaN(start.getTime())) {
        conditions.push(gte(orders.createdAt, start));
      }
    }

    if (filters.toDate) {
      const end = new Date(`${filters.toDate}T23:59:59.999Z`);
      if (!Number.isNaN(end.getTime())) {
        conditions.push(lte(orders.createdAt, end));
      }
    }

    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim();
      const pattern = `%${term}%`;
      const normalizedDigits = normalizePhone(term);
      if (normalizedDigits.length >= 4) {
        conditions.push(
          or(
            ilike(orders.orderNumber, pattern),
            ilike(orders.customerName, pattern),
            ilike(orders.phone, `%${normalizedDigits}%`),
            ilike(orders.phoneDisplay, pattern),
          ),
        );
      } else {
        conditions.push(
          or(
            ilike(orders.orderNumber, pattern),
            ilike(orders.customerName, pattern),
            ilike(orders.phoneDisplay, pattern),
          ),
        );
      }
    }

    const orderRows =
      conditions.length > 0
        ? await db
            .select()
            .from(orders)
            .where(and(...conditions))
            .orderBy(desc(orders.createdAt))
            .limit(200)
        : await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(200);

    if (orderRows.length === 0) {
      return [];
    }

    const orderIds = orderRows.map((o) => o.id);
    const allItems = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds))
      .orderBy(orderItems.id);

    const itemsByOrderId = new Map<number, OrderItemRow[]>();
    for (const item of allItems) {
      const list = itemsByOrderId.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrderId.set(item.orderId, list);
    }

    return orderRows.map((order) => toAdminOrderDTO(order, itemsByOrderId.get(order.id) ?? []));
  } catch (error) {
    console.error('Failed to list admin orders:', error);
    throw new Error('تعذر تحميل الطلبات.', { cause: error });
  }
}

export async function updateOrderStatus(
  id: number,
  status: OrderStatus,
  cancelReason?: string,
): Promise<{ adminOrder: AdminOrderDTO; publicOrder: PublicOrderDTO } | null> {
  try {
    const [updated] = await db
      .update(orders)
      .set({
        status,
        cancelReason: status === 'cancelled' ? (cancelReason?.trim() || 'تم الإلغاء بواسطة الإدارة') : null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id))
      .returning();

    if (!updated) {
      return null;
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, updated.id))
      .orderBy(orderItems.id);

    return {
      adminOrder: toAdminOrderDTO(updated, items),
      publicOrder: toPublicOrderDTO(updated, items),
    };
  } catch (error) {
    console.error('Failed to update order status:', error);
    throw new Error('تعذر تحديث حالة الطلب.', { cause: error });
  }
}

export async function getAdminStats(): Promise<DashboardStats> {
  try {
    const rows = await db
      .select({
        status: orders.status,
        totalPrice: orders.totalPrice,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .orderBy(desc(orders.createdAt));

    return computeDashboardStats(rows);
  } catch (error) {
    console.error('Failed to compute dashboard stats:', error);
    throw new Error('تعذر تحميل الإحصائيات.', { cause: error });
  }
}

// ---------- Categories ----------
export async function listCategories(onlyActive = false): Promise<CategoryDTO[]> {
  const rows = onlyActive
    ? await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(categories.sortOrder, categories.id)
    : await db.select().from(categories).orderBy(categories.sortOrder, categories.id);
  return rows.map(toCategoryDTO);
}

export async function createCategory(input: {
  name: string;
  nameEn?: string;
  description?: string;
  imageUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<CategoryDTO> {
  const [created] = await db
    .insert(categories)
    .values({
      name: input.name.trim(),
      nameEn: input.nameEn?.trim() ?? '',
      description: input.description?.trim() ?? '',
      imageUrl: input.imageUrl?.trim() ?? '',
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    })
    .returning();
  return toCategoryDTO(created);
}

export async function updateCategory(
  id: number,
  input: Partial<{
    name: string;
    nameEn: string;
    description: string;
    imageUrl: string;
    sortOrder: number;
    isActive: boolean;
  }>,
): Promise<CategoryDTO | null> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.nameEn !== undefined) patch.nameEn = input.nameEn.trim();
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.imageUrl !== undefined) patch.imageUrl = input.imageUrl.trim();
  if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
  if (input.isActive !== undefined) patch.isActive = input.isActive;
  const [updated] = await db
    .update(categories)
    .set(patch)
    .where(eq(categories.id, id))
    .returning();
  if (!updated) return null;
  if (input.name !== undefined) {
    await db
      .update(products)
      .set({ category: updated.name })
      .where(eq(products.categoryId, id));
  }
  return toCategoryDTO(updated);
}

export async function deleteCategory(id: number): Promise<boolean> {
  const deleted = await db
    .delete(categories)
    .where(eq(categories.id, id))
    .returning({ id: categories.id });
  return deleted.length > 0;
}

// ---------- Delivery Zones ----------
export interface DeliveryZoneDTO {
  id: number;
  name: string;
  fee: number;
  minOrder: number;
  isActive: boolean;
  createdAt: string;
}

function toZoneDTO(row: DeliveryZoneRow): DeliveryZoneDTO {
  return {
    id: row.id,
    name: row.name,
    fee: Number(row.fee),
    minOrder: Number(row.minOrder),
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listDeliveryZones(onlyActive = false): Promise<DeliveryZoneDTO[]> {
  const rows = onlyActive
    ? await db
        .select()
        .from(deliveryZones)
        .where(eq(deliveryZones.isActive, true))
        .orderBy(deliveryZones.id)
    : await db.select().from(deliveryZones).orderBy(deliveryZones.id);
  return rows.map(toZoneDTO);
}

export async function createDeliveryZone(input: {
  name: string;
  fee: number;
  minOrder: number;
  isActive?: boolean;
}): Promise<DeliveryZoneDTO> {
  const [created] = await db
    .insert(deliveryZones)
    .values({
      name: input.name.trim(),
      fee: input.fee.toFixed(2),
      minOrder: input.minOrder.toFixed(2),
      isActive: input.isActive ?? true,
    })
    .returning();
  return toZoneDTO(created);
}

export async function updateDeliveryZone(
  id: number,
  input: Partial<{ name: string; fee: number; minOrder: number; isActive: boolean }>,
): Promise<DeliveryZoneDTO | null> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.fee !== undefined) patch.fee = input.fee.toFixed(2);
  if (input.minOrder !== undefined) patch.minOrder = input.minOrder.toFixed(2);
  if (input.isActive !== undefined) patch.isActive = input.isActive;
  const [updated] = await db
    .update(deliveryZones)
    .set(patch)
    .where(eq(deliveryZones.id, id))
    .returning();
  return updated ? toZoneDTO(updated) : null;
}

export async function deleteDeliveryZone(id: number): Promise<boolean> {
  const deleted = await db
    .delete(deliveryZones)
    .where(eq(deliveryZones.id, id))
    .returning({ id: deliveryZones.id });
  return deleted.length > 0;
}

// ---------- Restaurant Settings ----------
export interface RestaurantSettingsDTO {
  id: number;
  restaurantName: string;
  tagline: string;
  phone: string;
  address: string;
  openingHours: string;
  defaultDeliveryFee: number;
  minOrderAmount: number;
  updatedAt: string;
}

function toSettingsDTO(row: RestaurantSettingsRow): RestaurantSettingsDTO {
  return {
    id: row.id,
    restaurantName: row.restaurantName,
    tagline: row.tagline,
    phone: row.phone,
    address: row.address,
    openingHours: row.openingHours,
    defaultDeliveryFee: Number(row.defaultDeliveryFee),
    minOrderAmount: Number(row.minOrderAmount),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getRestaurantSettings(): Promise<RestaurantSettingsDTO> {
  const rows = await db.select().from(restaurantSettings).orderBy(restaurantSettings.id).limit(1);
  if (rows.length > 0) {
    return toSettingsDTO(rows[0]);
  }
  const [inserted] = await db.insert(restaurantSettings).values({}).returning();
  return toSettingsDTO(inserted);
}

export async function updateRestaurantSettings(
  input: Partial<{
    restaurantName: string;
    tagline: string;
    phone: string;
    address: string;
    openingHours: string;
    defaultDeliveryFee: number;
    minOrderAmount: number;
  }>,
): Promise<RestaurantSettingsDTO> {
  const current = await getRestaurantSettings();
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.restaurantName !== undefined) patch.restaurantName = input.restaurantName.trim();
  if (input.tagline !== undefined) patch.tagline = input.tagline.trim();
  if (input.phone !== undefined) patch.phone = input.phone.trim();
  if (input.address !== undefined) patch.address = input.address.trim();
  if (input.openingHours !== undefined) patch.openingHours = input.openingHours.trim();
  if (input.defaultDeliveryFee !== undefined) {
    patch.defaultDeliveryFee = input.defaultDeliveryFee.toFixed(2);
  }
  if (input.minOrderAmount !== undefined) {
    patch.minOrderAmount = input.minOrderAmount.toFixed(2);
  }
  const [updated] = await db
    .update(restaurantSettings)
    .set(patch)
    .where(eq(restaurantSettings.id, current.id))
    .returning();
  return toSettingsDTO(updated);
}

// ---------- Customers ----------
export interface CustomerProfileDTO {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  defaultAddress: string;
  defaultArea: string;
  createdAt: string;
  updatedAt: string;
}

function toCustomerDTO(row: CustomerRow): CustomerProfileDTO {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    defaultAddress: row.defaultAddress,
    defaultArea: row.defaultArea,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function upsertCustomerFromAuth(input: {
  firebaseUid: string;
  email: string;
  fullName?: string;
}): Promise<CustomerProfileDTO> {
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = await db
    .select()
    .from(customers)
    .where(eq(customers.firebaseUid, input.firebaseUid))
    .limit(1);
  if (existing.length > 0) {
    return toCustomerDTO(existing[0]);
  }
  const byEmail = await db
    .select()
    .from(customers)
    .where(eq(customers.email, cleanEmail))
    .limit(1);
  if (byEmail.length > 0) {
    const [updated] = await db
      .update(customers)
      .set({ firebaseUid: input.firebaseUid, updatedAt: new Date() })
      .where(eq(customers.id, byEmail[0].id))
      .returning();
    return toCustomerDTO(updated);
  }
  const [created] = await db
    .insert(customers)
    .values({
      firebaseUid: input.firebaseUid,
      email: cleanEmail,
      fullName: input.fullName?.trim() ?? '',
    })
    .returning();
  return toCustomerDTO(created);
}

export async function updateCustomerProfile(
  firebaseUid: string,
  input: {
    fullName?: string;
    phone?: string;
    defaultAddress?: string;
    defaultArea?: string;
  },
): Promise<CustomerProfileDTO | null> {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.fullName !== undefined) patch.fullName = input.fullName.trim();
  if (input.phone !== undefined) patch.phone = input.phone.trim();
  if (input.defaultAddress !== undefined) patch.defaultAddress = input.defaultAddress.trim();
  if (input.defaultArea !== undefined) patch.defaultArea = input.defaultArea.trim();
  const [updated] = await db
    .update(customers)
    .set(patch)
    .where(eq(customers.firebaseUid, firebaseUid))
    .returning();
  return updated ? toCustomerDTO(updated) : null;
}

export async function listOrdersForCustomer(customerId: number): Promise<PublicOrderDTO[]> {
  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.createdAt))
    .limit(50);

  if (orderRows.length === 0) return [];
  const ids = orderRows.map((o) => o.id);
  const allItems = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, ids))
    .orderBy(orderItems.id);
  const map = new Map<number, OrderItemRow[]>();
  for (const item of allItems) {
    const arr = map.get(item.orderId) ?? [];
    arr.push(item);
    map.set(item.orderId, arr);
  }
  return orderRows.map((o) => toPublicOrderDTO(o, map.get(o.id) ?? []));
}
