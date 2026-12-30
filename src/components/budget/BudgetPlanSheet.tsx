import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { getDhakaMonthRange } from '@/lib/dates';
import { CUSTOM_CATEGORY_ICONS, getCategoryIcon } from '@/lib/icons';
import { formatMoney, roundMoney, sumMoney } from '@/lib/money';
import { BottomSheet, HelpHint, InlineHint } from '@/components/ui/Primitives';

export function BudgetPlanSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    language,
    activeWorkspace,
    categories,
    transactions,
    hideBalances,
    updateCategoryBudgets,
    createCategory,
    deleteCategory,
    showToast,
  } = useApp();
  const t = getCopy(language);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const [overallStr, setOverallStr] = useState(String(activeWorkspace.monthly_budget_target));
  const [catInputs, setCatInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState<string>('Tag');
  const [creatingCat, setCreatingCat] = useState(false);

  useEffect(() => {
    if (!open) return;
    setOverallStr(String(activeWorkspace.monthly_budget_target));
    const map: Record<string, string> = {};
    for (const c of expenseCategories) {
      map[c.id] = c.monthly_budget > 0 ? String(c.monthly_budget) : '';
    }
    setCatInputs(map);
    setAddOpen(false);
    setNewName('');
    setNewIcon('Tag');
  }, [open, activeWorkspace.monthly_budget_target, expenseCategories]);

  const { monthTotalSpent, spentByCategory } = useMemo(() => {
    const range = getDhakaMonthRange(0);
    const feeCat = categories.find((c) => c.name_en === 'Fees & Charges');
    const byCat = new Map<string, number>();
    let total = 0;

    for (const tx of transactions) {
      const ts = new Date(tx.occurred_at).getTime();
      if (ts < range.start.getTime() || ts > range.end.getTime()) continue;

      let amt = 0;
      let cid: string | null = tx.category_id;
      if (tx.type === 'expense' || tx.type === 'fee') {
        amt = tx.amount;
        if (tx.type === 'fee' && !cid) cid = feeCat?.id ?? null;
      } else if (tx.type === 'transfer' && tx.fee_amount > 0) {
        amt = tx.fee_amount;
        cid = feeCat?.id ?? null;
      }

      if (amt > 0) {
        total = roundMoney(total + amt);
        if (cid) {
          byCat.set(cid, roundMoney((byCat.get(cid) ?? 0) + amt));
        }
      }
    }

    return { monthTotalSpent: total, spentByCategory: byCat };
  }, [transactions, categories]);

  const categoryBudgetSum = useMemo(() => {
    return sumMoney(
      expenseCategories.map((c) => {
        const n = Number(catInputs[c.id] || 0);
        return Number.isFinite(n) && n > 0 ? n : 0;
      })
    );
  }, [expenseCategories, catInputs]);

  const parsedOverall = Math.max(0, roundMoney(Number(overallStr) || 0));
  const overallPct = parsedOverall > 0 ? Math.round((monthTotalSpent / parsedOverall) * 100) : 0;
  const overallDiff = roundMoney(parsedOverall - monthTotalSpent);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updates = expenseCategories.map((c) => {
        const n = Number(catInputs[c.id] || 0);
        return {
          id: c.id,
          monthly_budget: Number.isFinite(n) && n > 0 ? roundMoney(n) : 0,
        };
      });
      await updateCategoryBudgets(updates, parsedOverall);
      showToast(t.common.updatedToast);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setCreatingCat(true);
    try {
      await createCategory({
        name_en: trimmed,
        name_bn: trimmed,
        type: 'expense',
        icon: newIcon,
      });
      setNewName('');
      setAddOpen(false);
      showToast(t.common.savedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setCreatingCat(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`${t.settings.budgetPlanTitle} · ${activeWorkspace.name}`}
      headerRight={<HelpHint helpKey="budgetGauge" lang={language} />}
    >
      <form onSubmit={handleSaveAll} className="space-y-4">
        <InlineHint>{t.settings.budgetPlanHint}</InlineHint>

        <div className="card-finish-obsidian rounded-[24px] p-5 text-white">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-white/65">
                {language === 'bn' ? 'এই মাসে মোট খরচ' : 'Spent this month'}
              </p>
              <p className="tabular-nums mt-0.5 text-[26px] font-extrabold">
                {hideBalances ? '৳••••' : formatMoney(monthTotalSpent)}{' '}
                <span className="text-[15px] font-semibold text-white/45">
                  / {hideBalances ? '৳••••' : formatMoney(parsedOverall, { showDecimals: 'never' })}
                </span>
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                overallDiff < 0
                  ? 'bg-[#FF4D1C] text-white'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {hideBalances
                ? '৳•••'
                : overallDiff < 0
                  ? `${t.settings.budgetOver} +${formatMoney(Math.abs(overallDiff), { showDecimals: 'never' })}`
                  : `${t.settings.budgetRemaining} ${formatMoney(overallDiff, { showDecimals: 'never' })}`}
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              style={{ width: `${Math.min(100, overallPct)}%` }}
              className={`h-full rounded-full transition-all ${
                overallPct >= 85 ? 'bg-[#FF4D1C]' : 'bg-white'
              }`}
            />
          </div>
        </div>

        <div className="rounded-[22px] border border-[#111111]/10 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[14px] font-bold text-[#111111]">
              {t.settings.budgetOverallLabel}
            </label>
            {categoryBudgetSum > 0 && (
              <button
                type="button"
                onClick={() => setOverallStr(String(categoryBudgetSum))}
                className="text-[12px] font-bold text-[#FF4D1C] hover:underline"
              >
                {t.settings.budgetUseSumBtn} ({formatMoney(categoryBudgetSum, { showDecimals: 'never' })})
              </button>
            )}
          </div>
          <div className="mt-2 flex items-center rounded-2xl bg-[#EFEFE9] px-3.5">
            <span className="text-[18px] font-bold text-[#8E8E8A]">৳</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              value={overallStr}
              onChange={(e) => setOverallStr(e.target.value)}
              className="tabular-nums min-h-[48px] w-full bg-transparent px-2 text-[20px] font-extrabold text-[#111111] outline-none"
            />
          </div>
        </div>

        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-[15px] font-extrabold text-[#111111]">
              {t.settings.budgetCategoryHeader}
            </h3>
            <button
              type="button"
              onClick={() => setAddOpen((o) => !o)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#EFEFE9] px-3 text-[12px] font-bold text-[#111111] transition active:scale-95"
            >
              <Plus className="h-3.5 w-3.5 text-[#FF4D1C]" />
              {t.entry.addCategoryPill.replace(/^\+\s*/, '')}
            </button>
          </div>

          {addOpen && (
            <div className="mb-3 rounded-[22px] border border-[#FF4D1C]/25 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-bold text-[#111111]">
                  {t.entry.newCategoryTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFE9]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.entry.newCategoryNamePlaceholder}
                className="mt-2.5 min-h-[44px] w-full rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/60 px-3.5 text-[15px] outline-none focus:border-[#111111] focus:bg-white"
              />
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {CUSTOM_CATEGORY_ICONS.map((icName) => {
                  const Ic = getCategoryIcon(icName);
                  return (
                    <button
                      key={icName}
                      type="button"
                      onClick={() => setNewIcon(icName)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        newIcon === icName
                          ? 'bg-[#111111] text-[#FF4D1C]'
                          : 'bg-[#EFEFE9] text-[#4E4E4A]'
                      }`}
                    >
                      <Ic className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={creatingCat || !newName.trim()}
                onClick={() => void handleCreateCategory()}
                className="mt-3 flex min-h-[42px] w-full items-center justify-center rounded-full bg-[#111111] text-[14px] font-bold text-white disabled:opacity-45"
              >
                {creatingCat ? t.entry.saving : t.entry.newCategorySave}
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            {expenseCategories.map((cat) => {
              const Icon = getCategoryIcon(cat.icon);
              const spent = spentByCategory.get(cat.id) ?? 0;
              const limit = Math.max(0, roundMoney(Number(catInputs[cat.id] || 0) || 0));
              const ratio = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
              const diff = roundMoney(limit - spent);
              const isOver = limit > 0 && diff < 0;

              return (
                <div
                  key={cat.id}
                  className="rounded-[20px] border border-[#111111]/8 bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFEFE9] text-[#111111]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#111111]">
                          {language === 'bn' ? cat.name_bn : cat.name_en}
                        </p>
                        <p className="tabular-nums text-[12px] text-[#7C7C78]">
                          {hideBalances ? '৳•••' : formatMoney(spent, { showDecimals: 'nonzero' })}
                          {limit > 0 && (
                            <span
                              className={`ml-1.5 font-semibold ${
                                isOver ? 'text-[#FF4D1C]' : 'text-emerald-600'
                              }`}
                            >
                              ·{' '}
                              {hideBalances
                                ? '৳••'
                                : isOver
                                  ? `${t.settings.budgetOver} +${formatMoney(Math.abs(diff), { showDecimals: 'never' })}`
                                  : `${t.settings.budgetRemaining} ${formatMoney(diff, { showDecimals: 'never' })}`}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex w-[112px] items-center rounded-xl bg-[#EFEFE9] px-2.5">
                        <span className="text-[13px] font-bold text-[#8E8E8A]">৳</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          placeholder="0"
                          value={catInputs[cat.id] ?? ''}
                          onChange={(e) =>
                            setCatInputs((prev) => ({ ...prev, [cat.id]: e.target.value }))
                          }
                          className="tabular-nums min-h-[38px] w-full bg-transparent px-1 text-right text-[14px] font-bold text-[#111111] outline-none placeholder:text-[#111111]/25"
                        />
                      </div>

                      {!cat.is_system && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(t.settings.deleteCategoryConfirm)) return;
                            await deleteCategory(cat.id);
                            showToast(t.common.deletedToast);
                          }}
                          aria-label={t.common.delete}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#FF4D1C]/10 hover:text-[#FF4D1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {limit > 0 && (
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFE9]">
                      <div
                        style={{ width: `${Math.max(4, ratio)}%` }}
                        className={`h-full rounded-full transition-all ${
                          ratio >= 85 || isOver ? 'bg-[#FF4D1C]' : 'bg-[#111111]'
                        }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="liquid-glass-dark flex min-h-[54px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white transition active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? t.entry.saving : t.settings.budgetSaveAll}
        </button>
      </form>
    </BottomSheet>
  );
}
