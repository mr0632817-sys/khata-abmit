import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Delete, Lock, RotateCcw } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { useApp } from '@/context/AppContext';
import { AbmItBadge, BrandWordmark } from '@/components/ui/BrandMark';

export function PinLockScreen() {
  const { language, userName, unlockWithPin, factoryReset } = useApp();
  const [digits, setDigits] = useState('');
  const [errorShake, setErrorShake] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showForgot, setShowForgot] = useState(false);

  const tryUnlock = useCallback(
    async (code: string) => {
      const ok = await unlockWithPin(code);
      if (!ok) {
        setErrorShake(true);
        setErrorMsg(
          language === 'bn' ? 'ভুল পিন! আবার চেষ্টা করুন।' : 'Wrong PIN. Please try again.'
        );
        setTimeout(() => {
          setErrorShake(false);
          setDigits('');
        }, 420);
      }
    },
    [unlockWithPin, language]
  );

  const pressDigit = useCallback(
    (d: string) => {
      setErrorMsg(null);
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void tryUnlock(next);
        }
        return next;
      });
    },
    [tryUnlock]
  );

  const backspace = useCallback(() => {
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  // Support physical keyboard input on desktop/laptop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showForgot) return;
      if (/^[0-9]$/.test(e.key)) {
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        backspace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pressDigit, backspace, showForgot]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#EFEFE9] px-5 py-8"
      style={{
        paddingTop: 'max(1.5rem, var(--safe-top))',
        paddingBottom: 'max(1.5rem, var(--safe-bottom))',
      }}
    >
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#FF4D1C]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-white/80 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-[360px] flex-col items-center">
        <div className="mb-4 flex flex-col items-center gap-1.5">
          <BrandWordmark lang={language} size="lg" />
          <AbmItBadge />
        </div>

        <div className="liquid-glass-card w-full rounded-[32px] p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-md">
            <Lock className="h-5 w-5 text-[#FF4D1C]" />
          </div>

          <h1 className="mt-3.5 text-[20px] font-extrabold text-[#111111]">
            {language === 'bn'
              ? `${userName || 'খাতা'} লক করা আছে`
              : `${userName || 'Khata'} is locked`}
          </h1>
          <p className="mt-1 text-[13px] text-[#7C7C78]">
            {language === 'bn'
              ? 'খুলতে আপনার ৪ সংখ্যার পিন দিন'
              : 'Enter your 4-digit PIN to unlock'}
          </p>

          {/* 4-Dot Tactile Indicator */}
          <motion.div
            animate={errorShake ? { x: [-10, 10, -8, 8, -4, 4, 0] } : { x: 0 }}
            transition={{ duration: 0.36 }}
            className="my-6 flex items-center justify-center gap-4"
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <span
                  key={idx}
                  className={`h-4 w-4 rounded-[5px] transition-all duration-150 ${
                    filled
                      ? 'scale-110 bg-[#FF4D1C] shadow-[0_0_12px_rgba(255,77,28,0.5)]'
                      : 'bg-[#111111]/15'
                  }`}
                />
              );
            })}
          </motion.div>

          {errorMsg && (
            <p className="mb-4 text-[13px] font-semibold text-[#C73008]">{errorMsg}</p>
          )}

          {/* Swiss Tactile Numeric Keypad */}
          <div className="grid grid-cols-3 gap-3">
            {keys.map((k, idx) => {
              if (k === '') {
                return <div key={`empty-${idx}`} />;
              }
              if (k === 'back') {
                return (
                  <button
                    key="back"
                    type="button"
                    onClick={backspace}
                    aria-label="Backspace"
                    className="flex h-[60px] items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111] transition hover:bg-[#E4E4DC] active:scale-90"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                );
              }
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => pressDigit(k)}
                  className="tabular-nums flex h-[60px] items-center justify-center rounded-2xl bg-white text-[24px] font-extrabold text-[#111111] shadow-[0_2px_8px_rgba(17,17,17,0.06)] transition hover:bg-[#111111] hover:text-white active:scale-90"
                >
                  {k}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowForgot((s) => !s)}
            className="mt-5 text-[13px] font-semibold text-[#8E8E8A] transition hover:text-[#111111]"
          >
            {language === 'bn' ? 'পিন ভুলে গেছেন?' : 'Forgot PIN?'}
          </button>

          {showForgot && (
            <div className="mt-3 rounded-2xl border border-[#FF4D1C]/25 bg-[#FF4D1C]/8 p-3.5 text-left">
              <p className="text-[12px] leading-relaxed text-[#7A1E04]">
                {language === 'bn'
                  ? 'অফলাইন অ্যাপ হওয়ায় পিন রিকভার করা যায় না। একান্তই ভুলে গেলে অ্যাপ রিসেট করে নতুন করে শুরু করতে হবে (আগের ব্যাকআপ থাকলে পরে রিস্টোর করতে পারবেন)।'
                  : 'Because all data stays offline on your device, a forgotten PIN cannot be recovered. You can reset the app and restore a previous JSON backup.'}
              </p>
              <button
                type="button"
                onClick={async () => {
                  const ok = window.confirm(
                    language === 'bn'
                      ? 'সতর্কতা: অ্যাপ রিসেট করলে এই ফোনের বর্তমান হিসাব মুছে যাবে। নিশ্চিত?'
                      : 'Warning: Resetting wipes local data on this device. Continue?'
                  );
                  if (!ok) return;
                  await factoryReset('full_wipe');
                }}
                className="mt-2.5 inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-[12px] font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {language === 'bn' ? 'রিসেট করুন' : 'Reset App'}
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 text-center text-[11.5px] font-medium text-[#8E8E8A]">
          <p>{APP_CONFIG.company.copyright}</p>
          <p className="mt-0.5 text-[11px]">
            {APP_CONFIG.company.phoneDisplay} · {APP_CONFIG.company.email}
          </p>
        </div>
      </div>
    </div>
  );
}
