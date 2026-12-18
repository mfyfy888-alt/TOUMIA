export type OrderStatus =
  | 'received'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export const ORDER_STATUS_STEPS: ReadonlyArray<{
  key: Exclude<OrderStatus, 'cancelled'>;
  label: string;
  description: string;
  stepNumber: number;
}> = [
  {
    key: 'received',
    label: 'تم استلام الطلب',
    description: 'وصل طلبك إلى مطبخ تومية وبانتظار المراجعة.',
    stepNumber: 1,
  },
  {
    key: 'confirmed',
    label: 'تم تأكيد الطلب',
    description: 'أكد فريق المطعم طلبك وبدأ تجهيز المكونات.',
    stepNumber: 2,
  },
  {
    key: 'preparing',
    label: 'جاري التحضير',
    description: 'يُحضر ساندوتش الشاورما الآن طازجًا على الصاج.',
    stepNumber: 3,
  },
  {
    key: 'ready',
    label: 'الطلب جاهز',
    description: 'تم تغليف طلبك ساخنًا وهو جاهز للخروج.',
    stepNumber: 4,
  },
  {
    key: 'out_for_delivery',
    label: 'خرج للتوصيل',
    description: 'المندوب في طريقه إليك الآن بالعنوان المحدد.',
    stepNumber: 5,
  },
  {
    key: 'delivered',
    label: 'تم التسليم',
    description: 'بالهناء والشفاء! وصل طلبك بنجاح.',
    stepNumber: 6,
  },
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  received: 'تم استلام الطلب',
  confirmed: 'تم تأكيد الطلب',
  preparing: 'جاري التحضير',
  ready: 'الطلب جاهز',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'تم إلغاء الطلب',
};

export const ALL_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'received',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && ALL_ORDER_STATUSES.includes(value as OrderStatus);
}

export function getStatusStepIndex(status: OrderStatus): number {
  if (status === 'cancelled') return -1;
  return ORDER_STATUS_STEPS.findIndex((s) => s.key === status);
}

export function normalizePhone(raw: string): string {
  // Convert Arabic-Indic and Eastern Arabic digits to ASCII digits
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  let normalized = '';
  for (const ch of raw) {
    const arIndex = arabicDigits.indexOf(ch);
    const faIndex = persianDigits.indexOf(ch);
    if (arIndex !== -1) {
      normalized += String(arIndex);
    } else if (faIndex !== -1) {
      normalized += String(faIndex);
    } else if (ch >= '0' && ch <= '9') {
      normalized += ch;
    }
  }
  // Normalize Egyptian country prefix (+20 / 0020) when followed by local 10 digits
  if (normalized.startsWith('0020') && normalized.length === 14) {
    normalized = `0${normalized.slice(4)}`;
  } else if (normalized.startsWith('20') && normalized.length === 12) {
    normalized = `0${normalized.slice(2)}`;
  }
  return normalized;
}

export function normalizeOrderNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatEgp(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num)) return '0 جنيه';
  const rounded = Math.round(num * 100) / 100;
  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `${formatted} ج.م`;
}

export function formatArabicDateTime(isoOrDate: string | Date): string {
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export interface PricedItemInput {
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export interface PricedItemOutput {
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export function calculateOrderPricing(items: PricedItemInput[]): {
  items: PricedItemOutput[];
  totalPrice: number;
} {
  let totalCents = 0;
  const priced: PricedItemOutput[] = items.map((item) => {
    const qty = Math.floor(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Quantity must be a positive integer');
    }
    const unitCents = Math.round(item.unitPrice * 100);
    if (!Number.isFinite(unitCents) || unitCents < 0) {
      throw new Error('Unit price cannot be negative');
    }
    const subtotalCents = unitCents * qty;
    totalCents += subtotalCents;
    return {
      productId: item.productId,
      productName: item.productName,
      unitPrice: unitCents / 100,
      quantity: qty,
      subtotal: subtotalCents / 100,
    };
  });

  return {
    items: priced,
    totalPrice: totalCents / 100,
  };
}

export interface StatOrderInput {
  status: string;
  totalPrice: number | string;
  createdAt: string | Date;
}

export interface DailySalesPoint {
  date: string;
  ordersCount: number;
  revenue: number;
}

export interface MonthlySalesPoint {
  month: string;
  ordersCount: number;
  revenue: number;
}

export interface DashboardStats {
  totalOrders: number;
  newOrders: number;
  preparingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalSales: number;
  daily: DailySalesPoint[];
  monthly: MonthlySalesPoint[];
}

export function computeDashboardStats(orderList: StatOrderInput[]): DashboardStats {
  let newOrders = 0;
  let preparingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let totalSalesCents = 0;

  const dailyMap = new Map<string, { ordersCount: number; revenueCents: number }>();
  const monthlyMap = new Map<string, { ordersCount: number; revenueCents: number }>();

  for (const order of orderList) {
    const priceNum = typeof order.totalPrice === 'string' ? Number(order.totalPrice) : order.totalPrice;
    const priceCents = Number.isFinite(priceNum) ? Math.round(priceNum * 100) : 0;

    if (order.status === 'received' || order.status === 'confirmed') {
      newOrders += 1;
    } else if (order.status === 'preparing' || order.status === 'ready' || order.status === 'out_for_delivery') {
      preparingOrders += 1;
    } else if (order.status === 'delivered') {
      completedOrders += 1;
    } else if (order.status === 'cancelled') {
      cancelledOrders += 1;
    }

    if (order.status !== 'cancelled') {
      totalSalesCents += priceCents;
    }

    const dt = order.createdAt instanceof Date ? order.createdAt : new Date(order.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      const dayKey = dt.toISOString().slice(0, 10);
      const monthKey = dt.toISOString().slice(0, 7);

      const dEntry = dailyMap.get(dayKey) ?? { ordersCount: 0, revenueCents: 0 };
      dEntry.ordersCount += 1;
      if (order.status !== 'cancelled') dEntry.revenueCents += priceCents;
      dailyMap.set(dayKey, dEntry);

      const mEntry = monthlyMap.get(monthKey) ?? { ordersCount: 0, revenueCents: 0 };
      mEntry.ordersCount += 1;
      if (order.status !== 'cancelled') mEntry.revenueCents += priceCents;
      monthlyMap.set(monthKey, mEntry);
    }
  }

  const daily = Array.from(dailyMap.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 14)
    .map(([date, val]) => ({
      date,
      ordersCount: val.ordersCount,
      revenue: val.revenueCents / 100,
    }));

  const monthly = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 12)
    .map(([month, val]) => ({
      month,
      ordersCount: val.ordersCount,
      revenue: val.revenueCents / 100,
    }));

  return {
    totalOrders: orderList.length,
    newOrders,
    preparingOrders,
    completedOrders,
    cancelledOrders,
    totalSales: totalSalesCents / 100,
    daily,
    monthly,
  };
}
