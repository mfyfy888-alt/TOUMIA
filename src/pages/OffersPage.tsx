import { ArrowLeft, Tag } from 'lucide-react';

interface OffersPageProps {
  onNavigate: (path: string) => void;
}

export function OffersPage({ onNavigate }: OffersPageProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 animate-fade-in">
      <div className="mb-8">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] mb-1.5">
          <span className="w-5 h-px bg-[#D4AF37]" aria-hidden="true" />
          <span>العروض</span>
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
          عروض مطعم تومية
        </h1>
      </div>

      <section className="rounded-2xl bg-[#171511] border border-[#342C1E] p-8 sm:p-12 text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#201D17] border border-[#D4AF37]/30 flex items-center justify-center">
          <Tag className="h-6 w-6 text-[#D4AF37]" strokeWidth={1.8} />
        </div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F5EFE4] mb-3">
          لا توجد عروض ترويجية نشطة حاليًا
        </h2>
        <p className="text-sm sm:text-base text-[#B8AD98] leading-relaxed max-w-lg mx-auto mb-8">
          نحرص على عرض العروض الحقيقية المعتمدة فقط من إدارة المطعم دون أي خصومات وهمية. تصفّح القائمة الحالية لطلب وجبتك طازجة مباشرةً.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/menu')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
          >
            <span>تصفح القائمة</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/contact')}
            className="px-6 py-3 text-sm font-semibold text-[#F5EFE4] bg-[#201D17] border border-[#342C1E] hover:border-[#D4AF37] rounded-lg transition-colors cursor-pointer"
          >
            تواصل معنا
          </button>
        </div>
      </section>
    </div>
  );
}
