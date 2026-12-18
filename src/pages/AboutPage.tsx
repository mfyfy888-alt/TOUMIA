import { ArrowLeft, ChefHat, Flame, ShieldCheck } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import type { RestaurantSettingsDTO } from '../types';

interface AboutPageProps {
  settings: RestaurantSettingsDTO | null;
  onNavigate: (path: string) => void;
}

const TOUMIA_IMAGE = '/src/assets/images/feature_toumia_sauce_1797631748656.jpg';
const GRILL_IMAGE = '/src/assets/images/feature_saj_grill_1797631747306.jpg';

const PILLARS = [
  {
    icon: Flame,
    title: 'تتبيلة شامية متقنة',
    description: 'نستخدم تتبيلة متوازنة من التوابل السورية الأصيلة وتُشوى الفراخ يوميًا على نار هادئة لتبقى طرية وغنية بالنكهة.',
  },
  {
    icon: ChefHat,
    title: 'ثومية طازجة يوميًا',
    description: 'سر اسم تومية في قوامها الكريمي الخفيف وطعمها المتوازن، تُحضّر طازجة يوميًا لترافق كل ساندوتش.',
  },
  {
    icon: ShieldCheck,
    title: 'نظافة وجودة واضحة',
    description: 'تحضير فوري بعد تأكيد طلبك، تغليف يحافظ على الحرارة، وتتبع لحظي لمراحل التجهيز والتوصيل.',
  },
];

export function AboutPage({ settings, onNavigate }: AboutPageProps) {
  const brandName = settings?.restaurantName || 'تومية TOUMIA';
  const tagline =
    settings?.tagline ||
    'مطعم متخصص في الشاورما السورية الأصيلة، نركّز على إتقان التفاصيل من التتبيلة حتى الثومية الكريمية.';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fade-in space-y-16">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37]">
            <span className="w-5 h-px bg-[#D4AF37]" aria-hidden="true" />
            <span>من نحن</span>
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F5EFE4] leading-[1.35]">
            قصة {brandName}
          </h1>
          <p className="text-base text-[#B8AD98] leading-relaxed">{tagline}</p>
          <p className="text-sm sm:text-base text-[#B8AD98] leading-relaxed">
            بدأت فكرتنا من سؤال بسيط: لماذا نتشتت بقائمة طويلة بينما يمكن تقديم ساندوتش شاورما سوري متقن في كل مرة؟ لهذا نهتم بدرجة تحميص خبز الصاج، ونضارة البطاطس والمخلل، وتحضير الثومية يومًا بيوم.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/menu')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors cursor-pointer"
            >
              <span>اكتشف القائمة</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-6 py-3 text-sm font-semibold text-[#F5EFE4] bg-[#171511] border border-[#342C1E] hover:border-[#D4AF37] rounded-lg transition-colors cursor-pointer"
            >
              تواصل معنا
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-[#171511] border border-[#342C1E]">
            <FoodImage
              src={GRILL_IMAGE}
              alt="تحضير الشاورما السورية على الصاج"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-[#171511] border border-[#D4AF37]/25 mt-8">
            <FoodImage
              src={TOUMIA_IMAGE}
              alt="ثومية سورية كريمية طازجة"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PILLARS.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              className="rounded-2xl bg-[#171511] border border-[#342C1E] p-6 space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-[#201D17] border border-[#D4AF37]/25 flex items-center justify-center">
                <Icon className="h-5 w-5 text-[#D4AF37]" strokeWidth={1.8} />
              </div>
              <h2 className="font-display text-lg font-bold text-[#F5EFE4]">{item.title}</h2>
              <p className="text-sm text-[#B8AD98] leading-relaxed">{item.description}</p>
            </article>
          );
        })}
      </section>
    </div>
  );
}
