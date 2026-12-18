import { Minus, Plus, Trash2, ArrowLeft, ShoppingBag } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import { formatEgp } from '../shared/orders';
import type { CartItem } from '../types';

interface CartPageProps {
  items: CartItem[];
  onUpdateQty: (cartKey: string, nextQty: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onNavigate: (path: string) => void;
}

export function CartPage({ items, onUpdateQty, onRemoveItem, onNavigate }: CartPageProps) {
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-fade-in">
      <div className="flex items-end justify-between gap-4 pb-6 border-b border-[#342C1E] mb-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
            سلة الطلب
          </h1>
          <p className="text-sm text-[#B8AD98] mt-1">
            راجع الأصناف والأحجام والإضافات قبل الانتقال لإتمام الطلب.
          </p>
        </div>
        {items.length > 0 && (
          <span className="font-mono text-sm text-[#D4AF37] tabular-nums">
            {items.reduce((acc, i) => acc + i.quantity, 0)} قطعة
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-2xl bg-[#171511] border border-[#342C1E]">
          <ShoppingBag className="h-10 w-10 text-[#D4AF37]/50 mx-auto mb-4" strokeWidth={1.5} />
          <h2 className="font-display text-xl font-bold text-[#F5EFE4] mb-2">
            سلة الطلب فارغة حاليًا
          </h2>
          <p className="text-sm text-[#B8AD98] mb-6">
            تصفح قائمة الطعام وأضف أصنافك المفضلة للبدء.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/menu')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
          >
            <span>تصفح القائمة واطلب الآن</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 divide-y divide-[#342C1E] bg-[#171511] border border-[#342C1E] rounded-2xl">
            {items.map((item) => (
              <div
                key={item.cartKey}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6"
              >
                <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#201D17] border border-[#342C1E] shrink-0">
                  <FoodImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h2 className="font-display text-lg font-bold text-[#F5EFE4]">
                    {item.name}
                  </h2>
                  {item.variantName && (
                    <p className="text-xs font-semibold text-[#D4AF37] mt-0.5">
                      الحجم: {item.variantName}
                    </p>
                  )}
                  {item.addons.length > 0 && (
                    <p className="text-xs text-[#B8AD98] mt-0.5">
                      الإضافات: {item.addons.map((a) => a.name).join('، ')}
                    </p>
                  )}
                  <p className="text-sm text-[#B8AD98] font-mono tabular-nums mt-0.5">
                    {formatEgp(item.unitPrice)} للقطعة
                  </p>
                  {!item.isAvailable && (
                    <p className="text-xs font-semibold text-[#F87171] mt-1">
                      هذا المنتج غير متاح حاليًا، يرجى حذفه لإتمام الطلب.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center border border-[#342C1E] rounded-lg bg-[#0D0C0A] h-10">
                    <button
                      type="button"
                      aria-label={`تقليل كمية ${item.name}`}
                      onClick={() => onUpdateQty(item.cartKey, item.quantity - 1)}
                      className="w-9 h-full flex items-center justify-center text-[#F5EFE4] hover:bg-[#201D17] rounded-r-lg transition-colors cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-9 text-center font-mono text-sm font-semibold text-[#F5EFE4] tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`زيادة كمية ${item.name}`}
                      onClick={() => onUpdateQty(item.cartKey, item.quantity + 1)}
                      className="w-9 h-full flex items-center justify-center text-[#F5EFE4] hover:bg-[#201D17] rounded-l-lg transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="font-mono text-base font-semibold text-[#D4AF37] tabular-nums min-w-[78px] text-left">
                    {formatEgp(item.unitPrice * item.quantity)}
                  </span>

                  <button
                    type="button"
                    aria-label={`حذف ${item.name}`}
                    onClick={() => onRemoveItem(item.cartKey)}
                    className="p-2 text-[#B8AD98] hover:text-[#F87171] rounded-lg hover:bg-[#201D17] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-[#171511] border border-[#342C1E] rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-bold text-[#F5EFE4]">
              ملخص الطلب
            </h2>

            <div className="space-y-3 text-sm border-b border-[#342C1E] pb-4">
              <div className="flex items-center justify-between text-[#B8AD98]">
                <span>إجمالي الأصناف</span>
                <span className="font-mono tabular-nums text-[#F5EFE4] font-medium">
                  {formatEgp(total)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#B8AD98]">
                <span>طريقة الدفع</span>
                <span className="text-[#F5EFE4] font-medium">نقدًا عند الاستلام</span>
              </div>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="font-display text-base font-bold text-[#F5EFE4]">
                الإجمالي النهائي
              </span>
              <span className="font-mono text-2xl font-semibold text-[#D4AF37] tabular-nums">
                {formatEgp(total)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/checkout')}
              className="w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-base font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
            >
              <span>الانتقال لإتمام الطلب</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
