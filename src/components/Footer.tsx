import { MapPin, Phone, Clock, ArrowUp } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { RestaurantSettingsDTO } from '../types';

interface FooterProps {
  settings?: RestaurantSettingsDTO | null;
  onNavigate: (path: string) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const brandName = settings?.restaurantName?.trim() || 'تومية TOUMIA';
  const tagline =
    settings?.tagline?.trim() ||
    'مطعم متخصص في الشاورما السورية الأصيلة، نقدم لك ساندوتش شاورما الفراخ المتبل يوميًا مع الثومية الكريمية الطازجة.';
  const phone = settings?.phone?.trim() || '0100 000 0000';
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const address = settings?.address?.trim() || 'القاهرة — خدمة التوصيل السريع للمناطق المجاورة';
  const hours = settings?.openingHours?.trim() || 'يوميًا من 12 ظهرًا حتى 2 صباحًا';

  return (
    <footer className="border-t border-[#342C1E] bg-[#171511] mt-20">
      <div className="h-px gold-hairline" aria-hidden="true" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <div className="inline-flex items-center gap-3 mb-4">
            <BrandMark className="h-14 rounded-xl p-1" />
            <p className="font-display text-2xl font-extrabold text-[#D4AF37]">
              {brandName}
            </p>
          </div>
          <p className="text-sm text-[#B8AD98] leading-relaxed max-w-xs">
            {tagline}
          </p>
        </div>

        <div className="space-y-3 text-sm text-[#B8AD98]">
          <h3 className="font-display text-base font-bold text-[#F5EFE4] mb-3">
            بيانات التواصل
          </h3>
          <a
            href={phoneHref}
            className="inline-flex items-center gap-2.5 hover:text-[#D4AF37] transition-colors"
          >
            <Phone className="h-4 w-4 text-[#D4AF37] shrink-0" />
            <span className="font-mono tabular-nums text-[#F5EFE4] hover:text-[#D4AF37]" dir="ltr">
              {phone}
            </span>
          </a>
          <div className="flex items-center gap-2.5">
            <MapPin className="h-4 w-4 text-[#D4AF37] shrink-0" />
            <span>{address}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-[#D4AF37] shrink-0" />
            <span>{hours}</span>
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <h3 className="font-display text-base font-bold text-[#F5EFE4] mb-3">
            روابط سريعة
          </h3>
          <div className="grid grid-cols-2 gap-2 text-[#B8AD98]">
            <button type="button" onClick={() => onNavigate('/menu')} className="text-right hover:text-[#D4AF37] transition-colors cursor-pointer">
              قائمة الطعام
            </button>
            <button type="button" onClick={() => onNavigate('/offers')} className="text-right hover:text-[#D4AF37] transition-colors cursor-pointer">
              العروض
            </button>
            <button type="button" onClick={() => onNavigate('/about')} className="text-right hover:text-[#D4AF37] transition-colors cursor-pointer">
              من نحن
            </button>
            <button type="button" onClick={() => onNavigate('/contact')} className="text-right hover:text-[#D4AF37] transition-colors cursor-pointer">
              تواصل معنا
            </button>
            <button type="button" onClick={() => onNavigate('/cart')} className="text-right hover:text-[#D4AF37] transition-colors cursor-pointer">
              سلة الطلب
            </button>
            <button type="button" onClick={() => onNavigate('/track')} className="text-right hover:text-[#D4AF37] transition-colors cursor-pointer">
              متابعة الطلب
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#342C1E]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#B8AD98]">
          <p>© 2026 {brandName} — جميع الحقوق محفوظة.</p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-[#B8AD98] hover:text-[#D4AF37] transition-colors cursor-pointer"
          >
            <span>العودة للأعلى</span>
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
