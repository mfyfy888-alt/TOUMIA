import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, ShoppingBag } from 'lucide-react';
import { getAuthToken } from '../lib/firebase';
import { formatEgp, normalizePhone } from '../shared/orders';
import type {
  CartItem,
  CustomerProfileDTO,
  DeliveryZoneDTO,
  PublicOrder,
  RestaurantSettingsDTO,
} from '../types';

interface CheckoutPageProps {
  items: CartItem[];
  zones: DeliveryZoneDTO[];
  settings: RestaurantSettingsDTO | null;
  customerProfile: CustomerProfileDTO | null;
  onOrderCreated: (order: PublicOrder, phone: string) => void;
  onNavigate: (path: string) => void;
}

export function CheckoutPage({
  items,
  zones,
  settings,
  customerProfile,
  onOrderCreated,
  onNavigate,
}: CheckoutPageProps) {
  const [customerName, setCustomerName] = useState(customerProfile?.fullName ?? '');
  const [phone, setPhone] = useState(customerProfile?.phone ?? '');
  const [area, setArea] = useState(customerProfile?.defaultArea ?? '');
  const [address, setAddress] = useState(customerProfile?.defaultAddress ?? '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    order: PublicOrder;
    phone: string;
  } | null>(null);

  useEffect(() => {
    if (!customerProfile) return;
    setCustomerName((prev) => prev || customerProfile.fullName);
    setPhone((prev) => prev || customerProfile.phone);
    setArea((prev) => prev || customerProfile.defaultArea);
    setAddress((prev) => prev || customerProfile.defaultAddress);
  }, [customerProfile]);

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const matchedZone = zones.find((z) => z.isActive && z.name.trim() === area.trim());
  const deliveryFee = matchedZone ? matchedZone.fee : (settings?.defaultDeliveryFee ?? 0);
  const minOrder = matchedZone ? matchedZone.minOrder : (settings?.minOrderAmount ?? 0);
  const estimatedTotal = Number((subtotal + deliveryFee).toFixed(2));
  const belowMinOrder = minOrder > 0 && subtotal < minOrder;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (customerName.trim().length < 2) {
      setError('يرجى إدخال الاسم بالكامل.');
      return;
    }
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setError('يرجى إدخال رقم هاتف صحيح (10 إلى 15 رقمًا).');
      return;
    }
    if (area.trim().length < 2) {
      setError('يرجى إدخال اسم المنطقة.');
      return;
    }
    if (address.trim().length < 5) {
      setError('يرجى إدخال العنوان بالتفصيل لتسهيل التوصيل.');
      return;
    }
    if (items.length === 0) {
      setError('سلة الطلب فارغة.');
      return;
    }
    if (belowMinOrder) {
      setError(`الحد الأدنى للطلب لهذه المنطقة هو ${formatEgp(minOrder)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = await getAuthToken().catch(() => null);
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phone.trim(),
          area: area.trim(),
          address: address.trim(),
          notes: notes.trim(),
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            variantId: i.variantId ?? null,
            addonIds: i.addons.map((a) => a.id),
          })),
        }),
      });

      const data = (await response.json()) as { order?: PublicOrder; error?: string };
      if (!response.ok || !data.order) {
        setError(data.error ?? 'تعذر تأكيد الطلب. يرجى المحاولة مرة أخرى.');
        return;
      }

      setConfirmedOrder({ order: data.order, phone: cleanPhone });
      onOrderCreated(data.order, cleanPhone);
    } catch {
      setError('حدث خطأ في الاتصال بالخادم. يرجى التأكد من الإنترنت والمحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const { order, phone: usedPhone } = confirmedOrder;
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14 animate-fade-in">
        <div className="bg-[#171511] border border-[#342C1E] rounded-2xl p-8 sm:p-10 text-center">
          <CheckCircle2 className="h-12 w-12 text-[#34D399] mx-auto mb-4" strokeWidth={1.8} />
          <h1 className="font-display text-3xl font-extrabold text-[#F5EFE4] mb-2">
            تم استلام طلبك بنجاح
          </h1>
          <p className="text-sm text-[#B8AD98] mb-6">
            تم حفظ طلبك في قاعدة بيانات مطعم تومية. احتفظ برقم الطلب لمتابعة حالته لحظيًا.
          </p>

          <div className="bg-[#0D0C0A] border border-[#342C1E] rounded-xl p-5 mb-7 space-y-2">
            <p className="text-xs text-[#B8AD98]">رقم الطلب الفريد</p>
            <p
              className="font-mono text-2xl sm:text-3xl font-semibold text-[#D4AF37] tracking-wider"
              dir="ltr"
            >
              {order.orderNumber}
            </p>
            {typeof order.deliveryFee === 'number' && order.deliveryFee > 0 && (
              <p className="text-xs text-[#B8AD98] tabular-nums">
                شامل رسوم توصيل: <span className="text-[#F5EFE4]">{formatEgp(order.deliveryFee)}</span>
              </p>
            )}
            <p className="text-sm text-[#B8AD98] pt-2 tabular-nums">
              الإجمالي عند الاستلام: <strong className="text-[#F5EFE4]">{formatEgp(order.totalPrice)}</strong>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                onNavigate(`/track?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(usedPhone)}`)
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
            >
              <span>متابعة حالة الطلب الآن</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold text-[#F5EFE4] bg-[#201D17] border border-[#342C1E] hover:border-[#D4AF37] rounded-lg transition-colors cursor-pointer"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center">
        <ShoppingBag className="h-10 w-10 text-[#D4AF37]/50 mx-auto mb-4" />
        <h1 className="font-display text-2xl font-bold text-[#F5EFE4] mb-2">
          لا توجد أصناف لإتمام الطلب
        </h1>
        <p className="text-sm text-[#B8AD98] mb-6">
          أضف أصنافك المفضلة من قائمة تومية إلى السلة أولًا.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/menu')}
          className="px-6 py-3 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
        >
          تصفح القائمة
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-fade-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
          إتمام الطلب
        </h1>
        <p className="text-sm text-[#B8AD98] mt-1">
          أدخل بيانات التوصيل بدقة · الدفع نقدًا عند الاستلام
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#171511] border border-[#342C1E] rounded-2xl p-6 sm:p-8 space-y-5"
          noValidate
        >
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-[#F87171]/12 border border-[#F87171]/35 text-sm font-medium text-[#F87171]"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="customerName" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              الاسم بالكامل
            </label>
            <input
              id="customerName"
              type="text"
              required
              autoComplete="name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="مثال: أحمد محمد"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="phone" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
                رقم الهاتف
              </label>
              <input
                id="phone"
                type="tel"
                required
                dir="ltr"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01012345678"
                className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm font-mono text-right text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label htmlFor="area" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
                المنطقة
              </label>
              <input
                id="area"
                type="text"
                required
                list="checkout-zones-list"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="مثال: مدينة نصر"
                className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
              />
              {zones.length > 0 && (
                <datalist id="checkout-zones-list">
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.fee > 0 ? `${z.name} (+${formatEgp(z.fee)})` : `${z.name} (توصيل مجاني)`}
                    </option>
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="address" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              العنوان بالتفصيل
            </label>
            <textarea
              id="address"
              required
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="اسم الشارع، رقم العمارة، الدور، رقم الشقة، علامة مميزة"
              className="w-full p-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              ملاحظات إضافية (اختياري)
            </label>
            <textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: زيادة ثومية، بدون مخلل"
              className="w-full p-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
            />
          </div>

          <div className="pt-2 border-t border-[#342C1E]">
            <p className="text-sm font-semibold text-[#F5EFE4] mb-1">طريقة الدفع</p>
            <p className="text-sm text-[#B8AD98]">
              نقدًا عند الاستلام (يتم الدفع للمندوب عند وصول الطلب).
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || belowMinOrder}
            className="w-full h-12 inline-flex items-center justify-center gap-2 px-6 text-base font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'جاري تسجيل الطلب...' : `تأكيد الطلب · ${formatEgp(estimatedTotal)}`}
          </button>
          {belowMinOrder && (
            <p className="text-xs text-[#F87171] text-center">
              الحد الأدنى للطلب لهذه المنطقة هو {formatEgp(minOrder)}.
            </p>
          )}
        </form>

        <aside className="lg:col-span-5 bg-[#171511] border border-[#342C1E] rounded-2xl p-6 space-y-4 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-[#F5EFE4] pb-3 border-b border-[#342C1E]">
            تفاصيل الطلب
          </h2>
          <div className="space-y-3 text-sm">
            {items.map((item) => (
              <div key={item.cartKey} className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#F5EFE4]">{item.name}</p>
                  {item.variantName && (
                    <p className="text-[11px] text-[#D4AF37]">الحجم: {item.variantName}</p>
                  )}
                  {item.addons.length > 0 && (
                    <p className="text-[11px] text-[#B8AD98]">
                      الإضافات: {item.addons.map((a) => a.name).join('، ')}
                    </p>
                  )}
                  <p className="text-xs text-[#B8AD98] tabular-nums">
                    {item.quantity} × {formatEgp(item.unitPrice)}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#D4AF37] tabular-nums shrink-0">
                  {formatEgp(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#342C1E] space-y-2 text-sm">
            <div className="flex items-center justify-between text-[#B8AD98]">
              <span>المجموع الفرعي</span>
              <span className="font-mono tabular-nums text-[#F5EFE4]">{formatEgp(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-[#B8AD98]">
              <span>رسوم التوصيل{matchedZone ? ` (${matchedZone.name})` : ''}</span>
              <span className={`${deliveryFee > 0 ? 'font-mono ' : ''}tabular-nums text-[#F5EFE4]`}>
                {deliveryFee > 0 ? formatEgp(deliveryFee) : 'مجاني'}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#342C1E] flex items-baseline justify-between">
            <span className="font-display font-bold text-[#F5EFE4]">الإجمالي عند الاستلام</span>
            <span className="font-mono text-2xl font-semibold text-[#D4AF37] tabular-nums">
              {formatEgp(estimatedTotal)}
            </span>
          </div>
          <p className="text-xs text-[#B8AD98]">
            يتم احتساب الأسعار ورسوم التوصيل والحد الأدنى نهائيًا على الخادم مباشرة من قاعدة البيانات.
          </p>
        </aside>
      </div>
    </div>
  );
}
