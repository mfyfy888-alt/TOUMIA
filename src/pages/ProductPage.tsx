import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Maximize2,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import {
  computeConfiguredUnitPrice,
  getEffectiveProductPrice,
  hasActiveDiscount,
} from '../shared/catalog';
import { formatEgp } from '../shared/orders';
import type { Product, SelectedAddonItem } from '../types';

export interface CartSelectionPayload {
  variantId?: number | null;
  variantName?: string | null;
  variantPrice?: number | null;
  addons?: SelectedAddonItem[];
}

interface ProductPageProps {
  products: Product[];
  selectedProductId?: number;
  loading: boolean;
  error: string | null;
  onAddToCart: (
    product: Product,
    quantity: number,
    sourceRect?: DOMRect,
    selection?: CartSelectionPayload,
  ) => void;
  onNavigate: (path: string) => void;
}

export function ProductPage({
  products,
  selectedProductId,
  loading,
  error,
  onAddToCart,
  onNavigate,
}: ProductPageProps) {
  const product =
    (selectedProductId ? products.find((p) => p.id === selectedProductId) : products[0]) ??
    products[0];

  const availableVariants = useMemo(
    () => (product?.variants ?? []).filter((v) => v.isAvailable),
    [product],
  );
  const availableAddons = useMemo(
    () => (product?.addons ?? []).filter((a) => a.isAvailable),
    [product],
  );

  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!product) return;
    setQuantity(1);
    setActiveImage(product.imageUrl);
    setValidationError(null);
    const firstVar = product.variants.find((v) => v.isAvailable);
    setSelectedVariantId(firstVar ? firstVar.id : null);
    const requiredIds = product.addons
      .filter((a) => a.isAvailable && a.isRequired)
      .map((a) => a.addonId);
    setSelectedAddonIds(requiredIds);
  }, [product?.id]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    return [product.imageUrl, ...(product.extraImages ?? [])].filter(Boolean);
  }, [product]);

  const selectedVariant = availableVariants.find((v) => v.id === selectedVariantId) ?? null;
  const chosenAddons: SelectedAddonItem[] = availableAddons
    .filter((a) => selectedAddonIds.includes(a.addonId))
    .map((a) => ({ id: a.addonId, name: a.name, price: a.price }));

  const unitPrice = product
    ? computeConfiguredUnitPrice({
        basePrice: product.price,
        discountPrice: product.discountPrice,
        variantPrice: selectedVariant ? selectedVariant.price : null,
        addons: chosenAddons,
      })
    : 0;

  const lineTotal = Number((unitPrice * quantity).toFixed(2));
  const discounted = product ? hasActiveDiscount(product) : false;

  const toggleAddon = (addonId: number) => {
    setValidationError(null);
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId],
    );
  };

  const validateChoices = (): boolean => {
    if (!product || !product.isAvailable) return false;
    if (availableVariants.length > 0 && !selectedVariant) {
      setValidationError('يرجى اختيار الحجم المطلوب أولًا.');
      return false;
    }
    const missingRequired = availableAddons.find(
      (a) => a.isRequired && !selectedAddonIds.includes(a.addonId),
    );
    if (missingRequired) {
      setValidationError(`يرجى اختيار الإضافة الإلزامية: ${missingRequired.name}`);
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleAdd = (sourceRect?: DOMRect) => {
    if (!product || !validateChoices()) return;
    onAddToCart(product, quantity, sourceRect, {
      variantId: selectedVariant?.id ?? null,
      variantName: selectedVariant?.name ?? null,
      variantPrice: selectedVariant?.price ?? null,
      addons: chosenAddons,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleCheckoutNow = () => {
    if (!product || !validateChoices()) return;
    onAddToCart(product, quantity, undefined, {
      variantId: selectedVariant?.id ?? null,
      variantName: selectedVariant?.name ?? null,
      variantPrice: selectedVariant?.price ?? null,
      addons: chosenAddons,
    });
    onNavigate('/checkout');
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 aspect-[4/3] bg-[#171511] rounded-2xl" />
          <div className="lg:col-span-7 space-y-4 py-4">
            <div className="h-4 w-24 bg-[#171511] rounded" />
            <div className="h-10 w-3/4 bg-[#171511] rounded" />
            <div className="h-20 w-full bg-[#171511] rounded" />
            <div className="h-12 w-48 bg-[#171511] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F5EFE4] mb-3">
          {error ?? 'المنتج غير متوفر حاليًا'}
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('/menu')}
          className="mt-4 inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة لقائمة الطعام</span>
        </button>
      </div>
    );
  }

  const displayedImg = activeImage || product.imageUrl;

  return (
    <>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-24 md:py-12 animate-fade-in">
        <button
          type="button"
          onClick={() => onNavigate('/menu')}
          className="inline-flex items-center gap-2 text-sm text-[#B8AD98] hover:text-[#D4AF37] mb-6 transition-colors cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى القائمة</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Gallery */}
          <div className="lg:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={`تكبير صورة ${product.name}`}
              className="relative block w-full aspect-[4/3] max-h-[380px] rounded-2xl overflow-hidden bg-[#171511] border border-[#D4AF37]/30 shadow-[0_18px_44px_rgba(0,0,0,0.45)] group cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <FoodImage
                src={displayedImg}
                alt={product.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
              />
              <span className="absolute bottom-2.5 start-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D0C0A]/80 backdrop-blur-sm border border-[#D4AF37]/40 text-xs font-medium text-[#F5EFE4]">
                <Maximize2 className="h-3 w-3 text-[#D4AF37]" />
                <span>تكبير الصورة</span>
              </span>
            </button>

            {galleryImages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {galleryImages.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`w-16 h-16 shrink-0 rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                      displayedImg === img ? 'border-[#D4AF37]' : 'border-[#342C1E] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <FoodImage src={img} alt={`${product.name} ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Configuration & Details */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#B8AD98] mb-2.5">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    product.isAvailable ? 'text-[#34D399] font-semibold' : 'text-[#F87171] font-semibold'
                  }
                >
                  {product.isAvailable ? 'متاح للطلب' : 'غير متاح مؤقتًا'}
                </span>
                {product.isBestSeller && (
                  <span className="px-2 py-0.5 rounded bg-[#D4AF37] text-[#0D0C0A] font-bold">
                    الأكثر مبيعًا
                  </span>
                )}
                {product.isNew && (
                  <span className="px-2 py-0.5 rounded bg-[#34D399] text-[#0D0C0A] font-bold">
                    جديد
                  </span>
                )}
                {product.preparationTime && (
                  <span className="inline-flex items-center gap-1 text-[#B8AD98]">
                    <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>{product.preparationTime}</span>
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4] mb-3">
                {product.name}
              </h1>

              <p className="text-sm sm:text-base text-[#B8AD98] leading-relaxed">
                {product.description}
              </p>
            </div>

            <div className="py-4 border-y border-[#342C1E] flex items-baseline justify-between">
              <span className="text-sm text-[#B8AD98]">
                {selectedVariant ? `السعر (${selectedVariant.name})` : 'السعر الأساسي'}
              </span>
              <div className="flex items-baseline gap-2.5">
                {!selectedVariant && discounted && (
                  <span className="text-base text-[#B8AD98] line-through tabular-nums whitespace-nowrap">
                    {formatEgp(product.price)}
                  </span>
                )}
                <span className="text-3xl font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
                  {formatEgp(selectedVariant ? selectedVariant.price : getEffectiveProductPrice(product))}
                </span>
              </div>
            </div>

            {/* Variants / Sizes */}
            {availableVariants.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#F5EFE4]">اختر الحجم</h2>
                  <span className="text-[11px] font-semibold text-[#D4AF37]">مطلوب</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {availableVariants.map((variant) => {
                    const active = selectedVariantId === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setValidationError(null);
                        }}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          active
                            ? 'bg-[#201D17] border-[#D4AF37] shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
                            : 'bg-[#171511] border-[#342C1E] hover:border-[#D4AF37]/60'
                        }`}
                      >
                        <p className="text-sm font-bold text-[#F5EFE4]">{variant.name}</p>
                        <p className="text-xs font-semibold text-[#D4AF37] mt-0.5 tabular-nums whitespace-nowrap">
                          {formatEgp(variant.price)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Addons */}
            {availableAddons.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-sm font-bold text-[#F5EFE4]">الإضافات</h2>
                <div className="space-y-2">
                  {availableAddons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.addonId);
                    return (
                      <label
                        key={addon.addonId}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#201D17] border-[#D4AF37]'
                            : 'bg-[#171511] border-[#342C1E] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddon(addon.addonId)}
                            className="w-4 h-4 accent-[#D4AF37]"
                          />
                          <span className="text-sm font-medium text-[#F5EFE4]">{addon.name}</span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              addon.isRequired
                                ? 'bg-[#D4AF37]/20 text-[#D4AF37]'
                                : 'bg-[#201D17] text-[#B8AD98]'
                            }`}
                          >
                            {addon.isRequired ? 'إلزامي' : 'اختياري'}
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-[#D4AF37] tabular-nums whitespace-nowrap">
                          {addon.price > 0 ? `+${formatEgp(addon.price)}` : 'مجاني'}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {validationError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[#F87171]/12 border border-[#F87171]/35 text-xs font-semibold text-[#F87171]"
              >
                {validationError}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-[#F5EFE4] mb-2">
                الكمية
              </label>
              <div className="inline-flex items-center border border-[#342C1E] rounded-lg bg-[#171511] h-11">
                <button
                  type="button"
                  aria-label="تقليل الكمية"
                  disabled={!product.isAvailable || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-full flex items-center justify-center text-[#F5EFE4] hover:bg-[#201D17] disabled:opacity-40 rounded-r-lg transition-colors cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-12 text-center font-mono text-base font-semibold text-[#F5EFE4] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="زيادة الكمية"
                  disabled={!product.isAvailable || quantity >= 50}
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  className="w-11 h-full flex items-center justify-center text-[#F5EFE4] hover:bg-[#201D17] disabled:opacity-40 rounded-l-lg transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                disabled={!product.isAvailable}
                onClick={(e) => handleAdd(e.currentTarget.getBoundingClientRect())}
                className="w-full h-12 inline-flex items-center justify-center gap-2 px-6 text-base font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.98] disabled:bg-[#342C1E] disabled:text-[#B8AD98] rounded-lg transition-all duration-150 cursor-pointer"
              >
                {justAdded ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    <span>تمت الإضافة إلى السلة</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    <span>إضافة إلى السلة · {formatEgp(lineTotal)}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!product.isAvailable}
                onClick={handleCheckoutNow}
                className="w-full h-12 inline-flex items-center justify-center px-6 text-base font-semibold text-[#F5EFE4] bg-[#171511] border border-[#342C1E] hover:border-[#D4AF37] disabled:opacity-40 rounded-lg transition-colors duration-150 cursor-pointer"
              >
                إتمام الطلب الآن
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Quick-Order Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D0C0A]/95 backdrop-blur-md border-t border-[#342C1E] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-[#B8AD98]">الإجمالي ({quantity})</p>
          <p className="text-lg font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
            {formatEgp(lineTotal)}
          </p>
        </div>
        <button
          type="button"
          disabled={!product.isAvailable}
          onClick={(e) => handleAdd(e.currentTarget.getBoundingClientRect())}
          className="inline-flex items-center justify-center gap-2 h-11 px-6 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] disabled:bg-[#342C1E] disabled:text-[#B8AD98] rounded-lg cursor-pointer whitespace-nowrap"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>{justAdded ? 'تمت الإضافة' : 'أضف للسلة'}</span>
        </button>
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`صورة ${product.name}`}
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="إغلاق الصورة"
            className="absolute top-4 end-4 w-11 h-11 rounded-full bg-[#171511] border border-[#D4AF37]/40 text-[#F5EFE4] hover:text-[#D4AF37] flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-[#171511]"
          >
            <FoodImage src={displayedImg} alt={product.name} className="w-full max-h-[80vh] object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
