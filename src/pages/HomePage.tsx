import { useState } from 'react';
import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  CheckCircle2,
  Flame,
  Clock,
  Truck,
  ChevronDown,
  ChefHat,
  ClipboardList,
  Search,
  X,
} from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import { extractCategories, filterProducts } from '../shared/catalog';
import { formatEgp } from '../shared/orders';
import type { Product } from '../types';

interface HomePageProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onAddToCart: (product: Product, quantity: number, sourceRect?: DOMRect) => void;
  onNavigate: (path: string) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_shawarma_banner_1797631746535.jpg';
const TOUMIA_FEATURE_IMAGE = '/src/assets/images/feature_toumia_sauce_1797631748656.jpg';
const GRILL_FEATURE_IMAGE = '/src/assets/images/feature_saj_grill_1797631747306.jpg';

const INGREDIENTS = [
  'صدور دجاج متبلة',
  'ثومية كريمية طازجة',
  'خبز صاج محمّص',
  'بطاطس ومخلل لفت',
];

const ORDER_STEPS = [
  {
    number: '01',
    icon: ClipboardList,
    title: 'اختر طلبك بسهولة',
    description: 'حدد الكمية المناسبة وأدخل عنوانك ورقم هاتفك في أقل من دقيقة.',
  },
  {
    number: '02',
    icon: ChefHat,
    title: 'تحضير طازج على الصاج',
    description: 'يبدأ تجهيز ساندوتشك فور تأكيد الطلب مع ثومية طازجة وتحميص ذهبي.',
  },
  {
    number: '03',
    icon: Truck,
    title: 'توصيل سريع وتتبع لحظي',
    description: 'تابع حالة طلبك مرحلة بمرحلة وادفع نقدًا عند الاستلام بكل راحة.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'ما هي طرق الدفع المتاحة؟',
    a: 'الدفع حاليًا نقدًا عند الاستلام لضمان أعلى سهولة وسرعة بدون أي خطوات إلكترونية.',
  },
  {
    q: 'كيف أتابع حالة طلبي بعد التأكيد؟',
    a: 'بمجرد تسجيل الطلب تحصل على رقم طلب خاص بك، ويمكنك إدخاله مع رقم هاتفك في صفحة "تتبع طلبك" لمشاهدة كل مرحلة لحظيًا.',
  },
  {
    q: 'هل يمكن إضافة ملاحظات خاصة على الطلب؟',
    a: 'نعم، في خطوة إتمام الطلب ستجد خانة للملاحظات الإضافية لطلب زيادة ثومية أو تقليل مخلل أو أي تعليمات توصيل.',
  },
  {
    q: 'ما هي مواعيد العمل اليومية؟',
    a: 'نستقبل الطلبات يوميًا من الساعة 12 ظهرًا حتى الساعة 2 صباحًا.',
  },
];

export function HomePage({
  products,
  loading,
  error,
  onRetry,
  onAddToCart,
  onNavigate,
}: HomePageProps) {
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [addedId, setAddedId] = useState<number | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const categories = extractCategories(products);
  const effectiveCategory =
    selectedCategory !== 'all' && !categories.includes(selectedCategory)
      ? 'all'
      : selectedCategory;
  const filteredProducts = filterProducts(products, {
    category: effectiveCategory,
    query: searchQuery,
  });
  const isFiltered = effectiveCategory !== 'all' || searchQuery.trim().length > 0;

  const getQty = (id: number) => quantities[id] ?? 1;
  const setQty = (id: number, next: number) => {
    setQuantities((prev) => ({ ...prev, [id]: Math.max(1, Math.min(20, next)) }));
  };

  const handleAdd = (product: Product, sourceRect?: DOMRect) => {
    const hasChoices =
      product.variants.some((v) => v.isAvailable) ||
      product.addons.some((a) => a.isAvailable && a.isRequired);
    if (hasChoices) {
      onNavigate(`/product/${product.id}`);
      return;
    }
    const qty = getQty(product.id);
    onAddToCart(product, qty, sourceRect);
    setAddedId(product.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === product.id ? null : curr));
    }, 1800);
  };

  const primaryProduct = products[0];

  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 start-0 w-full h-[520px] hero-gold-glow opacity-80"
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-14 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] mb-3.5">
                <span className="w-6 h-px bg-[#D4AF37]" aria-hidden="true" />
                <span>مطبخ سوري متخصص · تحضير يومي طازج</span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#F5EFE4] leading-[1.38] tracking-tight mb-5 [text-wrap:balance]">
                شاورما فراخ سورية على أصولها، مع ثومية طازجة يوميًا
              </h1>
              <p className="text-base sm:text-lg text-[#B8AD98] leading-relaxed mb-8 max-w-lg">
                نركّز على وصفة واحدة متقنة: صدور دجاج متبلة بتوابل شامية، خبز صاج محمّص، بطاطس مقرمشة، ومخلل لفت مع ثومية كريمية غنية.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    const target = primaryProduct ? `/product/${primaryProduct.id}` : '/product';
                    onNavigate(target);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.98] rounded-lg shadow-[0_8px_24px_rgba(212,175,55,0.2)] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0C0A]"
                >
                  <span>اطلب الآن</span>
                  <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/track')}
                  className="inline-flex items-center px-2 py-3 text-sm font-semibold text-[#F5EFE4] hover:text-[#D4AF37] border-b border-[#D4AF37]/40 hover:border-[#D4AF37] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  تتبع حالة طلبك
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="h-72 sm:h-96 lg:h-full min-h-[360px] rounded-2xl overflow-hidden bg-[#171511] border border-[#D4AF37]/30 shadow-[0_24px_60px_rgba(0,0,0,0.55)] gold-shimmer-frame">
                <FoodImage
                  src={HERO_IMAGE}
                  alt="ساندوتش شاورما فراخ سوري من مطعم تومية مع الثومية والمخلل"
                  className="w-full h-full object-cover animate-ken-burns"
                />
              </div>
            </div>
          </div>

          {/* Clean proof strip below split */}
          <div className="mt-14 pt-8 relative">
            <div className="absolute top-0 inset-x-0 h-px gold-hairline" aria-hidden="true" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="flex items-start gap-3">
                <Flame className="h-5 w-5 text-[#D4AF37] shrink-0 mt-0.5" strokeWidth={1.8} />
                <div>
                  <p className="font-display font-bold text-[#F5EFE4]">مشوية طازجة على السيخ</p>
                  <p className="text-[#B8AD98] mt-0.5">تتبيلة شامية متوازنة وتحميص ذهبي على الصاج عند الطلب.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-[#D4AF37] shrink-0 mt-0.5" strokeWidth={1.8} />
                <div>
                  <p className="font-display font-bold text-[#F5EFE4]">متابعة لحظية لمراحل الطلب</p>
                  <p className="text-[#B8AD98] mt-0.5">شاهد انتقال طلبك من المطبخ حتى التسليم مباشرةً.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Truck className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" strokeWidth={1.8} />
                <div>
                  <p className="font-display font-bold text-[#F5EFE4]">الدفع نقدًا عند الاستلام</p>
                  <p className="text-[#B8AD98] mt-0.5">توصيل سريع وساخن لباب بيتك بدون أي خطوات معقدة.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Menu Section — Driven Strictly by PostgreSQL */}
      <section id="menu" className="bg-[#171511] border-y border-[#342C1E] py-16 sm:py-22">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-medium text-[#D4AF37] mb-1">القائمة</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
                {products.length <= 1 ? 'طبقنا المميز' : 'قائمة تومية'}
              </h2>
            </div>
            <p className="text-sm text-[#B8AD98]">
              الأسعار محدّثة مباشرة من المطعم · الدفع عند الاستلام
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-pulse">
              <div className="lg:col-span-6 aspect-[4/3] rounded-2xl bg-[#201D17]" />
              <div className="lg:col-span-6 space-y-4">
                <div className="h-4 w-28 bg-[#201D17] rounded" />
                <div className="h-9 w-3/4 bg-[#201D17] rounded" />
                <div className="h-16 w-full bg-[#201D17] rounded" />
                <div className="h-10 w-40 bg-[#201D17] rounded" />
              </div>
            </div>
          ) : error ? (
            <div className="py-12 px-6 text-center rounded-2xl bg-[#0D0C0A] border border-[#342C1E]">
              <p className="text-[#F87171] font-semibold mb-3">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="px-5 py-2.5 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-2xl bg-[#0D0C0A] border border-[#342C1E] text-[#B8AD98]">
              لا توجد منتجات متاحة حاليًا. يرجى المحاولة لاحقًا.
            </div>
          ) : (
            <>
              {/* Search & Category Filters */}
              <div className="mb-8 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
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
                      placeholder="ابحث عن منتج أو مكون..."
                      aria-label="البحث عن منتج"
                      className="w-full h-11 ps-10 pe-10 rounded-lg bg-[#0D0C0A] border border-[#342C1E] text-sm text-[#F5EFE4] placeholder:text-[#B8AD98]/70 focus:outline-none focus:border-[#D4AF37] transition-colors"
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

                  <p className="text-xs text-[#B8AD98] tabular-nums">
                    عرض <span className="font-mono font-semibold text-[#F5EFE4]">{filteredProducts.length}</span> من أصل{' '}
                    <span className="font-mono font-semibold text-[#F5EFE4]">{products.length}</span>
                  </p>
                </div>

                {categories.length > 0 && (
                  <div
                    role="tablist"
                    aria-label="تقسيمات المنتجات"
                    className="flex items-center gap-2 overflow-x-auto pb-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveCategory === 'all'}
                      onClick={() => setSelectedCategory('all')}
                      className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        effectiveCategory === 'all'
                          ? 'bg-[#D4AF37] text-[#0D0C0A] border-[#D4AF37]'
                          : 'bg-[#0D0C0A] text-[#F5EFE4] border-[#342C1E] hover:border-[#D4AF37]/60'
                      }`}
                    >
                      الكل ({products.length})
                    </button>
                    {categories.map((cat) => {
                      const count = products.filter((p) => p.category.trim() === cat).length;
                      const active = effectiveCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedCategory(cat)}
                          className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#D4AF37] text-[#0D0C0A] border-[#D4AF37]'
                              : 'bg-[#0D0C0A] text-[#F5EFE4] border-[#342C1E] hover:border-[#D4AF37]/60'
                          }`}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-12 px-6 text-center rounded-2xl bg-[#0D0C0A] border border-[#342C1E]">
                  <p className="text-[#F5EFE4] font-semibold mb-2">
                    لم نجد منتجات مطابقة لبحثك
                  </p>
                  <p className="text-sm text-[#B8AD98] mb-5">
                    جرّب كلمة بحث أخرى أو اختر قسمًا مختلفًا.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                    className="px-5 py-2.5 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
                  >
                    عرض كل المنتجات
                  </button>
                </div>
              ) : filteredProducts.length === 1 && !isFiltered ? (
                (() => {
                  const item = filteredProducts[0];
                  const qty = getQty(item.id);
                  const isJustAdded = addedId === item.id;
                  return (
                    <article className="max-w-3xl flex flex-col sm:flex-row gap-5 p-4 sm:p-5 rounded-2xl bg-[#0D0C0A] border border-[#D4AF37]/25 shadow-[0_14px_36px_rgba(0,0,0,0.4)] items-stretch sm:items-center">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/product/${item.id}`)}
                        className="block w-full sm:w-60 md:w-64 shrink-0 aspect-[4/3] rounded-xl overflow-hidden bg-[#201D17] border border-[#342C1E] gold-shimmer-frame cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                        aria-label={`عرض تفاصيل ${item.name}`}
                      >
                        <FoodImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                        />
                      </button>

                      <div className="flex-1 min-w-0 flex flex-col justify-center">
                        <div className="flex items-center gap-2 text-xs text-[#B8AD98] mb-1.5">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className={item.isAvailable ? 'text-[#34D399] font-semibold' : 'text-[#F87171] font-semibold'}>
                            {item.isAvailable ? 'متاح الآن' : 'غير متاح مؤقتًا'}
                          </span>
                        </div>

                        <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#F5EFE4] mb-2">
                          {item.name}
                        </h3>

                        <p className="text-sm text-[#B8AD98] leading-relaxed mb-3 line-clamp-2">
                          {item.description}
                        </p>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 mb-4 text-xs text-[#F5EFE4]/90">
                          {INGREDIENTS.map((ing) => (
                            <span key={ing} className="inline-flex items-center gap-1.5">
                              <span className="w-1 h-1 rounded-full bg-[#D4AF37] shrink-0" aria-hidden="true" />
                              <span>{ing}</span>
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#342C1E]">
                          <span className="font-mono text-2xl font-semibold text-[#D4AF37] tabular-nums">
                            {formatEgp(item.price)}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              className="inline-flex items-center border border-[#342C1E] rounded-lg bg-[#171511] h-10"
                              aria-label="اختيار الكمية"
                            >
                              <button
                                type="button"
                                onClick={() => setQty(item.id, qty - 1)}
                                aria-label="تقليل الكمية"
                                disabled={!item.isAvailable || qty <= 1}
                                className="w-9 h-full flex items-center justify-center text-[#F5EFE4] hover:bg-[#201D17] disabled:opacity-40 rounded-r-lg transition-colors cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-sm font-semibold text-[#F5EFE4] tabular-nums">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => setQty(item.id, qty + 1)}
                                aria-label="زيادة الكمية"
                                disabled={!item.isAvailable}
                                className="w-9 h-full flex items-center justify-center text-[#F5EFE4] hover:bg-[#201D17] disabled:opacity-40 rounded-l-lg transition-colors cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={!item.isAvailable}
                              onClick={(e) => handleAdd(item, e.currentTarget.getBoundingClientRect())}
                              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.97] disabled:bg-[#342C1E] disabled:text-[#B8AD98] rounded-lg transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isJustAdded ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4" />
                                  <span>تمت الإضافة</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag className="h-4 w-4" />
                                  <span>أضف · {formatEgp(item.price * qty)}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })()
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                  {filteredProducts.map((item) => {
                    const isJustAdded = addedId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="flex flex-col p-2.5 sm:p-3 rounded-xl bg-[#0D0C0A] border border-[#342C1E] hover:border-[#D4AF37]/50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onNavigate(`/product/${item.id}`)}
                          className="block w-full aspect-[16/11] rounded-lg overflow-hidden bg-[#201D17] mb-2.5 cursor-pointer group"
                        >
                          <FoodImage
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
                          />
                        </button>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#B8AD98] mb-1 truncate">
                          <span className="truncate">{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`shrink-0 ${item.isAvailable ? 'text-[#34D399] font-medium' : 'text-[#F87171] font-medium'}`}>
                            {item.isAvailable ? 'متاح' : 'غير متاح'}
                          </span>
                        </div>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#F5EFE4] mb-1 line-clamp-1">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#B8AD98] line-clamp-2 mb-3 flex-1 leading-relaxed">
                          {item.description}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#342C1E]">
                          <span className="font-mono text-sm sm:text-base font-semibold text-[#D4AF37] tabular-nums whitespace-nowrap">
                            {formatEgp(item.price)}
                          </span>
                          <button
                            type="button"
                            disabled={!item.isAvailable}
                            onClick={(e) => handleAdd(item, e.currentTarget.getBoundingClientRect())}
                            className="px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.97] disabled:bg-[#342C1E] disabled:text-[#B8AD98] rounded-md transition-all cursor-pointer whitespace-nowrap"
                          >
                            {isJustAdded ? 'تمت' : 'أضف'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* How Ordering Works */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-8">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-medium text-[#D4AF37] mb-1">خطوات الطلب</p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
            من المطبخ إلى باب بيتك في ثلاث خطوات
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ORDER_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="relative p-6 rounded-2xl bg-[#171511] border border-[#342C1E] hover:border-[#D4AF37]/45 transition-colors duration-200"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-[#D4AF37]" strokeWidth={1.8} />
                  </div>
                  <span className="font-mono text-2xl font-bold text-[#342C1E] tabular-nums">
                    {step.number}
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#F5EFE4] mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-[#B8AD98] leading-relaxed">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Craftsmanship Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 aspect-[4/3] rounded-2xl overflow-hidden bg-[#171511] border border-[#D4AF37]/20 shadow-[0_20px_50px_rgba(0,0,0,0.45)] animate-float-subtle group">
            <FoodImage
              src={TOUMIA_FEATURE_IMAGE}
              alt="صوص الثومية السوري الكريمي المحضر طازجًا بزيت الزيتون"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
            />
          </div>
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-[#D4AF37] mb-2">01. سر النكهة</p>
            <h2 className="font-display text-3xl font-extrabold text-[#F5EFE4] mb-4 [text-wrap:balance]">
              ثومية كريمية ناعمة تُخفق كل صباح
            </h2>
            <p className="text-base text-[#B8AD98] leading-relaxed max-w-lg">
              نحضر الثومية على الطريقة السورية التقليدية من الثوم الطازج والليمون وزيت الزيتون الصافي لتصل بقوام مخملي متوازن يكمل كل قضمة دون مبالغة.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div
            className="lg:col-span-6 lg:order-2 aspect-[4/3] rounded-2xl overflow-hidden bg-[#171511] border border-[#D4AF37]/20 shadow-[0_20px_50px_rgba(0,0,0,0.45)] animate-float-subtle group"
            style={{ animationDelay: '1.5s' }}
          >
            <FoodImage
              src={GRILL_FEATURE_IMAGE}
              alt="سيخ شاورما الفراخ المتبل بالتوابل السورية"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
            />
          </div>
          <div className="lg:col-span-6 lg:order-1">
            <p className="text-sm font-medium text-[#D4AF37] mb-2">02. الشوي المتقن</p>
            <h2 className="font-display text-3xl font-extrabold text-[#F5EFE4] mb-4 [text-wrap:balance]">
              تتبيلة شامية غنية وتقطيع لحظي عند كل طلب
            </h2>
            <p className="text-base text-[#B8AD98] leading-relaxed max-w-lg">
              تُتبل شرائح الدجاج بمزيجنا الخاص من السماق والبابريكا والبهارات الدافئة، ثم تُلف مباشرة داخل خبز سوري طازج وتُحمص على الصاج لتصلك ساخنة ومقرمشة.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-20">
        <div className="text-center mb-10">
          <p className="text-sm font-medium text-[#D4AF37] mb-1">قبل ما تطلب</p>
          <h2 className="font-display text-3xl font-extrabold text-[#F5EFE4]">
            الأسئلة الشائعة
          </h2>
        </div>

        <div className="divide-y divide-[#342C1E] border-y border-[#342C1E]">
          {FAQ_ITEMS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-right text-base font-bold text-[#F5EFE4] hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 text-[#D4AF37] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm text-[#B8AD98] leading-relaxed animate-fade-in">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Closing CTA Banner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl bg-[#171511] border border-[#D4AF37]/35 px-6 py-12 sm:px-12 sm:py-14 flex flex-col md:flex-row items-center justify-between gap-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hero-gold-glow opacity-70"
          />
          <div className="relative text-center md:text-right max-w-xl">
            <p className="text-sm font-medium text-[#D4AF37] mb-2">ساخنة وطازجة على الطلب</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4] mb-2">
              جاهز لتجربة شاورما تومية؟
            </h2>
            <p className="text-sm sm:text-base text-[#B8AD98]">
              اطلب الآن بخطوات بسيطة وتابع وصول طلبك لحظة بلحظة مع الدفع نقدًا عند الاستلام.
            </p>
          </div>
          <div className="relative flex flex-wrap items-center justify-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                const target = primaryProduct ? `/product/${primaryProduct.id}` : '/product';
                onNavigate(target);
              }}
              className="inline-flex items-center gap-2 px-7 py-3.5 text-base font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.98] rounded-lg shadow-[0_8px_24px_rgba(212,175,55,0.22)] transition-all cursor-pointer whitespace-nowrap"
            >
              <span>اطلب الآن</span>
              <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/track')}
              className="px-6 py-3.5 text-sm font-semibold text-[#F5EFE4] border border-[#342C1E] hover:border-[#D4AF37] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              متابعة طلب حالي
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
