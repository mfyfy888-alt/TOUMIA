import { useEffect, useState } from 'react';
import { ShoppingBag, User } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  currentPage: string;
  cartCount: number;
  cartBumpKey?: number;
  restaurantName?: string;
  isSignedIn?: boolean;
  onNavigate: (path: string) => void;
}

export function Header({
  currentPage,
  cartCount,
  cartBumpKey = 0,
  restaurantName,
  isSignedIn = false,
  onNavigate,
}: HeaderProps) {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [currentPage]);

  const brand = restaurantName?.trim() || 'تومية TOUMIA';

  const navLinks = [
    { label: 'الرئيسية', path: '/', active: currentPage === 'home' },
    { label: 'القائمة', path: '/menu', active: currentPage === 'menu' || currentPage === 'product' },
    { label: 'العروض', path: '/offers', active: currentPage === 'offers' },
    { label: 'من نحن', path: '/about', active: currentPage === 'about' },
    { label: 'تواصل معنا', path: '/contact', active: currentPage === 'contact' },
    { label: 'تتبع طلبك', path: '/track', active: currentPage === 'track' },
  ];

  const accountPath = isSignedIn ? '/profile' : '/login';
  const accountActive = currentPage === 'profile' || currentPage === 'login' || currentPage === 'signup';

  return (
    <header className="sticky top-0 z-40 bg-[#0D0C0A]/92 backdrop-blur-md border-b border-[#342C1E]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-5">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-sm group"
        >
          <BrandMark className="h-10 sm:h-11 transition-transform duration-300 group-hover:scale-105" />
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#D4AF37]">
            {brand}
          </span>
        </a>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#B8AD98]"
        >
          {navLinks.map((link) => (
            <a
              key={link.path}
              href={link.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(link.path);
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 ${
                link.active
                  ? 'text-[#F5EFE4] border-[#D4AF37] font-semibold'
                  : 'border-transparent hover:text-[#F5EFE4] hover:border-[#342C1E]'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(accountPath)}
            aria-label={isSignedIn ? 'الملف الشخصي' : 'تسجيل الدخول'}
            className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
              accountActive
                ? 'border-[#D4AF37] text-[#D4AF37] bg-[#201D17]'
                : 'border-[#342C1E] text-[#F5EFE4] bg-[#171511] hover:border-[#D4AF37]/60'
            }`}
          >
            <User className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="hidden sm:inline">{isSignedIn ? 'حسابي' : 'دخول'}</span>
          </button>

          <button
            key={cartBumpKey}
            type="button"
            data-cart-target="true"
            onClick={() => onNavigate('/cart')}
            aria-label={cartCount > 0 ? `السلة (${cartCount} منتج)` : 'السلة'}
            className={`inline-flex items-center gap-2 h-9 px-3.5 text-xs sm:text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0C0A] ${
              cartBumpKey > 0 ? 'animate-cart-bump' : ''
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" strokeWidth={2.2} />
            <span className="tabular-nums">
              {cartCount > 0 ? `السلة (${cartCount})` : 'السلة'}
            </span>
          </button>
        </div>
      </div>

      <nav
        aria-label="تنقل الجوال"
        className="lg:hidden border-t border-[#342C1E]/80 bg-[#0D0C0A] px-3 flex items-center justify-start sm:justify-center gap-1 overflow-x-auto"
      >
        {navLinks.map((link) => (
          <a
            key={link.path}
            href={link.path}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(link.path);
            }}
            className={`py-2.5 px-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              link.active
                ? 'text-[#D4AF37] border-[#D4AF37] font-semibold'
                : 'text-[#B8AD98] border-transparent'
            }`}
          >
            {link.label}
          </a>
        ))}
      </nav>

      {/* Subtle gold scroll progress hairline */}
      <div className="h-[2px] w-full bg-transparent overflow-hidden" aria-hidden="true">
        <div
          className="h-full bg-gradient-to-l from-[#D4AF37] via-[#F2D57E] to-[#D4AF37] transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
    </header>
  );
}
