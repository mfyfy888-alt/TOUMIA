import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, LogOut, Package, User } from 'lucide-react';
import { authFetch, logOut } from '../lib/firebase';
import { ORDER_STATUS_LABELS, formatEgp } from '../shared/orders';
import type { CustomerProfileDTO, DeliveryZoneDTO, PublicOrder } from '../types';

interface ProfilePageProps {
  profile: CustomerProfileDTO | null;
  authReady: boolean;
  isSignedIn: boolean;
  zones: DeliveryZoneDTO[];
  onProfileUpdated: (next: CustomerProfileDTO) => void;
  onNavigate: (path: string) => void;
}

export function ProfilePage({
  profile,
  authReady,
  isSignedIn,
  zones,
  onProfileUpdated,
  onNavigate,
}: ProfilePageProps) {
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [defaultArea, setDefaultArea] = useState(profile?.defaultArea ?? '');
  const [defaultAddress, setDefaultAddress] = useState(profile?.defaultAddress ?? '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [orders, setOrders] = useState<PublicOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setDefaultArea(profile.defaultArea);
      setDefaultAddress(profile.defaultAddress);
    }
  }, [profile]);

  useEffect(() => {
    if (!isSignedIn) {
      setOrders([]);
      return;
    }
    let active = true;
    setOrdersLoading(true);
    authFetch('/api/customer/orders')
      .then(async (res) => {
        const data = (await res.json()) as { orders?: PublicOrder[] };
        if (active && res.ok && Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      })
      .catch(() => {
        // Keep empty state cleanly
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isSignedIn]);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#B8AD98]">
        جاري التحقق من الحساب...
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16 text-center animate-fade-in">
        <div className="rounded-2xl bg-[#171511] border border-[#342C1E] p-8 space-y-4">
          <User className="h-10 w-10 text-[#D4AF37]/70 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#F5EFE4]">
            يرجى تسجيل الدخول أولًا
          </h1>
          <p className="text-sm text-[#B8AD98]">
            سجّل دخولك لحفظ عنوان التوصيل ومراجعة سجل طلباتك السابقة.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="px-6 py-2.5 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
          >
            الانتقال لتسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaveMessage(null);
    if (fullName.trim().length < 2) {
      setError('يرجى إدخال الاسم بالكامل (حرفان على الأقل).');
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch('/api/customer/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          defaultArea: defaultArea.trim(),
          defaultAddress: defaultAddress.trim(),
        }),
      });
      const data = (await res.json()) as { customer?: CustomerProfileDTO; error?: string };
      if (!res.ok || !data.customer) {
        setError(data.error ?? 'تعذر حفظ البيانات.');
        return;
      }
      onProfileUpdated(data.customer);
      setSaveMessage('تم حفظ بياناتك بنجاح في قاعدة البيانات.');
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-fade-in space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#D4AF37] mb-1">الملف الشخصي</p>
          <h1 className="font-display text-3xl font-extrabold text-[#F5EFE4]">
            مرحبًا{profile?.fullName ? `، ${profile.fullName}` : ''}
          </h1>
          <p className="text-xs font-mono text-[#B8AD98] mt-1" dir="ltr">
            {profile?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void logOut().then(() => onNavigate('/'));
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/30 hover:bg-[#F87171]/18 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>تسجيل الخروج</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-2xl bg-[#171511] border border-[#342C1E] p-6 space-y-4"
          noValidate
        >
          <h2 className="font-display text-lg font-bold text-[#F5EFE4] pb-3 border-b border-[#342C1E]">
            بيانات التوصيل المحفوظة
          </h2>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-[#F87171]/12 border border-[#F87171]/35 text-xs text-[#F87171]">
              {error}
            </div>
          )}
          {saveMessage && (
            <div className="p-3 rounded-lg bg-[#34D399]/12 border border-[#34D399]/35 text-xs text-[#34D399] inline-flex items-center gap-2 w-full">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          <div>
            <label htmlFor="profName" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              الاسم بالكامل
            </label>
            <input
              id="profName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <div>
            <label htmlFor="profPhone" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              رقم الهاتف
            </label>
            <input
              id="profPhone"
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01012345678"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm font-mono text-right text-[#F5EFE4] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <div>
            <label htmlFor="profArea" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              المنطقة الافتراضية
            </label>
            <input
              id="profArea"
              type="text"
              list="profile-zones-list"
              value={defaultArea}
              onChange={(e) => setDefaultArea(e.target.value)}
              placeholder="مثال: مدينة نصر"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
            {zones.length > 0 && (
              <datalist id="profile-zones-list">
                {zones.map((z) => (
                  <option key={z.id} value={z.name} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <label htmlFor="profAddress" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              العنوان التفصيلي
            </label>
            <textarea
              id="profAddress"
              rows={2}
              value={defaultAddress}
              onChange={(e) => setDefaultAddress(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0D0C0A] text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ البيانات'}
          </button>
        </form>

        <section className="lg:col-span-7 rounded-2xl bg-[#171511] border border-[#342C1E] p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#342C1E]">
            <Package className="h-5 w-5 text-[#D4AF37]" />
            <h2 className="font-display text-lg font-bold text-[#F5EFE4]">
              سجل طلباتي
            </h2>
          </div>

          {ordersLoading ? (
            <p className="text-sm text-[#B8AD98] py-6 text-center">جاري تحميل الطلبات...</p>
          ) : orders.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#B8AD98]">لا توجد طلبات مرتبطة بهذا الحساب بعد.</p>
              <button
                type="button"
                onClick={() => onNavigate('/menu')}
                className="px-5 py-2.5 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
              >
                اطلب الآن
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const statusLabel = ORDER_STATUS_LABELS[order.status] ?? order.status;
                return (
                  <article
                    key={order.orderNumber}
                    className="rounded-xl bg-[#0D0C0A] border border-[#342C1E] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-bold text-[#D4AF37]" dir="ltr">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-[#B8AD98]">{statusLabel}</p>
                      </div>
                      <span className="font-mono text-base font-semibold text-[#F5EFE4] tabular-nums">
                        {formatEgp(order.totalPrice)}
                      </span>
                    </div>
                    <p className="text-xs text-[#B8AD98]">
                      {order.items.map((it) => `${it.quantity} × ${it.productName}`).join(' · ')}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `/track?order=${encodeURIComponent(order.orderNumber)}${phone ? `&phone=${encodeURIComponent(phone)}` : ''}`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] hover:text-[#E5C158] cursor-pointer"
                    >
                      <span>متابعة حالة الطلب</span>
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
