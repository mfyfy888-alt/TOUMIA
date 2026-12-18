import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Beef,
  CheckCircle2,
  Clock,
  Coffee,
  Cookie,
  Flame,
  IceCream2,
  Salad,
  Sandwich,
  Search,
  ShoppingBag,
  Sparkles,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import {
  filterProducts,
  getEffectiveProductPrice,
  hasActiveDiscount,
  sortProducts,
  type CatalogSortOption,
} from '../shared/catalog';
import { formatEgp } from '../shared/orders';
import type { CategoryDTO, Product } from '../types';

interface MenuPageProps {
  products: Product[];
  dbCategories: CategoryDTO[];
  initialCategoryId?: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onAddToCart: (product: Product, quantity: number, sourceRect?: DOMRect) => void;
  onNavigate: (path: string) => void;
}

function getCategoryIcon(name: string) {
  if (name.includes('شاورما')) return Flame;
  if (name.includes('فراخ') || name.includes('بروستد')) return Utensils;
  if (name.includes('مشويات')) return Flame;
  if (name.includes('ساندوتش') || name.includes('برجر') || name.includes('حواوشي')) return Sandwich;
  if (name.includes('كريب')) return Cookie;
  if (name.includes('مقبلات') || name.includes('بطاطس')) return Salad;
  if (name.includes('صوص') || name.includes('إضاف')) return Sparkles;
  if (name.includes('مشروب')) return Coffee;
  if (name.includes('حلو')) return IceCream2;
  if (name.includes('وجب')) return Beef;
  return UtensilsCrossed;
}

export function MenuPage({
  products,
  dbCategories,
  initialCategoryId,
  loading,
  error,
  onRetry,
  onAddToCart,
  onNavigate,
}: MenuPageProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>(
    initialCategoryId && initialCategoryId > 0 ? initialCategoryId : 'all',
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<CatalogSortOption>('default');
  const [addedId, setAddedId] = useState<number | null>(null);

  const activeCategories = useMemo(
    () => dbCategories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
    [dbCategories],
  );

  const countByCategory = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of products) {
      if (p.categoryId) {
        map.set(p.categoryId, (map.get(p.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [products]);

  const effectiveCategoryId =
    selectedCategoryId !== 'all' && activeCategories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : 'all';

  const visibleProducts = useMemo(() => {
    const filtered = filterProducts(products, {
      categoryId: effectiveCategoryId === 'all' ? null : effectiveCategoryId,
      query: searchQuery,
    });
    return sortProducts(filtered, sortBy);
  }, [products, effectiveCategoryId, searchQuery, sortBy]);

  const handleAdd = (product: Product, sourceRect?: DOMRect) => {
    const hasRequiredChoices =
      product.variants.some((v) => v.isAvailable) ||
      product.addons.some((a) => a.isAvailable && a.isRequired);
    if (hasRequiredChoices) {
      onNavigate(`/product/${product.id}`);
      return;
    }
    onAddToCart(product, 1, sourceRect);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  const selectedCategoryObj =
    effectiveCategoryId === 'all'
      ? null
      : activeCategories.find((c) => c.id === effectiveCategoryId) ?? null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] mb-1.5">
            <span className="w-5 h-px bg-[#D4AF37]" aria-hidden="true" />
            <span>قائمة الطعام الديناميكية</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
            منيو مطعم تومية
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-[#B8AD98]">
          الأقسام والأسعار محدّثة لحظيًا من قاعدة البيانات · الدفع نقدًا عند الاستلام
        </p>
      </div>

      {/* Category Visual Cards Strip (Mobile-First Horizontal Scroll) */}
      {activeCategories.length > 0 && (
        <section aria-label="الأقسام الرئيسية للمنيو" className="mb-6">
          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2 snap-x">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`snap-start shrink-0 w-28 sm:w-32 rounded-xl border p-2.5 text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                effectiveCategoryId === 'all'
                  ? 'bg-[#201D17] border-[#D4AF37] shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
                  : 'bg-[#171511] border-[#342C1E] hover:border-[#D4AF37]/60'
              }`}
            >
              <div className="w-full h-14 rounded-lg bg-[#0D0C0A] border border-[#342C1E] flex items-center justify-center">
                <UtensilsCrossed className="h-5 w-5 text-[#D4AF37]" />
              </div>
              <span className="text-xs font-bold text-[#F5EFE4] line-clamp-1">كل الأقسام</span>
              <span className="text-[10px] tabular-nums text-[#B8AD98]">{products.length} صنف</span>
            </button>

            {activeCategories.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              const count = countByCategory.get(cat.id) ?? 0;
              const isSelected = effectiveCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`snap-start shrink-0 w-28 sm:w-32 rounded-xl border p-2.5 text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#201D17] border-[#D4AF37] shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
                      : 'bg-[#171511] border-[#342C1E] hover:border-[#D4AF37]/60'
                  }`}
                >
                  <div className="w-full h-14 rounded-lg overflow-hidden bg-[#0D0C0A] border border-[#342C1E] flex items-center justify-center">
                    {cat.imageUrl ? (
                      <FoodImage
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Icon className={`h-5 w-5 ${isSelected ? 'text-[#D4AF37]' : 'text-[#D4AF37]/75'}`} />
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#F5EFE4] line-clamp-1">{cat.name}</span>
                  <span className="text-[10px] tabular-nums text-[#B8AD98]">{count} صنف</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Sort Toolbar */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#D4AF37]"
            aria-hidden="true"
          />
          <input
            type="text"
            role="searchbox"
            inputMode="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم المنتج أو المكونات..."
            aria-label="البحث في القائمة"
            className="w-full h-10 ps-10 pe-10 rounded-lg bg-[#171511] border border-[#342C1E] text-sm text-[#F5EFE4] placeholder:text-[#B8AD98]/70 focus:outline-none focus:border-[#D4AF37] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute top-1/2 -translate-y-1/2 end-3 text-[#B8AD98] hover:text-[#D4AF37] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 bg-[#171511] border border-[#342C1E] rounded-lg px-3 h-10">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
            <label htmlFor="menuSort" className="sr-only">ترتيب المنتجات</label>
            <select
              id="menuSort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
              className="bg-transparent text-xs sm:text-sm text-[#F5EFE4] focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-[#171511]">الترتيب الافتراضي</option>
              <option value="best_seller" className="bg-[#171511]">الأكثر مبيعًا</option>
              <option value="newest" className="bg-[#171511]">الأحدث</option>
              <option value="price_asc" className="bg-[#171511]">السعر: الأقل للأعلى</option>
              <option value="price_desc" className="bg-[#171511]">السعر: الأعلى للأقل</option>
            </select>
          </div>
          <p className="text-xs text-[#B8AD98] tabular-nums whitespace-nowrap">
            <span className="font-mono font-semibold text-[#F5EFE4]">{visibleProducts.length}</span> صنف
          </p>
        </div>
      </div>

      {selectedCategoryObj && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#342C1E]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F5EFE4]">
              {selectedCategoryObj.name}
              {selectedCategoryObj.nameEn && (
                <span className="text-xs font-normal text-[#B8AD98] ms-2" dir="ltr">
                  {selectedCategoryObj.nameEn}
                </span>
              )}
            </h2>
            {selectedCategoryObj.description && (
              <p className="text-xs text-[#B8AD98] mt-0.5">{selectedCategoryObj.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSelectedCategoryId('all')}
            className="text-xs font-semibold text-[#D4AF37] hover:text-[#E5C158] cursor-pointer"
          >
            عرض كل الأقسام
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 animate-pulse">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="p-3 rounded-xl bg-[#171511] border border-[#342C1E] space-y-3">
              <div className="aspect-[16/11] rounded-lg bg-[#201D17]" />
              <div className="h-3 w-20 bg-[#201D17] rounded" />
              <div className="h-4 w-3/4 bg-[#201D17] rounded" />
              <div className="h-8 w-full bg-[#201D17] rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-12 px-6 text-center rounded-2xl bg-[#171511] border border-[#342C1E]">
          <p className="text-[#F87171] font-semibold mb-3">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-5 py-2.5 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-2xl bg-[#171511] border border-[#342C1E] max-w-2xl mx-auto space-y-3">
          <UtensilsCrossed className="h-9 w-9 text-[#D4AF37]/60 mx-auto" strokeWidth={1.6} />
          <h2 className="font-display text-lg font-bold text-[#F5EFE4]">
            {selectedCategoryObj
              ? `لا توجد أصناف منشورة داخل قسم "${selectedCategoryObj.name}" حاليًا`
              : 'لا توجد أصناف مطابقة'}
          </h2>
          <p className="text-sm text-[#B8AD98]">
            {searchQuery
              ? 'جرّب كلمة بحث أخرى أو اختر قسمًا مختلفًا.'
              : 'يمكن لصاحب المطعم إضافة أصناف جديدة لهذا القسم مباشرة من لوحة الإدارة.'}
          </p>
          {(selectedCategoryId !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setSearchQuery('');
              }}
              className="px-5 py-2 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
            >
              عرض كل الأصناف
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {visibleProducts.map((item) => {
            const isJustAdded = addedId === item.id;
            const discounted = hasActiveDiscount(item);
            const effectivePrice = getEffectiveProductPrice(item);
            const hasChoices =
              item.variants.some((v) => v.isAvailable) ||
              item.addons.some((a) => a.isAvailable && a.isRequired);

            return (
              <article
                key={item.id}
                className={`flex flex-col p-2.5 sm:p-3 rounded-xl bg-[#171511] border transition-colors ${
                  item.isAvailable
                    ? 'border-[#342C1E] hover:border-[#D4AF37]/50'
                    : 'border-[#342C1E]/60 opacity-75'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${item.id}`)}
                  className="relative block w-full aspect-[16/11] rounded-lg overflow-hidden bg-[#201D17] mb-2.5 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  aria-label={`عرض تفاصيل ${item.name}`}
                >
                  <FoodImage
                    src={item.imageUrl}
                    alt={item.name}
                    className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05] ${
                      !item.isAvailable ? 'grayscale' : ''
                    }`}
                  />
                  {(item.isBestSeller || item.isNew || discounted) && (
                    <div className="absolute top-1.5 start-1.5 flex flex-wrap gap-1">
                      {item.isBestSeller && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#D4AF37] text-[#0D0C0A]">
                          الأكثر مبيعًا
                        </span>
                      )}
                      {item.isNew && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#34D399] text-[#0D0C0A]">
                          جديد
                        </span>
                      )}
                      {discounted && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#F87171] text-[#0D0C0A]">
                          خصم
                        </span>
                      )}
                    </div>
                  )}
                </button>

                <div className="flex items-center justify-between gap-1 text-[11px] text-[#B8AD98] mb-1">
                  <span className="truncate">{item.category}</span>
                  <span
                    className={`shrink-0 ${
                      item.isAvailable ? 'text-[#34D399] font-medium' : 'text-[#F87171] font-medium'
                    }`}
                  >
                    {item.isAvailable ? 'متاح' : 'غير متاح'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${item.id}`)}
                  className="text-right cursor-pointer"
                >
                  <h2 className="font-display text-sm sm:text-base font-bold text-[#F5EFE4] hover:text-[#D4AF37] transition-colors mb-1 line-clamp-1">
                    {item.name}
                  </h2>
                </button>

                <p className="text-xs text-[#B8AD98] line-clamp-2 mb-2 flex-1 leading-relaxed">
                  {item.description}
                </p>

                {item.preparationTime && (
                  <p className="inline-flex items-center gap-1 text-[10px] text-[#B8AD98] mb-2">
                    <Clock className="h-3 w-3 text-[#D4AF37]/80" />
                    <span>{item.preparationTime}</span>
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#342C1E]">
                  <div className="flex flex-col leading-tight">
                    {discounted && (
                      <span className="text-[11px] text-[#B8AD98] line-through tabular-nums whitespace-nowrap">
                        {formatEgp(item.price)}
                      </span>
                    )}
                    <span className="text-sm sm:text-base font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
                      {formatEgp(effectivePrice)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!item.isAvailable}
                    onClick={(e) => handleAdd(item, e.currentTarget.getBoundingClientRect())}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.97] disabled:bg-[#342C1E] disabled:text-[#B8AD98] rounded-md transition-all cursor-pointer whitespace-nowrap"
                  >
                    {isJustAdded ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تمت</span>
                      </>
                    ) : hasChoices ? (
                      <span>اختر</span>
                    ) : (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>أضف</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
