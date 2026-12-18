import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface SelectedAddonSnapshot {
  id: number;
  name: string;
  price: number;
}

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  nameEn: text('name_en').notNull().default(''),
  description: text('description').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    imageUrl: text('image_url').notNull(),
    extraImages: text('extra_images').array().notNull().default(sql`'{}'::text[]`),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    category: text('category').notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    discountPrice: numeric('discount_price', { precision: 10, scale: 2 }),
    isAvailable: boolean('is_available').notNull().default(true),
    isBestSeller: boolean('is_best_seller').notNull().default(false),
    isNew: boolean('is_new').notNull().default(false),
    preparationTime: text('preparation_time').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('products_category_id_idx').on(table.categoryId),
    index('products_sort_order_idx').on(table.sortOrder),
    check('products_price_non_negative', sql`${table.price} >= 0`),
    check(
      'products_discount_price_non_negative',
      sql`${table.discountPrice} IS NULL OR ${table.discountPrice} >= 0`,
    ),
  ],
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    isAvailable: boolean('is_available').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [
    index('product_variants_product_id_idx').on(table.productId),
    check('product_variants_price_non_negative', sql`${table.price} >= 0`),
  ],
);

export const addons = pgTable(
  'addons',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull().unique(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull().default('0.00'),
    isAvailable: boolean('is_available').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('addons_price_non_negative', sql`${table.price} >= 0`),
  ],
);

export const productAddons = pgTable(
  'product_addons',
  {
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    addonId: integer('addon_id')
      .notNull()
      .references(() => addons.id, { onDelete: 'cascade' }),
    isRequired: boolean('is_required').notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.addonId] }),
    index('product_addons_product_id_idx').on(table.productId),
    index('product_addons_addon_id_idx').on(table.addonId),
  ],
);

export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    firebaseUid: text('firebase_uid').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull().default(''),
    phone: text('phone').notNull().default(''),
    defaultAddress: text('default_address').notNull().default(''),
    defaultArea: text('default_area').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('customers_email_idx').on(table.email),
  ],
);

export const deliveryZones = pgTable(
  'delivery_zones',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull().unique(),
    fee: numeric('fee', { precision: 10, scale: 2 }).notNull().default('0.00'),
    minOrder: numeric('min_order', { precision: 10, scale: 2 }).notNull().default('0.00'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('delivery_zones_fee_non_negative', sql`${table.fee} >= 0`),
    check('delivery_zones_min_order_non_negative', sql`${table.minOrder} >= 0`),
  ],
);

export const restaurantSettings = pgTable(
  'restaurant_settings',
  {
    id: serial('id').primaryKey(),
    restaurantName: text('restaurant_name').notNull().default('تومية TOUMIA'),
    tagline: text('tagline')
      .notNull()
      .default('مطعم متخصص في الشاورما السورية الأصيلة، مع الثومية الكريمية الطازجة يوميًا.'),
    phone: text('phone').notNull().default('0100 000 0000'),
    address: text('address').notNull().default('القاهرة — خدمة التوصيل السريع للمناطق المجاورة'),
    openingHours: text('opening_hours').notNull().default('يوميًا من 12 ظهرًا حتى 2 صباحًا'),
    defaultDeliveryFee: numeric('default_delivery_fee', { precision: 10, scale: 2 })
      .notNull()
      .default('0.00'),
    minOrderAmount: numeric('min_order_amount', { precision: 10, scale: 2 })
      .notNull()
      .default('0.00'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('settings_fee_non_negative', sql`${table.defaultDeliveryFee} >= 0`),
    check('settings_min_order_non_negative', sql`${table.minOrderAmount} >= 0`),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    phone: text('phone').notNull(),
    phoneDisplay: text('phone_display').notNull(),
    address: text('address').notNull(),
    area: text('area').notNull(),
    notes: text('notes').notNull().default(''),
    deliveryFee: numeric('delivery_fee', { precision: 10, scale: 2 }).notNull().default('0.00'),
    totalPrice: numeric('total_price', { precision: 10, scale: 2 }).notNull(),
    paymentMethod: text('payment_method').notNull().default('cash_on_delivery'),
    status: text('status').notNull().default('received'),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('orders_phone_idx').on(table.phone),
    index('orders_status_idx').on(table.status),
    index('orders_created_at_idx').on(table.createdAt),
    index('orders_customer_id_idx').on(table.customerId),
    check('orders_total_non_negative', sql`${table.totalPrice} >= 0`),
    check('orders_delivery_fee_non_negative', sql`${table.deliveryFee} >= 0`),
    check(
      'orders_valid_status',
      sql`${table.status} IN ('received', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled')`,
    ),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    productName: text('product_name').notNull(),
    variantName: text('variant_name'),
    variantPrice: numeric('variant_price', { precision: 10, scale: 2 }),
    addonsJson: jsonb('addons_json')
      .$type<SelectedAddonSnapshot[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    quantity: integer('quantity').notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull(),
  },
  (table) => [
    index('order_items_order_id_idx').on(table.orderId),
    check('order_items_positive_quantity', sql`${table.quantity} > 0`),
    check('order_items_non_negative_price', sql`${table.unitPrice} >= 0`),
    check('order_items_non_negative_subtotal', sql`${table.subtotal} >= 0`),
  ],
);

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('admin'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  categoryRef: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  variants: many(productVariants),
  productAddons: many(productAddons),
  orderItems: many(orderItems),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const addonsRelations = relations(addons, ({ many }) => ({
  productAddons: many(productAddons),
}));

export const productAddonsRelations = relations(productAddons, ({ one }) => ({
  product: one(products, {
    fields: [productAddons.productId],
    references: [products.id],
  }),
  addon: one(addons, {
    fields: [productAddons.addonId],
    references: [addons.id],
  }),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export type CategoryRow = typeof categories.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type ProductVariantRow = typeof productVariants.$inferSelect;
export type AddonRow = typeof addons.$inferSelect;
export type ProductAddonRow = typeof productAddons.$inferSelect;
export type CustomerRow = typeof customers.$inferSelect;
export type DeliveryZoneRow = typeof deliveryZones.$inferSelect;
export type RestaurantSettingsRow = typeof restaurantSettings.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type AdminUserRow = typeof adminUsers.$inferSelect;
