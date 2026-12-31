import { useDeferredValue, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  CalendarClock,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  HandCoins,
  Lock,
  Plus,
  Scale,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { formatShortDateTime, getDhakaMonthRange, getDhakaParts, getGreeting } from '@/lib/dates';
import { getCategoryIcon } from '@/lib/icons';
import { formatMoney, roundMoney, sumMoney } from '@/lib/money';
import { WatchDialGauge } from '@/components/charts/WatchDialGauge';
import { DotProgressBar } from '@/components/charts/DotProgressBar';
import { AmountDisplay, HelpHint } from '@/components/ui/Primitives';
import { getWorkspaceIcon } from '@/components/workspace/WorkspaceSheet';
import type { AppTab, DueDirection, QuickEntryMode } from '@/types/database';

export function HomePage({
  onNavigate,
  onOpenQuickAdd,
  onOpenDuesWithDirection,
  onOpenNewWallet,
  onOpenBudgetPlan,
  onOpenFixedBills,
  onOpenWorkspaces,
  onTriggerInstall,
}: {
  onNavigate: (tab: AppTab) => void;
  onOpenQuickAdd: (mode: QuickEntryMode) => void;
  onOpenDuesWithDirection: (dir: DueDirection) => void;
  onOpenNewWallet: () => void;
  onOpenBudgetPlan: () => void;
  onOpenFixedBills: () => void;
  onOpenWorkspaces: () => void;
  onTriggerInstall: () => void;
}) {
  const {
    language,
    setLanguage,
    userName,
    vault,
    activeWorkspace,
    wallets,
    transactions,
    categories,
    dues,
    recurringBills,
    hideBalances,
    toggleHideBalances,
    hasPinLock,
    lockNow,
    shouldShowBackupReminder,
    markBackupCompleted,
    dismissBackupReminder,
    isStandalone,
    showToast,
  } = useApp();
  const t = getCopy(language);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const ActiveWsIcon = getWorkspaceIcon(activeWorkspace.kind);
  const activeWallets = useMemo(() => wallets.filter((w) => !w.is_archived), [wallets]);

  const totalBalance = useMemo(
    () => sumMoney(activeWallets.map((w) => w.current_balance)),
    [activeWallets]
  );

  const monthRange = useMemo(() => getDhakaMonthRange(0), []);

  const { monthSpending, monthIncome } = useMemo(() => {
    let spend = 0;
    let inc = 0;
    for (const tx of transactions) {
      const ts = new Date(tx.occurred_at).getTime();
      if (ts < monthRange.start.getTime() || ts > monthRange.end.getTime()) continue;

      if (tx.type === 'expense' || tx.type === 'fee') {
        spend = roundMoney(spend + tx.amount);
      } else if (tx.type === 'transfer' && tx.fee_amount > 0) {
        spend = roundMoney(spend + tx.fee_amount);
      } else if (tx.type === 'income') {
        inc = roundMoney(inc + tx.amount);
      }
    }
    return { monthSpending: spend, monthIncome: inc };
  }, [transactions, monthRange]);

  const monthlyBudgetTarget = activeWorkspace.monthly_budget_target || 30000;
  const budgetPercent =
    monthlyBudgetTarget > 0 ? Math.round((monthSpending / monthlyBudgetTarget) * 100) : 0;

  const dueStats = useMemo(() => {
    const openPabo = dues.filter((d) => d.direction === 'pabo' && d.status === 'open');
    const openDibo = dues.filter((d) => d.direction === 'dibo' && d.status === 'open');
    const paboRemaining = sumMoney(openPabo.map((d) => d.total_amount - d.paid_amount));
    const paboTotal = sumMoney(openPabo.map((d) => d.total_amount));
    const paboPaid = sumMoney(openPabo.map((d) => d.paid_amount));
    const diboRemaining = sumMoney(openDibo.map((d) => d.total_amount - d.paid_amount));

    return {
      paboRemaining,
      paboCount: openPabo.length,
      paboProgress: paboTotal > 0 ? paboPaid / paboTotal : 1,
      diboRemaining,
      diboCount: openDibo.length,
    };
  }, [dues]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  const recentTransactions = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (!q) return true;
        const cat = tx.category_id ? catMap.get(tx.category_id) : null;
        const wal = walletMap.get(tx.wallet_id);
        return (
          (tx.note || '').toLowerCase().includes(q) ||
          (cat?.name_en || '').toLowerCase().includes(q) ||
          (cat?.name_bn || '').toLowerCase().includes(q) ||
          (wal?.name || '').toLowerCase().includes(q)
        );
      })
      .slice(0, q ? 12 : 5);
  }, [transactions, deferredSearchQuery, catMap, walletMap]);

  const netMonthFlow = roundMoney(monthIncome - monthSpending);

  const pendingBills = useMemo(() => {
    const p = getDhakaParts();
    const monthKey = `${p.year}-${String(p.month).padStart(2, '0')}`;
    return recurringBills.filter((b) => b.last_paid_month !== monthKey);
  }, [recurringBills]);
  const pendingBillsTotal = useMemo(
    () => sumMoney(pendingBills.map((b) => b.amount)),
    [pendingBills]
  );

  return (
    <div className="space-y-5">
      {/* Top Header: Avatar + Greeting + User Name left, Install + Lock + Search + বাংলা/EN right */}
      <header className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[16px] font-extrabold text-white shadow-md sm:h-11 sm:w-11 sm:text-[17px]">
            {(userName || 'K').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium leading-normal text-[#7C7C78] sm:text-[13px]">
              {getGreeting(language)}
            </p>
            <h1 className="truncate text-[17px] font-extrabold leading-normal tracking-tight text-[#111111] sm:text-[18px]">
              {userName || 'Khata▪'}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isStandalone && (
            <button
              type="button"
              onClick={onTriggerInstall}
              aria-label={t.settings.installBtn}
              title={t.settings.installBtn}
              className="liquid-glass-pill flex h-10 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-bold text-[#111111] transition active:scale-95 sm:h-11 sm:px-3 sm:text-[13px] lg:hidden"
            >
              <Download className="h-3.5 w-3.5 shrink-0 text-[#FF4D1C] sm:h-4 sm:w-4" />
              <span className="whitespace-nowrap">
                {language === 'bn' ? 'ইনস্টল' : 'Install'}
              </span>
            </button>
          )}
          {hasPinLock && (
            <button
              type="button"
              onClick={lockNow}
              aria-label={t.settings.pinLockNowBtn}
              title={t.settings.pinLockNowBtn}
              className="liquid-glass-pill flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition active:scale-90 sm:h-11 sm:w-11"
            >
              <Lock className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSearchOpen((s) => !s)}
            aria-label="Search"
            className="liquid-glass-pill flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition active:scale-90 sm:h-11 sm:w-11"
          >
            <Search className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => void setLanguage(language === 'en' ? 'bn' : 'en')}
            className="liquid-glass-pill flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-[#111111] transition active:scale-95 sm:h-11 sm:px-3.5 sm:text-[14px] lg:hidden"
          >
            <span className="h-2 w-2 rounded-[2px] bg-[#FF4D1C]" />
            {language === 'en' ? 'বাংলা' : 'EN'}
          </button>
        </div>
      </header>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="liquid-glass-card flex items-center gap-2 rounded-full px-4 py-1.5"
        >
          <Search className="h-4 w-4 text-[#8E8E8A]" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="min-h-[42px] w-full bg-transparent text-[15px] text-[#111111] outline-none placeholder:text-[#8E8E8A]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[13px] font-semibold text-[#FF4D1C]"
            >
              {t.activity.clearFilters}
            </button>
          )}
        </motion.div>
      )}

      {/* Gentle Local Backup Reminder Strip */}
      {shouldShowBackupReminder && (
        <div className="liquid-glass-card flex items-center justify-between gap-3 rounded-[24px] border border-[#FF4D1C]/25 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[#111111]">{t.home.backupBannerTitle}</p>
            <p className="text-[12px] leading-snug text-[#6C6C68]">{t.home.backupBannerDesc}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={async () => {
                const { exportFullJsonBackup } = await import('@/lib/export');
                exportFullJsonBackup(vault);
                await markBackupCompleted();
                showToast(
                  language === 'bn' ? 'JSON ব্যাকআপ সেভ হয়েছে!' : 'JSON backup downloaded!'
                );
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111111] px-3.5 text-[12px] font-bold text-white"
            >
              <Download className="h-3.5 w-3.5 text-[#FF4D1C]" />
              {t.home.backupBannerBtn}
            </button>
            <button
              type="button"
              onClick={() => void dismissBackupReminder()}
              aria-label="Dismiss"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFEFE9] text-[#6C6C68]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {activeWallets.length === 0 && (
        <div className="liquid-glass-card flex flex-col items-start justify-between gap-3 rounded-[28px] border border-[#FF4D1C]/25 p-5 sm:flex-row sm:items-center">
          <p className="text-[15px] font-medium leading-relaxed text-[#2C2C2A]">
            {t.home.noWalletsBanner}
          </p>
          <button
            type="button"
            onClick={onOpenNewWallet}
            className="liquid-glass-signal min-h-[48px] shrink-0 rounded-full px-5 text-[15px] font-bold text-white"
          >
            + {t.home.addFirstWallet}
          </button>
        </div>
      )}

      {/* Responsive Desktop Split / Mobile Vertical Flow */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          {/* Matte Obsidian Dot-Grid Hero Balance Card + Profile Switcher Pill */}
          <div className="card-finish-obsidian relative overflow-hidden rounded-[32px] p-5 text-white sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <span className="whitespace-nowrap text-[13.5px] font-medium text-white/65 sm:text-[14px]">
                  {t.home.totalBalance}
                </span>
                <button
                  type="button"
                  onClick={toggleHideBalances}
                  aria-label="Toggle balance visibility"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/18 active:scale-90"
                >
                  {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <HelpHint helpKey="heroBalance" lang={language} dark compact />
              </div>

              {/* Multi-Profile Workspace Switcher Frosted Pill */}
              <button
                type="button"
                onClick={onOpenWorkspaces}
                className="flex min-h-[36px] max-w-[148px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[12.5px] font-bold text-white backdrop-blur-md transition hover:bg-white/18 active:scale-95 sm:max-w-[210px] sm:px-3.5 sm:text-[13px]"
              >
                <ActiveWsIcon className="h-3.5 w-3.5 shrink-0 text-[#FF4D1C]" />
                <span className="truncate">{activeWorkspace.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/70" />
              </button>
            </div>

            <div className="mt-3">
              <AmountDisplay
                value={totalBalance}
                hidden={hideBalances}
                showDecimals="always"
                className="text-[40px] font-bold leading-none sm:text-[46px]"
                fractionClassName="text-white/38 font-semibold"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4D1C]/18 px-3 py-1 text-[13px] font-semibold text-[#FF7B54]">
                <TrendingUp className="h-3.5 w-3.5" />
                {hideBalances
                  ? '৳••••'
                  : `${netMonthFlow >= 0 ? '+' : ''}${formatMoney(netMonthFlow, { showDecimals: 'never' })}`}{' '}
                {t.home.thisMonthFlow}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('cards')}
              className="mt-6 flex w-full items-center justify-between text-left transition opacity-90 hover:opacity-100"
            >
              <span className="text-[13px] font-medium text-white/60">
                {activeWallets.length} {t.home.walletsCount} · {t.home.tapToCards}
              </span>
              <div className="flex -space-x-2">
                <span className="h-6 w-6 rounded-[6px] bg-[#FF4D1C]" />
                <span className="h-6 w-6 rounded-full bg-white/95" />
              </div>
            </button>
          </div>

          {/* 4 Quick Action Squircles */}
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {[
              { mode: 'income' as const, label: t.home.quickIncome, icon: Plus, primary: true },
              {
                mode: 'transfer' as const,
                label: t.home.quickTransfer,
                icon: ArrowLeftRight,
                primary: false,
              },
              { mode: 'dhar' as const, label: t.home.quickDhar, icon: HandCoins, primary: false },
              { mode: 'milao' as const, label: t.home.quickMilao, icon: Scale, primary: false },
            ].map((item) => {
              const Icon = item.icon;
              return (
                  <motion.button
                    key={item.mode}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onOpenQuickAdd(item.mode)}
                    className="liquid-glass-card flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[22px] p-2 transition hover:-translate-y-0.5 hover:shadow-md sm:min-h-[96px] sm:gap-2.5 sm:rounded-[24px] sm:p-2.5"
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full sm:h-11 sm:w-11 ${
                        item.primary
                          ? 'liquid-glass-signal text-white'
                          : 'bg-[#EFEFE9] text-[#111111]'
                      }`}
                    >
                      <Icon className="h-5 w-5 stroke-[2.2]" />
                    </span>
                    <span className="text-center text-[12px] font-semibold leading-snug text-[#111111] sm:text-[13.5px]">
                      {item.label}
                    </span>
                  </motion.button>
              );
            })}
          </div>

          {/* Pending Monthly Fixed Bills 1-Tap Reminder */}
          {pendingBills.length > 0 && (
            <button
              type="button"
              onClick={onOpenFixedBills}
              className="liquid-glass-card flex min-h-[60px] w-full items-center justify-between gap-3 rounded-[24px] border border-[#FF4D1C]/25 px-4 py-3 text-left transition active:scale-[0.98]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
                  <CalendarClock className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold text-[#111111]">
                    {pendingBills.length} {t.settings.billsPendingBanner}
                  </p>
                  <p className="tabular-nums text-[12px] font-semibold text-[#7C7C78]">
                    {hideBalances
                      ? '৳••••'
                      : formatMoney(pendingBillsTotal, { showDecimals: 'nonzero' })}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#111111] px-3.5 py-1.5 text-[12px] font-bold text-white">
                {t.settings.billsPayNow}
              </span>
            </button>
          )}

          {/* Asymmetric 2-Column Bento Grid */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="liquid-glass-card relative flex flex-col items-center justify-between rounded-[28px] transition active:scale-[0.98]">
              <button
                type="button"
                onClick={onOpenBudgetPlan}
                className="flex h-full w-full flex-col items-center justify-between rounded-[28px] p-4"
              >
                <WatchDialGauge
                  percent={budgetPercent}
                  label={t.home.budgetUsed}
                  usedSuffix={t.home.usedSuffix}
                />
              </button>
              <div className="absolute top-3 right-3 z-10">
                <HelpHint helpKey="budgetGauge" lang={language} compact />
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              <div className="liquid-glass-card relative flex flex-1 flex-col justify-between rounded-[26px] transition active:scale-[0.98]">
                <button
                  type="button"
                  onClick={() => onOpenDuesWithDirection('pabo')}
                  className="flex h-full w-full flex-1 flex-col justify-between rounded-[26px] p-4 text-left"
                >
                  <div className="pr-8">
                    <span className="text-[13px] font-medium text-[#7C7C78]">
                      {t.home.paboTitle}
                    </span>
                  </div>
                  <div className="my-1.5">
                    <AmountDisplay
                      value={dueStats.paboRemaining}
                      hidden={hideBalances}
                      showDecimals="never"
                      className="text-[22px] font-extrabold text-[#111111]"
                    />
                  </div>
                  <DotProgressBar ratio={dueStats.paboProgress} dots={14} />
                </button>
                <div className="absolute top-3.5 right-3.5 z-10">
                  <HelpHint helpKey="paboDibo" lang={language} compact />
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenDuesWithDirection('dibo')}
                className="liquid-glass-dark flex flex-1 flex-col justify-between rounded-[26px] p-3.5 text-left text-white transition active:scale-[0.98] sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[12.5px] font-medium leading-snug text-white/75 sm:text-[13px]">
                    {t.home.diboTitle}
                  </span>
                  <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full bg-[#FF4D1C] px-2.5 text-[11px] font-bold text-white">
                    {dueStats.diboCount > 0
                      ? `${dueStats.diboCount} ${t.home.openCount}`
                      : t.home.allClear}
                  </span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <AmountDisplay
                    value={dueStats.diboRemaining}
                    hidden={hideBalances}
                    showDecimals="never"
                    className="text-[22px] font-extrabold text-white"
                  />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Recent Activity */}
        <div className="xl:col-span-5">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[18px] font-extrabold tracking-tight text-[#111111]">
              {t.home.recentActivity}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="text-[14px] font-semibold text-[#7C7C78] transition hover:text-[#111111]"
            >
              {t.home.seeAll}
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="liquid-glass-card rounded-[28px] p-7 text-center">
              <p className="text-[16px] font-bold text-[#111111]">{t.home.noTransactions}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#7C7C78]">
                {t.home.noTransactionsHint}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentTransactions.map((tx) => {
                const cat = tx.category_id ? catMap.get(tx.category_id) : null;
                const wal = walletMap.get(tx.wallet_id);
                const destWal = tx.counterparty_wallet_id
                  ? walletMap.get(tx.counterparty_wallet_id)
                  : null;
                const Icon = getCategoryIcon(cat?.icon);
                const isCredit = ['income', 'adjustment_in', 'due_take', 'due_settle_in'].includes(
                  tx.type
                );
                const isTransfer = tx.type === 'transfer';

                const primaryTitle = isTransfer
                  ? `${wal?.name ?? ''} → ${destWal?.name ?? ''}`
                  : tx.note ||
                    (cat
                      ? language === 'bn'
                        ? cat.name_bn
                        : cat.name_en
                      : tx.type.startsWith('adjustment')
                        ? t.activity.reconcileTag
                        : t.activity.dueTag);

                const subLabel = isTransfer
                  ? `${t.activity.transferTag}${tx.fee_amount > 0 ? ` · ${t.activity.feeTag} ${formatMoney(tx.fee_amount)}` : ''}`
                  : `${cat ? (language === 'bn' ? cat.name_bn : cat.name_en) : wal?.name ?? ''} · ${formatShortDateTime(tx.occurred_at, language)}`;

                return (
                  <div
                    key={tx.id}
                    className="liquid-glass-card flex items-center justify-between gap-3 rounded-[24px] px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                        {isTransfer ? (
                          <ArrowLeftRight className="h-5 w-5 text-[#FF4D1C]" />
                        ) : (
                          <Icon className="h-5 w-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[15px] font-bold leading-snug text-[#111111] sm:text-[16px]">
                          {primaryTitle}
                        </p>
                        <p className="mt-0.5 text-[13px] leading-snug text-[#7C7C78]">{subLabel}</p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`tabular-nums text-[16px] font-extrabold ${
                          isTransfer
                            ? 'text-[#111111]'
                            : isCredit
                              ? 'text-emerald-600'
                              : 'text-[#111111]'
                        }`}
                      >
                        {hideBalances
                          ? '৳•••'
                          : isTransfer
                            ? formatMoney(tx.amount)
                            : formatMoney(isCredit ? tx.amount : -tx.amount, { showPlus: true })}
                      </span>
                      {wal && !isTransfer && (
                        <p className="text-[11px] font-medium text-[#8E8E8A]">{wal.name}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
