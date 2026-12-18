import { useState, type FormEvent } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/firebase';

interface AuthPageProps {
  mode: 'login' | 'signup';
  onNavigate: (path: string) => void;
  onSuccess: () => void;
}

function mapFirebaseError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجّل بالفعل. يمكنك تسجيل الدخول مباشرة.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة جدًا (6 أحرف على الأقل).';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل الإكمال.';
    case 'auth/too-many-requests':
      return 'تم تجاوز عدد المحاولات المسموح. يرجى الانتظار قليلًا.';
    default:
      return 'تعذر إكمال العملية حاليًا. يرجى المحاولة مرة أخرى.';
  }
}

export function AuthPage({ mode, onNavigate, onSuccess }: AuthPageProps) {
  const isSignup = mode === 'signup';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSignup && fullName.trim().length < 2) {
      setError('يرجى إدخال الاسم بالكامل.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        await signUpWithEmail(email.trim(), password, fullName.trim());
      } else {
        await signInWithEmail(email.trim(), password);
      }
      onSuccess();
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (err) {
      setError(mapFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16 animate-fade-in">
      <div className="rounded-2xl bg-[#171511] border border-[#342C1E] p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#201D17] border border-[#D4AF37]/30 flex items-center justify-center">
            {isSignup ? (
              <UserPlus className="h-5 w-5 text-[#D4AF37]" />
            ) : (
              <LogIn className="h-5 w-5 text-[#D4AF37]" />
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5EFE4]">
            {isSignup ? 'إنشاء حساب عميل' : 'تسجيل الدخول'}
          </h1>
          <p className="text-sm text-[#B8AD98]">
            {isSignup
              ? 'احفظ بيانات التوصيل وتابع طلباتك السابقة بسهولة.'
              : 'سجّل دخولك للوصول إلى ملفك الشخصي وسجل طلباتك.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#F87171]/12 border border-[#F87171]/35 text-sm font-medium text-[#F87171]"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGoogle()}
          className="w-full h-11 px-4 rounded-lg bg-[#F5EFE4] hover:bg-white text-[#0D0C0A] text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
        >
          المتابعة بحساب Google
        </button>

        <div className="flex items-center gap-3 text-xs text-[#B8AD98]">
          <span className="flex-1 h-px bg-[#342C1E]" />
          <span>أو بالبريد الإلكتروني</span>
          <span className="flex-1 h-px bg-[#342C1E]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isSignup && (
            <div>
              <label htmlFor="authFullName" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
                الاسم بالكامل
              </label>
              <input
                id="authFullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: أحمد علي"
                className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
            </div>
          )}

          <div>
            <label htmlFor="authEmail" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              البريد الإلكتروني
            </label>
            <input
              id="authEmail"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm font-mono text-right text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <div>
            <label htmlFor="authPassword" className="block text-sm font-semibold text-[#F5EFE4] mb-1.5">
              كلمة المرور
            </label>
            <input
              id="authPassword"
              type="password"
              dir="ltr"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3.5 rounded-lg border border-[#342C1E] bg-[#0D0C0A] text-sm text-right text-[#F5EFE4] placeholder-[#B8AD98]/50 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0D0C0A] text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'جاري التنفيذ...' : isSignup ? 'إنشاء الحساب' : 'دخول'}
          </button>
        </form>

        <p className="text-center text-sm text-[#B8AD98]">
          {isSignup ? 'لديك حساب بالفعل؟ ' : 'ليس لديك حساب بعد؟ '}
          <button
            type="button"
            onClick={() => onNavigate(isSignup ? '/login' : '/signup')}
            className="text-[#D4AF37] hover:text-[#E5C158] font-semibold cursor-pointer"
          >
            {isSignup ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
          </button>
        </p>
      </div>
    </div>
  );
}
