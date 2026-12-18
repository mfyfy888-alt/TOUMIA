import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Search, XCircle } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  formatArabicDateTime,
  formatEgp,
  getStatusStepIndex,
} from '../shared/orders';
import type { PublicOrder } from '../types';

interface TrackOrderPageProps {
  initialOrderNumber?: string;
  initialPhone?: string;
}

export function TrackOrderPage({
  initialOrderNumber = '',
  initialPhone = '',
}: TrackOrderPageProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState(initialPhone);
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const autoSearchedRef = useRef(false);

  const cleanupSocket = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveConnected(false);
  }, []);

  const connectOrderSocket = useCallback(
    (targetOrderNumber: string, targetPhone: string) => {
      cleanupSocket();
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'subscribe:order',
            orderNumber: targetOrderNumber,
            phone: targetPhone,
          }),
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            order?: PublicOrder;
          };
          if (msg.type === 'subscribed:order' && msg.order) {
            setLiveConnected(true);
            setOrder(msg.order);
          } else if (msg.type === 'order:updated' && msg.order) {
            setOrder(msg.order);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setLiveConnected(false);
        reconnectTimerRef.current = window.setTimeout(() => {
          connectOrderSocket(targetOrderNumber, targetPhone);
        }, 4000);
      };

      ws.onerror = () => {
        setLiveConnected(false);
      };
    },
    [cleanupSocket],
  );

  const lookupOrder = useCallback(
    async (num: string, ph: string) => {
      setError(null);
      setLoading(true);
      try {
        const response = await fetch('/api/orders/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderNumber: num.trim(),
            phone: ph.trim(),
          }),
        });
        const data = (await response.json()) as { order?: PublicOrder; error?: string };
        if (!response.ok || !data.order) {
          cleanupSocket();
          setOrder(null);
          setError(data.error ?? 'لم نتمكن من العثور على الطلب.');
          return;
        }
        setOrder(data.order);
        connectOrderSocket(data.order.orderNumber, ph.trim());
      } catch {
        setError('حدث خطأ في الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
      } finally {
        setLoading(false);
      }
    },
    [cleanupSocket, connectOrderSocket],
  );

  useEffect(() => {
    if (!autoSearchedRef.current && initialOrderNumber && initialPhone) {
      autoSearchedRef.current = true;
      void lookupOrder(initialOrderNumber, initialPhone);
    }
    return () => {
      cleanupSocket();
    };
  }, [cleanupSocket, initialOrderNumber, initialPhone, lookupOrder]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !phone.trim()) {
      setError('يرجى إدخال رقم الطلب ورقم الهاتف المرتبط به.');
      return;
    }
    void lookupOrder(orderNumber, phone);
  };

  const activeStepIndex = order ? getStatusStepIndex(order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-fade-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5EFE4]">
          متابعة حالة الطلب
        </h1>
        <p className="text-sm text-[#B8AD98] mt-1.5">
          أدخل رقم الطلب ورقم الهاتف المرتبط به للاطلاع على المرحلة الحالية فورًا وتحديثها لحظيًا.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#171511] border border-[#342C1E] rounded-2xl p-6 mb-8"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="trackOrderNumber" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              رقم الطلب
            </label>
            <input
              id="trackOrderNumber"
              type="text"
              dir="ltr"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="TM-XXXXXX"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm font-mono text-right text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="trackPhone" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              رقم الهاتف
            </label>
            <input
              id="trackPhone"
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01012345678"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm font-mono text-right text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 inline-flex items-center justify-center gap-1.5 px-4 text-sm font-bold text-[#0D0C0A] bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="h-4 w-4" />
              <span>{loading ? 'جاري البحث' : 'بحث'}</span>
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-[#F87171]">
            {error}
          </p>
        )}
      </form>

      {order && (
        <section className="bg-[#171511] border border-[#342C1E] rounded-2xl p-6 sm:p-8 animate-fade-in">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#342C1E] mb-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#B8AD98] mb-1">
                <span>رقم الطلب</span>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="font-mono font-semibold text-[#D4AF37]">
                  {order.orderNumber}
                </span>
                {liveConnected && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 text-[#34D399] font-medium">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                      تحديث لحظي متصل
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#F5EFE4]">
                {ORDER_STATUS_LABELS[order.status]}
              </h2>
            </div>

            <div className="text-right sm:text-left text-xs text-[#B8AD98]">
              <p>آخر تحديث</p>
              <p className="font-medium text-[#F5EFE4] mt-0.5 tabular-nums">
                {formatArabicDateTime(order.updatedAt)}
              </p>
            </div>
          </div>

          {order.status === 'cancelled' ? (
            <div className="p-6 rounded-xl bg-[#F87171]/10 border border-[#F87171]/35 mb-8 flex items-start gap-3">
              <XCircle className="h-6 w-6 text-[#F87171] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-[#F87171]">
                  تم إلغاء هذا الطلب
                </h3>
                <p className="text-sm text-[#F5EFE4] mt-1">
                  السبب: {order.cancelReason ?? 'تم إلغاء الطلب بواسطة المطعم.'}
                </p>
              </div>
            </div>
          ) : (
            <ol className="space-y-0 mb-8" aria-label="مراحل تنفيذ الطلب">
              {ORDER_STATUS_STEPS.map((step, index) => {
                const isDone = index < activeStepIndex || order.status === 'delivered';
                const isCurrent = index === activeStepIndex && order.status !== 'delivered';
                const isLast = index === ORDER_STATUS_STEPS.length - 1;

                return (
                  <li key={step.key} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-sm font-bold border-2 transition-colors ${
                          isDone
                            ? 'bg-[#34D399] border-[#34D399] text-[#0D0C0A]'
                            : isCurrent
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0D0C0A]'
                              : 'bg-[#0D0C0A] border-[#342C1E] text-[#B8AD98]'
                        }`}
                      >
                        {isDone ? <Check className="h-4 w-4" strokeWidth={2.5} /> : step.stepNumber}
                      </div>
                      {!isLast && (
                        <div
                          className={`w-0.5 flex-1 min-h-[28px] my-1 transition-colors ${
                            index < activeStepIndex ? 'bg-[#34D399]' : 'bg-[#342C1E]'
                          }`}
                        />
                      )}
                    </div>

                    <div className={`pb-6 ${isLast ? 'pb-0' : ''}`}>
                      <p
                        className={`font-display text-base font-bold ${
                          isCurrent
                            ? 'text-[#D4AF37]'
                            : isDone
                              ? 'text-[#F5EFE4]'
                              : 'text-[#B8AD98]'
                        }`}
                      >
                        {step.label}
                        {isCurrent && (
                          <>
                            {' '}
                            <span className="text-xs font-medium text-[#B8AD98] mr-1">
                              (المرحلة الحالية)
                            </span>
                          </>
                        )}
                      </p>
                      <p className="text-sm text-[#B8AD98] mt-0.5">{step.description}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="pt-6 border-t border-[#342C1E] grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-display font-bold text-[#F5EFE4] mb-3">الأصناف</h3>
              <ul className="space-y-2">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-4">
                    <div className="text-[#B8AD98]">
                      <span>
                        {item.quantity} × {item.productName}
                      </span>
                      {item.variantName && (
                        <p className="text-xs text-[#D4AF37]">الحجم: {item.variantName}</p>
                      )}
                      {item.addons && item.addons.length > 0 && (
                        <p className="text-xs text-[#B8AD98]">
                          الإضافات: {item.addons.map((a) => a.name).join('، ')}
                        </p>
                      )}
                    </div>
                    <span className="font-mono font-medium text-[#F5EFE4] tabular-nums shrink-0">
                      {formatEgp(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex justify-between pt-3 mt-3 border-t border-[#342C1E] font-bold text-[#F5EFE4]">
                <span>الإجمالي (نقدًا عند الاستلام)</span>
                <span className="font-mono text-[#D4AF37] tabular-nums">{formatEgp(order.totalPrice)}</span>
              </div>
            </div>

            <div className="space-y-2 text-[#B8AD98]">
              <h3 className="font-display font-bold text-[#F5EFE4] mb-3">بيانات الطلب</h3>
              <p>
                الاسم: <span className="text-[#F5EFE4] font-medium">{order.customerName}</span>
              </p>
              <p>
                المنطقة: <span className="text-[#F5EFE4] font-medium">{order.area}</span>
              </p>
              {order.notes && (
                <p>
                  ملاحظات: <span className="text-[#F5EFE4]">{order.notes}</span>
                </p>
              )}
              <p>
                وقت الطلب: <span className="text-[#F5EFE4] tabular-nums">{formatArabicDateTime(order.createdAt)}</span>
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
