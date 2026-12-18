export const BRAND_LOGO_SRC = '/assets/aistudio/_______________________bf6fd849.png';

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'h-10' }: BrandMarkProps) {
  return (
    <span
      className={`inline-flex items-center justify-center bg-white rounded-lg p-0.5 ring-1 ring-[#D4AF37]/45 shadow-sm overflow-hidden aspect-[3/2] shrink-0 ${className}`}
    >
      <img
        src={BRAND_LOGO_SRC}
        alt="شعار تومية TOUMIA"
        className="w-full h-full object-contain"
      />
    </span>
  );
}

