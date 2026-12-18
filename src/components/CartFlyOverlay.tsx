import { useEffect, useRef } from 'react';
import { CheckCircle2, ArrowLeft } from 'lucide-react';

export interface FlyParticle {
  id: number;
  imageUrl: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface CartToastData {
  id: number;
  productName: string;
  quantity: number;
}

interface CartFlyOverlayProps {
  particles: FlyParticle[];
  onParticleDone: (id: number) => void;
  toast: CartToastData | null;
  onDismissToast: () => void;
  onGoToCart: () => void;
}

function FlyingThumb({
  particle,
  onDone,
}: {
  particle: FlyParticle;
  onDone: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const dx = particle.endX - particle.startX;
    const dy = particle.endY - particle.startY;
    const arcY = Math.min(-90, dy * 0.45 - 60);

    const anim = el.animate(
      [
        {
          transform: `translate3d(0, 0, 0) scale(1)`,
          opacity: 1,
        },
        {
          transform: `translate3d(${dx * 0.45}px, ${arcY}px, 0) scale(0.75)`,
          opacity: 0.95,
          offset: 0.45,
        },
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.28)`,
          opacity: 0.15,
        },
      ],
      {
        duration: 620,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );

    anim.onfinish = () => onDone(particle.id);
    return () => {
      anim.cancel();
    };
  }, [onDone, particle]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="fixed z-50 pointer-events-none w-14 h-14 -ml-7 -mt-7 rounded-full overflow-hidden border-2 border-[#D4AF37] shadow-[0_8px_24px_rgba(212,175,55,0.4)] bg-[#171511]"
      style={{
        left: `${particle.startX}px`,
        top: `${particle.startY}px`,
      }}
    >
      <img
        src={particle.imageUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function CartFlyOverlay({
  particles,
  onParticleDone,
  toast,
  onDismissToast,
  onGoToCart,
}: CartFlyOverlayProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismissToast, 2800);
    return () => window.clearTimeout(timer);
  }, [onDismissToast, toast]);

  return (
    <>
      {particles.map((p) => (
        <FlyingThumb key={p.id} particle={p} onDone={onParticleDone} />
      ))}

      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 animate-toast-in max-w-[92vw]"
        >
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#171511] border border-[#D4AF37]/50 shadow-[0_12px_36px_rgba(0,0,0,0.65)] text-sm">
            <CheckCircle2 className="h-5 w-5 text-[#34D399] shrink-0" />
            <span className="text-[#F5EFE4] font-medium whitespace-nowrap truncate max-w-[55vw] sm:max-w-[380px]">
              تمت إضافة {toast.quantity} × {toast.productName}
            </span>
            <button
              type="button"
              onClick={() => {
                onDismissToast();
                onGoToCart();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>عرض السلة</span>
              <ArrowLeft className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
