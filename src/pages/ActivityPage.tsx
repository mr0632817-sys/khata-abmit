import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import {
  formatShortDateTime,
  getBangladeshWeekRange,
  getDhakaMonthRange,
  getDhakaParts,
} from '@/lib/dates';
import { getCategoryIcon } from '@/lib/icons';
import { formatMoney, roundMoney } from '@/lib/money';
import { DotMatrixBarChart, type DotBarDatum } from '@/components/charts/DotMatrixBarChart';
import { AmountDisplay, SegmentedPill, SwissSelect } from '@/components/ui/Primitives';
import { getWorkspaceIcon } from '@/components/workspace/WorkspaceSheet';
import type { Transaction } from '@/types/database';

export function ActivityPage({
  onEditTransaction,
  onOpenWorkspaces,
}: {
  onEditTransaction: (tx: Transaction) => void;
  onOpenWorkspaces: () => void;
}) {
  const {
    language,
    userName,
    workspaces,
    activeWorkspace,
    switchWorkspace,
    wallets,
    categories,
    transactions,
    dues,
    duePayments,
    hideBalances,
    deleteTransaction,
    showToast,
  } = useApp();
  const t = getCopy(language);

  const [flowMode, setFlowMode] = useState<'expense' | 'income'>('expense');
  const [rangeMode, setRangeMode] = useState<'week' | 'month'>('week');
  const [periodOffset, setPeriodOffset] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(80);

  // Reset wallet & category filters cleanly whenever the user switches Workspace Profiles
  useEffect(() => {
    setSelectedWalletId('all');
    setSelectedCategoryId('all');
    setVisibleCount(80);
  }, [activeWorkspace.id]);

  useEffect(() => {
    setVisibleCount(80);
  }, [searchQuery, selectedWalletId, selectedCategoryId]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  const feeCategory = useMemo(
    () => categories.find((c) => c.name_en === 'Fees & Charges') ?? null,
    [categories]
  );

  const getTxFlowAmount = (tx: Transaction, targetFlow: 'expense' | 'income'): number => {
    if (targetFlow === 'expense') {
      if (tx.type === 'expense' || tx.type === 'fee') return tx.amount;
      if (tx.type === 'transfer' && tx.fee_amount > 0) return tx.fee_amount;
      return 0;
    }
    return tx.type === 'income' ? tx.amount : 0;
  };

  const currentPeriod = useMemo(() => {
    if (rangeMode === 'week') {
      const w = getBangladeshWeekRange(periodOffset);
      const prev = getBangladeshWeekRange(periodOffset - 1);
      return {
        start: w.start,
        end: w.end,
        prevStart: prev.start,
        prevEnd: prev.end,
        label: language === 'bn' ? w.weekLabelBn : w.weekLabelEn,
        days: w.days,
        dayCount: 7,
      };
    }
    const m = getDhakaMonthRange(periodOffset);
    const prev = getDhakaMonthRange(periodOffset - 1);
    return {
      start: m.start,
      end: m.end,
      prevStart: prev.start,
      prevEnd: prev.end,
      label: language === 'bn' ? m.labelBn : m.labelEn,
      days: null,
      dayCount: m.daysInMonth,
    };
  }, [rangeMode, periodOffset, language]);

  const analytics = useMemo(() => {
    let totalCurrent = 0;
    let totalPrev = 0;
    let includesTransferFees = false;

    const byDateKey = new Map<string, number>();
    const byCategory = new Map<string, number>();

    for (const tx of transactions) {
      const amt = getTxFlowAmount(tx, flowMode);
      if (amt <= 0) continue;

      const ts = new Date(tx.occurred_at).getTime();

      if (ts >= currentPeriod.start.getTime() && ts <= currentPeriod.end.getTime()) {
        totalCurrent = roundMoney(totalCurrent + amt);
        if (tx.type === 'transfer' && tx.fee_amount > 0) {
          includesTransferFees = true;
        }
        const dk = getDhakaParts(tx.occurred_at).dateKey;
        byDateKey.set(dk, roundMoney((byDateKey.get(dk) ?? 0) + amt));

        const resolvedCatId =
          tx.type === 'transfer' || tx.type === 'fee'
            ? feeCategory?.id || 'fees'
            : tx.category_id || 'uncategorized';
        byCategory.set(resolvedCatId, roundMoney((byCategory.get(resolvedCatId) ?? 0) + amt));
      } else if (ts >= currentPeriod.prevStart.getTime() && ts <= currentPeriod.prevEnd.getTime()) {
        totalPrev = roundMoney(totalPrev + amt);
      }
    }

    let chartBars: DotBarDatum[] = [];
    if (rangeMode === 'week' && currentPeriod.days) {
      chartBars = currentPeriod.days.map((d) => ({
        key: d.dateKey,
        label: language === 'bn' ? d.labelBn : d.labelEn,
        subLabel: `${language === 'bn' ? d.labelBn : d.labelEn} · ${d.shortDate}`,
        amount: byDateKey.get(d.dateKey) ?? 0,
      }));
    } else {
      const bucketCount = 7;
      const spanMs = currentPeriod.end.getTime() - currentPeriod.start.getTime() + 1;
      const bucketMs = spanMs / bucketCount;
      const totals = Array<number>(bucketCount).fill(0);

      for (const tx of transactions) {
        const amt = getTxFlowAmount(tx, flowMode);
        if (amt <= 0) continue;
        const ts = new Date(tx.occurred_at).getTime();
        if (ts < currentPeriod.start.getTime() || ts > currentPeriod.end.getTime()) continue;
        const idx = Math.min(
          bucketCount - 1,
          Math.floor((ts - currentPeriod.start.getTime()) / bucketMs)
        );
        totals[idx] = roundMoney(totals[idx] + amt);
      }

      chartBars = totals.map((amount, idx) => {
        const bStart = getDhakaParts(new Date(currentPeriod.start.getTime() + idx * bucketMs));
        const bEnd = getDhakaParts(
          new Date(
            Math.min(
              currentPeriod.end.getTime(),
              currentPeriod.start.getTime() + (idx + 1) * bucketMs - 1
            )
          )
        );
        return {
          key: `b-${idx}`,
          label: `${bStart.day}-${bEnd.day}`,
          subLabel: `${currentPeriod.label} (${bStart.day}–${bEnd.day})`,
          amount,
        };
      });
    }

    const deltaPct =
      totalPrev > 0 ? Math.round(((totalCurrent - totalPrev) / totalPrev) * 100) : null;

    const topCategories = Array.from(byCategory.entries())
      .map(([catId, amount]) => {
        const cat = catMap.get(catId);
        const budget = flowMode === 'expense' ? cat?.monthly_budget ?? 0 : 0;
        const barPct =
          budget > 0
            ? Math.min(100, Math.round((amount / budget) * 100))
            : totalCurrent > 0
              ? Math.round((amount / totalCurrent) * 100)
              : 0;
        return {
          id: catId,
          name: cat
            ? language === 'bn'
              ? cat.name_bn
              : cat.name_en
            : catId === 'fees'
              ? language === 'bn'
                ? 'ক্যাশ-আউট ফি'
                : 'Fees & Charges'
              : language === 'bn'
                ? 'অন্যান্য'
                : 'Other',
          amount,
          budget,
          barPct,
          isOverBudget: budget > 0 && amount > budget,
          share: totalCurrent > 0 ? Math.round((amount / totalCurrent) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const avgPerDay = roundMoney(totalCurrent / currentPeriod.dayCount);

    return {
      totalCurrent,
      deltaPct,
      avgPerDay,
      chartBars,
      topCategories,
      includesTransferFees,
    };
  }, [transactions, flowMode, currentPeriod, rangeMode, language, feeCategory, catMap]);

  const monthlyInsight = useMemo(() => {
    const thisM = getDhakaMonthRange(0);
    const lastM = getDhakaMonthRange(-1);
    const thisByCat = new Map<string, number>();
    const lastByCat = new Map<string, number>();
    let thisTotal = 0;
    let lastTotal = 0;

    for (const tx of transactions) {
      const amt = getTxFlowAmount(tx, 'expense');
      if (amt <= 0) continue;
      const ts = new Date(tx.occurred_at).getTime();
      const cid =
        tx.type === 'transfer' || tx.type === 'fee'
          ? feeCategory?.id || 'fees'
          : tx.category_id || 'uncategorized';

      if (ts >= thisM.start.getTime() && ts <= thisM.end.getTime()) {
        thisTotal = roundMoney(thisTotal + amt);
        thisByCat.set(cid, roundMoney((thisByCat.get(cid) ?? 0) + amt));
      } else if (ts >= lastM.start.getTime() && ts <= lastM.end.getTime()) {
        lastTotal = roundMoney(lastTotal + amt);
        lastByCat.set(cid, roundMoney((lastByCat.get(cid) ?? 0) + amt));
      }
    }

    if (lastTotal <= 0) {
      return { hasHistory: false as const };
    }

    const allCatIds = new Set([...thisByCat.keys(), ...lastByCat.keys()]);
    let topMover: { name: string; diff: number } | null = null;
    for (const cid of allCatIds) {
      const diff = roundMoney((thisByCat.get(cid) ?? 0) - (lastByCat.get(cid) ?? 0));
      if (diff === 0) continue;
      if (!topMover || Math.abs(diff) > Math.abs(topMover.diff)) {
        const cat = catMap.get(cid);
        const name = cat
          ? language === 'bn'
            ? cat.name_bn
            : cat.name_en
          : cid === 'fees'
            ? language === 'bn'
              ? 'ক্যাশ-আউট ফি'
              : 'Fees & Charges'
            : language === 'bn'
              ? 'অন্যান্য'
              : 'Other';
        topMover = { name, diff };
      }
    }

    return {
      hasHistory: true as const,
      totalDiff: roundMoney(thisTotal - lastTotal),
      topMover,
    };
  }, [transactions, feeCategory, catMap, language]);

  const ledgerTransactions = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (
        selectedWalletId !== 'all' &&
        tx.wallet_id !== selectedWalletId &&
        tx.counterparty_wallet_id !== selectedWalletId
      ) {
        return false;
      }
      if (selectedCategoryId !== 'all') {
        const matchesCat =
          tx.category_id === selectedCategoryId ||
          (selectedCategoryId === feeCategory?.id &&
            (tx.type === 'fee' || (tx.type === 'transfer' && tx.fee_amount > 0)));
        if (!matchesCat) return false;
      }
      if (q) {
        const cat = tx.category_id ? catMap.get(tx.category_id) : null;
        const wal = walletMap.get(tx.wallet_id);
        const dst = tx.counterparty_wallet_id ? walletMap.get(tx.counterparty_wallet_id) : null;
        const hay = [tx.note, cat?.name_en, cat?.name_bn, wal?.name, dst?.name]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, selectedWalletId, selectedCategoryId, deferredSearchQuery, catMap, walletMap, feeCategory]);

  const hasFilters =
    Boolean(searchQuery.trim()) || selectedWalletId !== 'all' || selectedCategoryId !== 'all';

  return (
    <div className="space-y-5">
      {/* Top Row: Title + Quick PDF/Excel Export + Weekly/Monthly Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[16px] font-bold text-[#111111]">{t.activity.title}</span>
          <button
            type="button"
            onClick={async () => {
              const { exportPdfStatement } = await import('@/lib/export');
              exportPdfStatement({
                userName,
                workspace: activeWorkspace,
                wallets,
                categories,
                transactions,
                dues,
                duePayments,
                language,
              });
            }}
            title={t.settings.exportPdf}
            className="liquid-glass-pill inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[12px] font-bold text-[#111111] transition active:scale-95"
          >
            <FileText className="h-3.5 w-3.5 text-[#FF4D1C]" />
            PDF
          </button>
          <button
            type="button"
            onClick={async () => {
              const { exportExcelXlsx } = await import('@/lib/export');
              exportExcelXlsx({
                userName,
                workspace: activeWorkspace,
                wallets,
                categories,
                transactions,
                dues,
                duePayments,
                language,
              });
              showToast(
                language === 'bn' ? 'এক্সেল (.xlsx) ডাউনলোড হয়েছে' : 'Excel (.xlsx) downloaded'
              );
            }}
            title={t.settings.exportExcel}
            className="liquid-glass-pill inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[12px] font-bold text-[#111111] transition active:scale-95"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#111111]" />
            Excel
          </button>
        </div>
        <div className="w-[210px]">
          <SegmentedPill
            layoutId="activity-range-pill"
            compact
            value={rangeMode}
            onChange={(next) => {
              setRangeMode(next);
              setPeriodOffset(0);
            }}
            options={[
              { value: 'week', label: t.activity.weekRange },
              { value: 'month', label: t.activity.monthRange },
            ]}
          />
        </div>
      </div>

      {/* Reference Two-Tone Heading + Profile Switcher Pills */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[34px] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#111111]">
          {flowMode === 'expense' ? t.activity.spending : t.activity.earning}
          <span className="block text-[#8E8E8A]">
            {rangeMode === 'week' ? t.activity.thisWeek : t.activity.thisMonth}
          </span>
        </h1>

        <div className="flex flex-wrap gap-1.5">
          {workspaces.map((ws) => {
            const WsIcon = getWorkspaceIcon(ws.kind);
            const active = ws.id === activeWorkspace.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => void switchWorkspace(ws.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition ${
                  active ? 'bg-[#111111] text-white' : 'liquid-glass-pill text-[#555552]'
                }`}
              >
                <WsIcon className={`h-3.5 w-3.5 ${active ? 'text-[#FF4D1C]' : 'text-[#7C7C78]'}`} />
                {ws.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenWorkspaces}
            aria-label={t.workspaces.addBtn}
            className="liquid-glass-pill flex h-9 w-9 items-center justify-center rounded-full text-[#111111]"
          >
            <Plus className="h-4 w-4 text-[#FF4D1C]" />
          </button>
        </div>
      </div>

      <SegmentedPill
        layoutId="activity-flow-pill"
        value={flowMode}
        onChange={setFlowMode}
        options={[
          { value: 'expense', label: t.activity.expenseTab },
          { value: 'income', label: t.activity.incomeTab },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-6">
          <div className="flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <p className="text-[13px] font-medium text-[#7C7C78]">
                {flowMode === 'expense' ? t.activity.totalSpent : t.activity.totalEarned}
              </p>
              <AmountDisplay
                value={analytics.totalCurrent}
                hidden={hideBalances}
                showDecimals="always"
                className="text-[36px] font-extrabold text-[#111111] sm:text-[40px]"
              />
              {flowMode === 'expense' && analytics.includesTransferFees && (
                <p className="mt-0.5 text-[12px] font-medium text-[#8E8E8A]">
                  • {t.activity.feeIncludedNote}
                </p>
              )}
            </div>

            {analytics.deltaPct !== null && (
              <span className="liquid-glass-pill inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-bold text-[#111111]">
                {analytics.deltaPct <= 0 ? (
                  <ArrowDownRight className="h-4 w-4 text-[#FF4D1C]" />
                ) : (
                  <ArrowUpRight className="h-4 w-4 text-[#FF4D1C]" />
                )}
                <span className="tabular-nums">{Math.abs(analytics.deltaPct)}%</span>{' '}
                <span className="font-medium text-[#6C6C68]">{t.activity.vsLastPeriod}</span>
              </span>
            )}
          </div>

          <DotMatrixBarChart
            data={analytics.chartBars}
            periodLabel={currentPeriod.label}
            avgLabel={`${t.activity.avgPerDay} ${
              hideBalances
                ? '৳•••'
                : formatMoney(analytics.avgPerDay, { showDecimals: 'nonzero' })
            } ${t.activity.perDaySuffix}`}
            onPrevPeriod={() => setPeriodOffset((o) => o - 1)}
            onNextPeriod={() => setPeriodOffset((o) => Math.min(0, o + 1))}
            canGoNext={periodOffset < 0}
            hideBalances={hideBalances}
            lang={language}
          />

          <div className="liquid-glass-card flex items-start gap-3 rounded-[24px] p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold tracking-wide text-[#7C7C78]">
                {t.activity.monthlyInsightTitle}
              </p>
              {!monthlyInsight.hasHistory ? (
                <p className="mt-0.5 text-[14px] leading-relaxed text-[#4E4E4A]">
                  {t.activity.insightNoLastMonth}
                </p>
              ) : monthlyInsight.topMover ? (
                <p className="mt-0.5 text-[15px] leading-relaxed text-[#111111]">
                  {language === 'bn' ? (
                    <>
                      গত মাসের তুলনায় এই মাসে <strong>{monthlyInsight.topMover.name}</strong> খাতে{' '}
                      <strong
                        className={
                          monthlyInsight.topMover.diff < 0 ? 'text-emerald-600' : 'text-[#FF4D1C]'
                        }
                      >
                        {hideBalances
                          ? '৳•••'
                          : formatMoney(Math.abs(monthlyInsight.topMover.diff), {
                              showDecimals: 'never',
                            })}{' '}
                        {monthlyInsight.topMover.diff < 0
                          ? t.activity.insightSpentLess
                          : t.activity.insightSpentMore}
                      </strong>{' '}
                      খরচ হয়েছে।
                    </>
                  ) : (
                    <>
                      You spent{' '}
                      <strong
                        className={
                          monthlyInsight.topMover.diff < 0 ? 'text-emerald-600' : 'text-[#FF4D1C]'
                        }
                      >
                        {hideBalances
                          ? '৳•••'
                          : formatMoney(Math.abs(monthlyInsight.topMover.diff), {
                              showDecimals: 'never',
                            })}{' '}
                        {monthlyInsight.topMover.diff < 0
                          ? t.activity.insightSpentLess
                          : t.activity.insightSpentMore}
                      </strong>{' '}
                      on <strong>{monthlyInsight.topMover.name}</strong> vs last month.
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-0.5 text-[14px] text-[#4E4E4A]">{t.activity.insightEven}</p>
              )}
            </div>
          </div>

          <div className="card-finish-obsidian rounded-[30px] p-6 text-white">
            <div className="flex items-center justify-between">
              <h2 className="text-[22px] font-semibold italic tracking-tight text-white">
                {t.activity.topCategories}
              </h2>
              {selectedCategoryId !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('all')}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
                  aria-label="Clear category filter"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {analytics.topCategories.length === 0 ? (
              <p className="mt-4 text-[15px] text-white/60">{t.activity.noCategoryData}</p>
            ) : (
              <>
                <div className="mt-5 space-y-4">
                  {analytics.topCategories.slice(0, 4).map((item, idx) => {
                    const isTop = idx === 0;
                    const isFiltered = selectedCategoryId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setSelectedCategoryId((prev) => (prev === item.id ? 'all' : item.id))
                        }
                        className={`block w-full text-left transition ${
                          isFiltered ? 'opacity-100' : 'opacity-95 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-3 text-[15px]">
                          <span className="font-semibold leading-snug text-white">{item.name}</span>
                          <span className="tabular-nums shrink-0 text-[14px]">
                            <strong className="font-bold text-white">
                              {hideBalances ? '৳•••' : formatMoney(item.amount)}
                            </strong>{' '}
                            {item.budget > 0 ? (
                              <span
                                className={
                                  item.isOverBudget ? 'font-bold text-[#FF4D1C]' : 'text-white/50'
                                }
                              >
                                /{' '}
                                {hideBalances
                                  ? '৳•••'
                                  : formatMoney(item.budget, { showDecimals: 'never' })}
                              </span>
                            ) : (
                              <span className="text-white/50">· {item.share}%</span>
                            )}
                          </span>
                        </div>
                        <div className="mt-2 h-[5px] w-full overflow-hidden rounded-full bg-white/12">
                          <div
                            style={{ width: `${Math.max(4, item.barPct)}%` }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              isTop || isFiltered || item.isOverBudget
                                ? 'bg-[#FF4D1C]'
                                : 'bg-white/65'
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {analytics.topCategories.length > 1 && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                    {analytics.topCategories.slice(0, 6).map((item) => {
                      const active = selectedCategoryId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setSelectedCategoryId((prev) => (prev === item.id ? 'all' : item.id))
                          }
                          className={`min-h-[34px] rounded-full px-3.5 text-[12px] font-semibold transition ${
                            active
                              ? 'bg-[#FF4D1C] text-white'
                              : 'bg-white/10 text-white/75 hover:bg-white/18'
                          }`}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Full Searchable & Filterable Transaction Ledger */}
        <div className="space-y-3 xl:col-span-6">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[18px] font-extrabold text-[#111111]">
              {t.activity.ledgerTitle} ({ledgerTransactions.length})
            </h2>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedWalletId('all');
                  setSelectedCategoryId('all');
                }}
                className="text-[13px] font-bold text-[#FF4D1C]"
              >
                {t.activity.clearFilters}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="liquid-glass-card flex flex-1 items-center gap-2 rounded-2xl px-3.5">
              <Search className="h-4 w-4 text-[#8E8E8A]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.home.searchPlaceholder}
                className="min-h-[46px] w-full bg-transparent text-[15px] text-[#111111] outline-none placeholder:text-[#8E8E8A]"
              />
            </div>
            <SwissSelect
              value={selectedWalletId}
              onChange={setSelectedWalletId}
              sheetTitle={t.activity.filterAllWallets}
              className="sm:w-[185px] sm:shrink-0"
              menuAlign="right"
              buttonClassName="liquid-glass-card h-[46px] rounded-2xl px-3.5 text-[14px] font-semibold text-[#111111]"
              options={[
                { value: 'all', label: t.activity.filterAllWallets },
                ...wallets.map((w) => ({ value: w.id, label: w.name })),
              ]}
            />
          </div>

          {ledgerTransactions.length === 0 ? (
            <div className="liquid-glass-card rounded-[26px] p-7 text-center text-[15px] text-[#8E8E8A]">
              {t.home.noTransactions}
            </div>
          ) : (
            <div className="space-y-2">
              {ledgerTransactions.slice(0, visibleCount).map((tx) => {
                const cat = tx.category_id ? catMap.get(tx.category_id) : null;
                const wal = walletMap.get(tx.wallet_id);
                const dst = tx.counterparty_wallet_id
                  ? walletMap.get(tx.counterparty_wallet_id)
                  : null;
                const Icon = getCategoryIcon(cat?.icon);
                const isTransfer = tx.type === 'transfer';
                const isCredit = ['income', 'adjustment_in', 'due_take', 'due_settle_in'].includes(
                  tx.type
                );

                const title = isTransfer
                  ? `${wal?.name ?? ''} → ${dst?.name ?? ''}`
                  : tx.note ||
                    (cat
                      ? language === 'bn'
                        ? cat.name_bn
                        : cat.name_en
                      : tx.type.startsWith('adjustment')
                        ? t.activity.reconcileTag
                        : t.activity.dueTag);

                const badge = isTransfer
                  ? t.activity.transferTag
                  : tx.type.startsWith('adjustment')
                    ? t.activity.reconcileTag
                    : tx.type.startsWith('due')
                      ? t.activity.dueTag
                      : cat
                        ? language === 'bn'
                          ? cat.name_bn
                          : cat.name_en
                        : t.activity.feeTag;

                return (
                  <div
                    key={tx.id}
                    className="liquid-glass-card tx-row-perf flex items-center justify-between gap-3 rounded-[22px] px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                        {isTransfer ? (
                          <ArrowLeftRight className="h-4 w-4 text-[#FF4D1C]" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[15px] font-bold leading-snug text-[#111111]">
                          {title}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-snug text-[#7C7C78]">
                          {badge} · {wal?.name} · {formatShortDateTime(tx.occurred_at, language)}
                        </p>
                        {isTransfer && tx.fee_amount > 0 && (
                          <p className="text-[11px] font-semibold text-[#FF4D1C]">
                            {t.activity.feeTag}: {formatMoney(tx.fee_amount)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`tabular-nums text-[15px] font-extrabold ${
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
                      {!tx.due_id &&
                        (tx.type === 'expense' ||
                          tx.type === 'income' ||
                          tx.type === 'transfer') && (
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={t.common.edit}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#111111]/8 hover:text-[#111111]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      {!tx.due_id && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(t.activity.deleteTxConfirm)) return;
                            await deleteTransaction(tx.id);
                            showToast(t.common.deletedToast);
                          }}
                          aria-label={t.activity.deleteTx}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#FF4D1C]/10 hover:text-[#FF4D1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {ledgerTransactions.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 80)}
                  className="liquid-glass-card mt-2 flex min-h-[46px] w-full items-center justify-center rounded-2xl text-[14px] font-bold text-[#111111] transition hover:bg-white active:scale-[0.98]"
                >
                  {language === 'bn'
                    ? `আরও দেখুন (${ledgerTransactions.length - visibleCount}টি বাকি)`
                    : `Show more (${ledgerTransactions.length - visibleCount} remaining)`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
