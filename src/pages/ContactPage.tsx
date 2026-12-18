import { Clock, MapPin, Phone, Truck } from 'lucide-react';
import { formatEgp } from '../shared/orders';
import type { DeliveryZoneDTO, RestaurantSettingsDTO } from '../types';

interface ContactPageProps {
  settings: RestaurantSettingsDTO | null;
  zones: DeliveryZoneDTO[];
  onNavigate: (path: string) => void;
}

export function ContactPage({ settings, zones, onNavigate }: ContactPageProps) {
  const phone = settings?.phone || '0100 000 0000';
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const address = settings?.address || 'القاهرة — خدمة التوصيل السريع للمناطق المجاورة';
  const hours = settings?.openingHours || 'يوميًا من 12 ظهرًا حتى 2 صباحًا';
  const defaultFee = settings?.defaultDeliveryFee ?? 0;
  const defaultMinOrder = settings?.minOrderAmount ?? 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fade-in space-y-10">
      <div>
        <p className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] mb-1.5">
          <span className="w-5 h-px bg-[#D4AF37]" aria-hidden="true" />
          <span>تواصل معنا</span>
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
          معلومات التواصل والتوصيل
        </h1>
        <p className="text-sm text-[#B8AD98] mt-2">
          البيانات التالية تُحدّث مباشرة من إعدادات المطعم في قاعدة البيانات.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <a
          href={phoneHref}
          className="rounded-2xl bg-[#171511] border border-[#342C1E] hover:border-[#D4AF37]/60 transition-colors p-6 space-y-2.5 block"
        >
          <div className="w-10 h-10 rounded-lg bg-[#201D17] border border-[#D4AF37]/25 flex items-center justify-center">
            <Phone className="h-5 w-5 text-[#D4AF37]" />
          </div>
          <h2 className="font-display text-base font-bold text-[#F5EFE4]">رقم الهاتف</h2>
          <p className="font-mono text-base font-semibold text-[#D4AF37]" dir="ltr">
            {phone}
          </p>
        </a>

        <div className="rounded-2xl bg-[#171511] border border-[#342C1E] p-6 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#201D17] border border-[#D4AF37]/25 flex items-center justify-center">
            <MapPin className="h-5 w-5 text-[#D4AF37]" />
          </div>
          <h2 className="font-display text-base font-bold text-[#F5EFE4]">العنوان</h2>
          <p className="text-sm text-[#B8AD98] leading-relaxed">{address}</p>
        </div>

        <div className="rounded-2xl bg-[#171511] border border-[#342C1E] p-6 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#201D17] border border-[#D4AF37]/25 flex items-center justify-center">
            <Clock className="h-5 w-5 text-[#D4AF37]" />
          </div>
          <h2 className="font-display text-base font-bold text-[#F5EFE4]">مواعيد العمل</h2>
          <p className="text-sm text-[#B8AD98] leading-relaxed">{hours}</p>
        </div>
      </section>

      <section className="rounded-2xl bg-[#171511] border border-[#342C1E] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-[#D4AF37]" />
            <h2 className="font-display text-xl font-bold text-[#F5EFE4]">
              مناطق ورسوم التوصيل
            </h2>
          </div>
          <div className="text-xs text-[#B8AD98] tabular-nums">
            الافتراضي: رسوم{' '}
            <span className={`${defaultFee > 0 ? 'font-mono ' : ''}text-[#D4AF37] font-semibold`}>
              {defaultFee > 0 ? formatEgp(defaultFee) : 'مجاني'}
            </span>
            {defaultMinOrder > 0 && (
              <>
                {' '}· الحد الأدنى{' '}
                <span className="font-mono text-[#F5EFE4] font-semibold">
                  {formatEgp(defaultMinOrder)}
                </span>
              </>
            )}
          </div>
        </div>

        {zones.length === 0 ? (
          <p className="text-sm text-[#B8AD98] py-4">
            لم تُضف مناطق توصيل مخصصة بعد؛ يُطبّق الإعداد الافتراضي للمطعم عند إتمام الطلب.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#342C1E] text-[#B8AD98]">
                  <th className="text-right py-3 px-2 font-semibold">المنطقة</th>
                  <th className="text-right py-3 px-2 font-semibold">رسوم التوصيل</th>
                  <th className="text-right py-3 px-2 font-semibold">الحد الأدنى للطلب</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((zone) => (
                  <tr key={zone.id} className="border-b border-[#342C1E]/60 last:border-b-0">
                    <td className="py-3 px-2 font-semibold text-[#F5EFE4]">{zone.name}</td>
                    <td className="py-3 px-2 font-mono text-[#D4AF37] tabular-nums">
                      {zone.fee > 0 ? formatEgp(zone.fee) : 'مجاني'}
                    </td>
                    <td className="py-3 px-2 font-mono text-[#B8AD98] tabular-nums">
                      {zone.minOrder > 0 ? formatEgp(zone.minOrder) : 'لا يوجد'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/menu')}
            className="px-5 py-2.5 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
          >
            اطلب الآن
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/track')}
            className="px-5 py-2.5 text-sm font-semibold text-[#F5EFE4] bg-[#201D17] border border-[#342C1E] hover:border-[#D4AF37] rounded-lg transition-colors cursor-pointer"
          >
            متابعة طلب قائم
          </button>
        </div>
      </section>
    </div>
  );
}
