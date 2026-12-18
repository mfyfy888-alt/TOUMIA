import { ArrowLeft, Compass } from 'lucide-react';

interface NotFoundPageProps {
  onNavigate: (path: string) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center animate-fade-in">
      <div className="rounded-2xl bg-[#171511] border border-[#342C1E] p-10 space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#201D17] border border-[#D4AF37]/30 flex items-center justify-center">
          <Compass className="h-6 w-6 text-[#D4AF37]" />
        </div>
        <p className="font-mono text-5xl font-bold text-[#D4AF37]">404</p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5EFE4]">
          الصفحة غير موجودة
        </h1>
        <p className="text-sm text-[#B8AD98] leading-relaxed">
          الرابط الذي حاولت فتحه غير متاح أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية أو تصفح قائمة الطعام.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
          >
            <span>الصفحة الرئيسية</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/menu')}
            className="px-6 py-3 text-sm font-semibold text-[#F5EFE4] bg-[#201D17] border border-[#342C1E] hover:border-[#D4AF37] rounded-lg transition-colors cursor-pointer"
          >
            قائمة الطعام
          </button>
        </div>
      </div>
    </div>
  );
}
