import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Briefcase, Check, Home, ShieldCheck, Store, Upload } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { getCopy } from '@/config/i18n';
import { getDhakaParts } from '@/lib/dates';
import { parseOfflineBackupJson } from '@/lib/storage';
import { useApp } from '@/context/AppContext';
import { AbmItBadge, BrandWordmark, DotMatrixKPixelArtwork } from '@/components/ui/BrandMark';
import { SwipeSlider } from '@/components/ui/SwipeSlider';
import type { WorkspaceKind } from '@/types/database';

export function WelcomeSetupPage() {
  const { language, setLanguage, completeOnboarding, restoreBackup, showToast } = useApp();
  const t = getCopy(language);

  const [step, setStep] = useState<'welcome' | 'setup'>('welcome');
  const [nameInput, setNameInput] = useState('');
  const [addBusiness, setAddBusiness] = useState(false);
  const [addOffice, setAddOffice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const restoreFileRef = useRef<HTMLInputElement>(null);

  const [clock, setClock] = useState(() => {
    const p = getDhakaParts();
    return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const p = getDhakaParts();
      setClock(`${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const goToStep = (next: 'welcome' | 'setup') => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!nameInput.trim()) {
      setErrorMsg(
        language === 'bn'
          ? 'শুরু করতে আপনার নাম লিখুন।'
          : 'Please enter your name to get started.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const initialWorkspaces: Array<{ name: string; kind: WorkspaceKind }> = [
        { name: language === 'bn' ? 'ব্যক্তিগত' : 'Personal', kind: 'personal' },
      ];
      if (addBusiness) {
        initialWorkspaces.push({
          name: language === 'bn' ? 'ব্যবসা' : 'Business',
          kind: 'business',
        });
      }
      if (addOffice) {
        initialWorkspaces.push({
          name: language === 'bn' ? 'অফিস' : 'Office',
          kind: 'office',
        });
      }
      await completeOnboarding({
        userName: nameInput.trim(),
        language,
        initialWorkspaces,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseOfflineBackupJson(text);
      if (!parsed) {
        setErrorMsg(t.settings.restoreInvalidFile);
        return;
      }
      await restoreBackup(parsed.vault);
      showToast(t.settings.restoreSuccess);
    } catch {
      setErrorMsg(t.settings.restoreInvalidFile);
    }
  };

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#EFEFE9] px-5 py-6"
      style={{
        paddingTop: 'max(1.5rem, var(--safe-top))',
        paddingBottom: 'max(1.5rem, var(--safe-bottom))',
      }}
    >
      {/* Subtle ambient Liquid Glass light orbs */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#FF4D1C]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-white/80 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-[420px] flex-col lg:max-w-[960px]">
        {/* Shared hidden JSON backup file input (always mounted for both Mobile & Desktop views) */}
        <input
          ref={restoreFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleRestoreFile}
        />
        {/* Top Bar: BrandWordmark + ABM IT badge left, Version + 1-tap Lang right */}
        <div className="mb-5 flex items-center justify-between lg:mb-8">
          <div className="flex items-center gap-2">
            <BrandWordmark lang={language} size="md" />
            <AbmItBadge />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-[#8E8E8A]">
              v{APP_CONFIG.version}
            </span>
            <button
              type="button"
              onClick={() => void setLanguage(language === 'en' ? 'bn' : 'en')}
              className="liquid-glass-pill flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-[#111111] transition active:scale-95"
            >
              <span className="h-2 w-2 rounded-[2px] bg-[#FF4D1C]" />
              {language === 'en' ? 'বাংলা' : 'EN'}
            </button>
          </div>
        </div>

        {/* Mobile Flow (< lg): Signature Swipe-to-Start -> Setup */}
        <div className="lg:hidden">
        <AnimatePresence mode="wait">
          {step === 'welcome' ? (
            <motion.div
              key="welcome-pane"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="flex flex-col"
            >
              {/* Dot-matrix Liquid Glass Hero Card (K + Squarish Orange Pixel Dot!) */}
              <div className="liquid-glass-card dot-grid-light relative flex flex-col justify-between overflow-hidden rounded-[32px] p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold tracking-[0.05em] text-[#111111] shadow-sm">
                    <span className="h-2 w-2 rounded-[2px] bg-[#FF4D1C]" />
                    {t.welcome.badge}
                  </span>
                  <span className="tabular-nums text-[13px] font-medium text-[#8E8E8A]">
                    {clock}
                  </span>
                </div>

                <div className="my-6 flex items-center justify-center py-1 sm:my-8">
                  <DotMatrixKPixelArtwork />
                </div>

                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="max-w-[235px] text-[15px] font-medium leading-snug text-[#111111]">
                      {t.welcome.cardCaption}
                    </p>
                    <p className="mt-1.5 text-[12px] font-medium text-[#8E8E8A]">
                      {t.welcome.cardMeta}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep('setup')}
                    aria-label={t.welcome.startBtn}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white shadow-lg transition hover:scale-105 active:scale-95"
                  >
                    <ArrowUpRight className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Two-tone Swiss Headline */}
              <div className="mt-5 px-1">
                <h1 className="text-[34px] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#111111] sm:text-[36px]">
                  {t.welcome.headlineTop}
                  <span className="block text-[#8E8E8A]">{t.welcome.headlineBottom}</span>
                </h1>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#5E5E5A] sm:text-[16px]">
                  {t.welcome.subtitle}
                </p>
              </div>

              {/* Interactive Matte-Black Liquid Glass Swipe Pill */}
              <div className="mt-5">
                <SwipeSlider label={t.welcome.swipeLabel} onComplete={() => goToStep('setup')} />
              </div>

              <button
                type="button"
                onClick={() => goToStep('setup')}
                className="mt-3 text-center text-[14px] font-medium text-[#8E8E8A] transition hover:text-[#111111]"
              >
                {t.welcome.tapFallback}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="setup-pane"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="liquid-glass-card rounded-[32px] p-6 sm:p-7"
            >
              <button
                type="button"
                onClick={() => goToStep('welcome')}
                className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#EFEFE9] px-3.5 text-[14px] font-semibold text-[#111111] transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
                {t.welcome.backToWelcome}
              </button>

              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#111111] text-white">
                  <ShieldCheck className="h-5 w-5 text-[#FF4D1C]" />
                </span>
                <div>
                  <h1 className="text-[22px] font-extrabold tracking-tight text-[#111111]">
                    {t.welcome.setupTitle}
                  </h1>
                  <p className="text-[13px] text-[#8E8E8A]">{t.brandSubtitle}</p>
                </div>
              </div>

              <p className="mt-4 rounded-2xl bg-[#EFEFE9] px-4 py-3 text-[14px] leading-relaxed text-[#4E4E4A]">
                {t.welcome.setupHelp}
              </p>

              <form onSubmit={handleCompleteSetup} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-[#111111]">
                    {t.welcome.nameLabel}
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder={t.welcome.namePlaceholder}
                    className="min-h-[52px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[16px] font-semibold text-[#111111] outline-none transition focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/10"
                  />
                </div>

                {/* Optional Multi-Profile Quick Starter Selector */}
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-[#5E5E5A]">
                    {t.welcome.starterProfilesLabel}
                  </p>
                  <div className="space-y-2">
                    <div className="flex min-h-[46px] items-center justify-between rounded-2xl bg-[#111111] px-4 text-[14px] font-bold text-white">
                      <span className="flex items-center gap-2.5">
                        <Home className="h-4 w-4 text-[#FF4D1C]" />
                        {t.welcome.starterPersonal}
                      </span>
                      <Check className="h-4 w-4 text-[#FF4D1C]" />
                    </div>

                    <button
                      type="button"
                      onClick={() => setAddBusiness((v) => !v)}
                      className={`flex min-h-[46px] w-full items-center justify-between rounded-2xl border px-4 text-[14px] font-bold transition ${
                        addBusiness
                          ? 'border-[#FF4D1C] bg-[#FF4D1C]/10 text-[#111111]'
                          : 'border-[#111111]/10 bg-white text-[#4E4E4A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Store className={`h-4 w-4 ${addBusiness ? 'text-[#FF4D1C]' : 'text-[#8E8E8A]'}`} />
                        {t.welcome.starterBusiness}
                      </span>
                      {addBusiness && <Check className="h-4 w-4 text-[#FF4D1C]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setAddOffice((v) => !v)}
                      className={`flex min-h-[46px] w-full items-center justify-between rounded-2xl border px-4 text-[14px] font-bold transition ${
                        addOffice
                          ? 'border-[#FF4D1C] bg-[#FF4D1C]/10 text-[#111111]'
                          : 'border-[#111111]/10 bg-white text-[#4E4E4A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Briefcase className={`h-4 w-4 ${addOffice ? 'text-[#FF4D1C]' : 'text-[#8E8E8A]'}`} />
                        {t.welcome.starterOffice}
                      </span>
                      {addOffice && <Check className="h-4 w-4 text-[#FF4D1C]" />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-2xl bg-[#FF4D1C]/10 px-4 py-3 text-[14px] font-medium text-[#C73008]">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-dark flex min-h-[56px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
                >
                  {submitting ? t.welcome.starting : t.welcome.startBtn}
                </button>
              </form>

              {/* Returning user JSON restore option */}
              <button
                type="button"
                onClick={() => restoreFileRef.current?.click()}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#EFEFE9] px-4 text-[13px] font-bold text-[#4E4E4A] transition hover:text-[#111111]"
              >
                <Upload className="h-4 w-4 text-[#FF4D1C]" />
                {t.welcome.restoreExistingBtn}
              </button>

              <p className="mt-3 text-center text-[12px] text-[#8E8E8A]">
                {t.welcome.devicePrivacyHint}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        </div>

        {/* Desktop Editorial 2-Column Layout (>= lg): Hero Showcase Left + Direct Setup Right */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-6">
            <div className="liquid-glass-card dot-grid-light relative flex flex-col justify-between overflow-hidden rounded-[32px] p-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold tracking-[0.05em] text-[#111111] shadow-sm">
                  <span className="h-2 w-2 rounded-[2px] bg-[#FF4D1C]" />
                  {t.welcome.badge}
                </span>
                <span className="tabular-nums text-[13px] font-medium text-[#8E8E8A]">{clock}</span>
              </div>

              <div className="my-8 flex items-center justify-center py-2">
                <DotMatrixKPixelArtwork />
              </div>

              <div>
                <h1 className="text-[38px] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#111111]">
                  {t.welcome.headlineTop}
                  <span className="block text-[#8E8E8A]">{t.welcome.headlineBottom}</span>
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-[#5E5E5A]">
                  {t.welcome.subtitle}
                </p>
                <p className="mt-3 text-[12px] font-semibold text-[#8E8E8A]">
                  {t.welcome.cardMeta}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="liquid-glass-card rounded-[32px] p-7">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#111111] text-white">
                  <ShieldCheck className="h-5 w-5 text-[#FF4D1C]" />
                </span>
                <div>
                  <h2 className="text-[22px] font-extrabold tracking-tight text-[#111111]">
                    {t.welcome.setupTitle}
                  </h2>
                  <p className="text-[13px] text-[#8E8E8A]">{t.brandSubtitle}</p>
                </div>
              </div>

              <p className="mt-4 rounded-2xl bg-[#EFEFE9] px-4 py-3 text-[14px] leading-relaxed text-[#4E4E4A]">
                {t.welcome.setupHelp}
              </p>

              <form onSubmit={handleCompleteSetup} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-[#111111]">
                    {t.welcome.nameLabel}
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder={t.welcome.namePlaceholder}
                    className="min-h-[52px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[16px] font-semibold text-[#111111] outline-none transition focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/10"
                  />
                </div>

                <div>
                  <p className="mb-2 text-[13px] font-semibold text-[#5E5E5A]">
                    {t.welcome.starterProfilesLabel}
                  </p>
                  <div className="space-y-2">
                    <div className="flex min-h-[46px] items-center justify-between rounded-2xl bg-[#111111] px-4 text-[14px] font-bold text-white">
                      <span className="flex items-center gap-2.5">
                        <Home className="h-4 w-4 text-[#FF4D1C]" />
                        {t.welcome.starterPersonal}
                      </span>
                      <Check className="h-4 w-4 text-[#FF4D1C]" />
                    </div>

                    <button
                      type="button"
                      onClick={() => setAddBusiness((v) => !v)}
                      className={`flex min-h-[46px] w-full items-center justify-between rounded-2xl border px-4 text-[14px] font-bold transition ${
                        addBusiness
                          ? 'border-[#FF4D1C] bg-[#FF4D1C]/10 text-[#111111]'
                          : 'border-[#111111]/10 bg-white text-[#4E4E4A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Store
                          className={`h-4 w-4 ${addBusiness ? 'text-[#FF4D1C]' : 'text-[#8E8E8A]'}`}
                        />
                        {t.welcome.starterBusiness}
                      </span>
                      {addBusiness && <Check className="h-4 w-4 text-[#FF4D1C]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setAddOffice((v) => !v)}
                      className={`flex min-h-[46px] w-full items-center justify-between rounded-2xl border px-4 text-[14px] font-bold transition ${
                        addOffice
                          ? 'border-[#FF4D1C] bg-[#FF4D1C]/10 text-[#111111]'
                          : 'border-[#111111]/10 bg-white text-[#4E4E4A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Briefcase
                          className={`h-4 w-4 ${addOffice ? 'text-[#FF4D1C]' : 'text-[#8E8E8A]'}`}
                        />
                        {t.welcome.starterOffice}
                      </span>
                      {addOffice && <Check className="h-4 w-4 text-[#FF4D1C]" />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-2xl bg-[#FF4D1C]/10 px-4 py-3 text-[14px] font-medium text-[#C73008]">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-dark flex min-h-[56px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
                >
                  {submitting ? t.welcome.starting : t.welcome.startBtn}
                </button>
              </form>

              <button
                type="button"
                onClick={() => restoreFileRef.current?.click()}
                className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#EFEFE9] px-4 text-[13px] font-bold text-[#4E4E4A] transition hover:text-[#111111]"
              >
                <Upload className="h-4 w-4 text-[#FF4D1C]" />
                {t.welcome.restoreExistingBtn}
              </button>

              <p className="mt-3 text-center text-[12px] text-[#8E8E8A]">
                {t.welcome.devicePrivacyHint}
              </p>
            </div>
          </div>
        </div>

        {/* Official ABM IT Footer + Contact */}
        <div className="mt-6 text-center text-[11.5px] font-semibold text-[#8E8E8A]">
          <p>{APP_CONFIG.company.copyright}</p>
          <p className="mt-0.5 text-[11px] font-medium">
            <a href={`tel:${APP_CONFIG.company.phoneRaw}`} className="hover:text-[#111111]">
              {APP_CONFIG.company.phoneDisplay}
            </a>
            {' · '}
            <a href={`mailto:${APP_CONFIG.company.email}`} className="hover:text-[#111111]">
              {APP_CONFIG.company.email}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
