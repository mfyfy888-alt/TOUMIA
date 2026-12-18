export interface CatalogItem {
  id: number;
  name: string;
  description: string;
  category: string;
  categoryId?: number | null;
  price: number;
  discountPrice?: number | null;
  imageUrl: string;
  isAvailable: boolean;
  isBestSeller?: boolean;
  isNew?: boolean;
  sortOrder?: number;
}

export type CatalogSortOption = 'default' | 'price_asc' | 'price_desc' | 'best_seller' | 'newest';

/**
 * Normalizes Arabic and Latin text for forgiving catalog search:
 * lowercases, trims, collapses whitespace, strips diacritics/tatweel,
 * and unifies common Arabic letter variants (alef forms, ta marbuta, alif maqsura).
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a product has a valid active discount lower than its base price.
 */
export function hasActiveDiscount(product: {
  price: number;
  discountPrice?: number | null;
}): boolean {
  const dp = product.discountPrice;
  return typeof dp === 'number' && Number.isFinite(dp) && dp > 0 && dp < product.price;
}

/**
 * Returns the effective unit price (discounted if valid, otherwise base price).
 */
export function getEffectiveProductPrice(product: {
  price: number;
  discountPrice?: number | null;
}): number {
  return hasActiveDiscount(product) ? product.discountPrice! : product.price;
}

/**
 * Computes unit price in integer cents to avoid floating-point drift.
 */
export function computeConfiguredUnitPrice(input: {
  basePrice: number;
  discountPrice?: number | null;
  variantPrice?: number | null;
  addons?: Array<{ price: number }>;
}): number {
  const chosenBase =
    typeof input.variantPrice === 'number' && Number.isFinite(input.variantPrice)
      ? input.variantPrice
      : getEffectiveProductPrice({ price: input.basePrice, discountPrice: input.discountPrice });

  let cents = Math.round(Math.max(0, chosenBase) * 100);
  if (input.addons) {
    for (const addon of input.addons) {
      if (Number.isFinite(addon.price) && addon.price > 0) {
        cents += Math.round(addon.price * 100);
      }
    }
  }
  return cents / 100;
}

/**
 * Builds a deterministic cart line key from product, optional variant, and sorted addon IDs.
 */
export function buildCartItemKey(
  productId: number,
  variantId?: number | null,
  addonIds?: number[],
): string {
  const vPart = variantId ? `v${variantId}` : 'v0';
  const sortedAddons = Array.from(new Set(addonIds ?? [])).sort((a, b) => a - b);
  const aPart = sortedAddons.length > 0 ? `a${sortedAddons.join('-')}` : 'a0';
  return `${productId}:${vPart}:${aPart}`;
}

/**
 * Extracts unique non-empty product categories directly from catalog data.
 */
export function extractCategories<T extends Pick<CatalogItem, 'category'>>(products: T[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of products) {
    const trimmed = item.category.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

/**
 * Filters products by selected category ('all' matches all) and search query.
 */
export function filterProducts<T extends Pick<CatalogItem, 'name' | 'description' | 'category' | 'categoryId'>>(
  products: T[],
  options: { category?: string; categoryId?: number | null; query?: string },
): T[] {
  const selectedCategory = options.category?.trim() || 'all';
  const normalizedQuery = normalizeSearchText(options.query || '');

  return products.filter((item) => {
    if (typeof options.categoryId === 'number' && options.categoryId > 0) {
      if (item.categoryId !== options.categoryId) {
        return false;
      }
    } else if (selectedCategory !== 'all' && item.category.trim() !== selectedCategory) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = normalizeSearchText(`${item.name} ${item.description} ${item.category}`);
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Sorts products according to storefront sort control.
 */
export function sortProducts<T extends CatalogItem>(
  products: T[],
  sortBy: CatalogSortOption,
): T[] {
  const copy = [...products];
  switch (sortBy) {
    case 'price_asc':
      return copy.sort((a, b) => getEffectiveProductPrice(a) - getEffectiveProductPrice(b));
    case 'price_desc':
      return copy.sort((a, b) => getEffectiveProductPrice(b) - getEffectiveProductPrice(a));
    case 'best_seller':
      return copy.sort((a, b) => {
        const diff = Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller));
        if (diff !== 0) return diff;
        return (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id;
      });
    case 'newest':
      return copy.sort((a, b) => {
        const diff = Number(Boolean(b.isNew)) - Number(Boolean(a.isNew));
        if (diff !== 0) return diff;
        return b.id - a.id;
      });
    default:
      return copy.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id);
  }
}
