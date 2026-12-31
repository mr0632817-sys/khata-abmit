import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, ChevronDown, CreditCard, Download, Home, Lock, Plus, Users } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { getCopy } from '@/config/i18n';
import { useApp, useToasts } from '@/context/AppContext';
import { AbmItBadge, BrandWordmark } from '@/components/ui/BrandMark';
import { getWorkspaceIcon } from '@/components/workspace/WorkspaceSheet';
import type { AppTab, QuickEntryMode } from '@/types/database';

const ToastHost = React.memo(function ToastHost() {
  const toasts = useToasts();
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[95] flex flex-col items-center gap-2 px-4"
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 450, damping: 30 }}
            className={`rounded-full px-5 py-2.5 text-[14px] font-semibold shadow-xl ${
              toast.tone === 'error'
                ? 'bg-[#FF4D1C] text-white'
                : 'liquid-glass-dark text-white'
            }`}
          >
            {toast.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
});

export function AppShell({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  onOpenWorkspaces,
  onTriggerInstall,
  children,
}: {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenQuickAdd: (mode?: QuickEntryMode) => void;
  onOpenWorkspaces: () => void;
  onTriggerInstall: () => void;
  children: React.ReactNode;
}) {
  const {
    language,
    setLanguage,
    userName,
    activeWorkspace,
    workspaces,
    hasPinLock,
    lockNow,
    isStandalone,
  } = useApp();
  const t = getCopy(language);
  const ActiveWsIcon = getWorkspaceIcon(activeWorkspace.kind);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'activity', label: t.nav.activity, icon: BarChart3 },
    { id: 'cards', label: t.nav.cards, icon: CreditCard },
    { id: 'dues', label: t.nav.dues, icon: Users },
  ];

  return (
    <div className="min-h-dvh w-full bg-[#EFEFE9] text-[#111111] lg:flex">
      {/* Desktop / Wide Tablet Liquid Glass Navigation Rail */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[256px] xl:w-[272px] lg:shrink-0 lg:flex-col lg:p-4 xl:p-5">
        <div className="liquid-glass-card flex h-full flex-col justify-between overflow-y-auto rounded-[30px] p-4 xl:p-5">
          <div>
            <div className="flex items-start justify-between px-1">
              <div className="space-y-1">
                <BrandWordmark lang={language} size="md" />
                <div>
                  <AbmItBadge />
                </div>
              </div>
              <button
                type="button"
                onClick={() => void setLanguage(language === 'en' ? 'bn' : 'en')}
                className="flex h-9 items-center gap-1.5 rounded-full bg-[#EFEFE9] px-3 text-[13px] font-bold text-[#111111] transition hover:bg-[#E4E4DC]"
              >
                <span className="h-2 w-2 rounded-[2px] bg-[#FF4D1C]" />
                {language === 'en' ? 'বাংলা' : 'EN'}
              </button>
            </div>

            {/* Active Workspace Profile Switcher Card */}
            <button
              type="button"
              onClick={onOpenWorkspaces}
              className="mt-3.5 flex min-h-[54px] w-full items-center justify-between gap-2 rounded-2xl bg-[#EFEFE9]/95 px-3.5 py-2.5 text-left transition hover:bg-[#E5E5DD] active:scale-[0.98]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FF4D1C]">
                  <ActiveWsIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-extrabold leading-normal text-[#111111]">
                    {activeWorkspace.name}
                  </p>
                  <p className="text-[12px] font-medium leading-normal text-[#6C6C68]">
                    {workspaces.length} {language === 'bn' ? 'টি প্রোফাইল' : 'profile(s)'}
                  </p>
                </div>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#6C6C68]" />
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense')}
              className="liquid-glass-signal mt-3.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold text-white transition hover:brightness-105 active:scale-[0.98]"
            >
              <Plus className="h-5 w-5 stroke-[2.6]" />
              {t.entry.titleExpense}
            </button>

            <nav className="mt-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`relative isolate flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-[14.5px] font-semibold whitespace-nowrap transition-colors ${
                      active ? 'text-white' : 'text-[#4E4E4A] hover:bg-[#111111]/5 hover:text-[#111111]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 -z-10 rounded-2xl bg-[#111111] shadow-md"
                      />
                    )}
                    <Icon className="h-[19px] w-[19px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {active && (
                      <span className="ml-auto h-2 w-2 shrink-0 rounded-[2px] bg-[#FF4D1C]" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Install CTA + User + Lock + ABM IT Footer */}
          <div className="mt-3 space-y-2.5">
            {!isStandalone && (
              <button
                type="button"
                onClick={onTriggerInstall}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[#111111]/12 bg-white px-3 text-[13.5px] font-bold text-[#111111] shadow-xs transition hover:border-[#FF4D1C]/50 hover:bg-[#EFEFE9]/60 active:scale-[0.98]"
              >
                <Download className="h-4 w-4 shrink-0 text-[#FF4D1C]" />
                <span>{t.settings.installBtn}</span>
              </button>
            )}
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#EFEFE9]/90 px-3.5 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[14px] font-bold text-white">
                  {(userName || 'K').slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-extrabold leading-normal text-[#111111]">
                    {userName || 'User'}
                  </p>
                  <p className="tabular-nums inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold leading-normal text-[#5E5E5A]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    {language === 'bn' ? '100% অফলাইন' : '100% Offline'}
                  </p>
                </div>
              </div>
              {hasPinLock && (
                <button
                  type="button"
                  onClick={lockNow}
                  title={t.settings.pinLockNowBtn}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#111111] shadow-xs transition hover:bg-[#111111] hover:text-white"
                >
                  <Lock className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="px-1 text-center text-[11px] font-semibold leading-normal text-[#7C7C78]">
              {APP_CONFIG.company.copyright}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area — Generous Desktop Workspace Width */}
      <main
        className="mx-auto w-full max-w-[540px] flex-1 px-4 pt-4 pb-dock-safe sm:px-6 lg:max-w-[1160px] lg:px-7 lg:pt-6 xl:max-w-[1360px] xl:px-10 xl:pt-7"
        style={{ paddingTop: 'max(1rem, var(--safe-top))' }}
      >
        {children}

        {/* Subtle ABM IT Footer + Contact Signature across every screen */}
        <footer className="mt-8 pb-2 text-center text-[11.5px] font-medium text-[#8E8E8A]">
          <p>
            <span className="font-bold text-[#5E5E5A]">{APP_CONFIG.name}</span> ·{' '}
            {APP_CONFIG.company.copyright}
          </p>
          <p className="mt-0.5 text-[11px]">
            <a href={`tel:${APP_CONFIG.company.phoneRaw}`} className="hover:text-[#111111]">
              {APP_CONFIG.company.phoneDisplay}
            </a>
            {' · '}
            <a href={`mailto:${APP_CONFIG.company.email}`} className="hover:text-[#111111]">
              {APP_CONFIG.company.email}
            </a>
          </p>
        </footer>
      </main>

      {/* Mobile / Compact Floating Matte-Obsidian Liquid Glass 5-Slot Bottom Dock */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 lg:hidden"
        style={{ paddingBottom: 'max(0.9rem, var(--safe-bottom))' }}
      >
        <nav
          aria-label="Primary navigation"
          className="liquid-glass-dark pointer-events-auto flex h-[70px] w-full max-w-[374px] items-center justify-between rounded-full px-3.5"
        >
          {/* Left 2 Tabs: Home, Activity */}
          {navItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-label={item.label}
                className="relative flex h-12 w-14 flex-col items-center justify-center rounded-2xl transition active:scale-90"
              >
                <Icon
                  className={`h-[22px] w-[22px] transition-colors ${
                    active ? 'text-white' : 'text-white/50'
                  }`}
                />
                {active && (
                  <motion.span
                    layoutId="mobile-dock-dot"
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className="absolute bottom-1.5 h-1.5 w-1.5 rounded-[1.5px] bg-[#FF4D1C] shadow-[0_0_8px_#FF4D1C]"
                  />
                )}
              </button>
            );
          })}

          {/* Center Signal Orange Liquid Glass '+' Quick Add Squircle */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onOpenQuickAdd('expense')}
            aria-label={t.nav.add}
            className="liquid-glass-signal flex h-[50px] w-[50px] items-center justify-center rounded-[18px] text-white"
          >
            <Plus className="h-6 w-6 stroke-[2.6]" />
          </motion.button>

          {/* Right 2 Tabs: Cards, Dues & Settings */}
          {navItems.slice(2, 4).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-label={item.label}
                className="relative flex h-12 w-14 flex-col items-center justify-center rounded-2xl transition active:scale-90"
              >
                <Icon
                  className={`h-[22px] w-[22px] transition-colors ${
                    active ? 'text-white' : 'text-white/50'
                  }`}
                />
                {active && (
                  <motion.span
                    layoutId="mobile-dock-dot"
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className="absolute bottom-1.5 h-1.5 w-1.5 rounded-[1.5px] bg-[#FF4D1C] shadow-[0_0_8px_#FF4D1C]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Isolated Liquid Glass Toast Host (zero AppShell / page re-renders) */}
      <ToastHost />
    </div>
  );
}
