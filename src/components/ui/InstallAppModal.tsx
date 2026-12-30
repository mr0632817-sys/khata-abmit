import { CheckCircle2, Download, Laptop, Share, Smartphone } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { BottomSheet, InlineHint } from '@/components/ui/Primitives';

export function InstallAppModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    language,
    canInstallPwa,
    isStandalone,
    isIosDevice,
    triggerInstallPwa,
    showToast,
  } = useApp();
  const t = getCopy(language);
  const isBn = language === 'bn';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={isBn ? `${APP_CONFIG.nameBn} অ্যাপ ইনস্টল করুন` : `Install ${APP_CONFIG.name} App`}
    >
      <div className="space-y-4">
        <InlineHint>{t.settings.installReadyDesc}</InlineHint>

        {isStandalone ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 p-4 text-[15px] font-bold text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            {t.settings.installInstalled}
          </div>
        ) : (
          <>
            {canInstallPwa && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await triggerInstallPwa();
                  if (ok) {
                    showToast(t.settings.installInstalled);
                    onClose();
                  }
                }}
                className="liquid-glass-signal flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold text-white transition active:scale-[0.98]"
              >
                <Download className="h-5 w-5" />
                {t.settings.installBtn}
              </button>
            )}

            <div className="space-y-2.5">
              {/* Android / Chrome */}
              <div
                className={`rounded-2xl border p-4 ${
                  !isIosDevice
                    ? 'border-[#FF4D1C]/30 bg-[#FF4D1C]/[0.05]'
                    : 'border-[#111111]/10 bg-white'
                }`}
              >
                <div className="flex items-center gap-2 text-[14px] font-extrabold text-[#111111]">
                  <Smartphone className="h-4 w-4 text-[#FF4D1C]" />
                  <span>{isBn ? 'Android ফোন (Chrome / Brave)' : 'Android Phone (Chrome / Brave)'}</span>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[#5E5E5A]">
                  {isBn
                    ? 'ব্রাউজারের ওপরের ডানপাশের মেনু (⋮) চাপুন → "Install app" বা "Add to Home screen" সিলেক্ট করুন।'
                    : 'Tap the top-right browser menu (⋮) → tap "Install app" or "Add to Home screen".'}
                </p>
              </div>

              {/* iPhone / iPad Safari */}
              <div
                className={`rounded-2xl border p-4 ${
                  isIosDevice
                    ? 'border-[#FF4D1C]/30 bg-[#FF4D1C]/[0.05]'
                    : 'border-[#111111]/10 bg-white'
                }`}
              >
                <div className="flex items-center gap-2 text-[14px] font-extrabold text-[#111111]">
                  <Share className="h-4 w-4 text-[#FF4D1C]" />
                  <span>{isBn ? 'iPhone / iPad (Safari)' : 'iPhone / iPad (Safari)'}</span>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[#5E5E5A]">
                  {t.settings.installIosSteps}
                </p>
              </div>

              {/* Windows / macOS Desktop */}
              <div className="rounded-2xl border border-[#111111]/10 bg-white p-4">
                <div className="flex items-center gap-2 text-[14px] font-extrabold text-[#111111]">
                  <Laptop className="h-4 w-4 text-[#FF4D1C]" />
                  <span>{isBn ? 'কম্পিউটার (Windows / Mac)' : 'Desktop (Windows / Mac)'}</span>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[#5E5E5A]">
                  {isBn
                    ? 'Chrome বা Edge-এর অ্যাড্রেস বারের ডানদিকে থাকা Install (⊕) আইকনে ক্লিক করুন, অথবা মেনু (⋮) → "Install Khata▪" ক্লিক করুন।'
                    : 'Click the Install icon (⊕) on the right side of the Chrome/Edge address bar, or open menu (⋮) → "Install Khata▪".'}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
