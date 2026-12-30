import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { getDhakaParts } from '@/lib/dates';
import { getCategoryIcon } from '@/lib/icons';
import { formatMoney, roundMoney, sumMoney } from '@/lib/money';
import { BottomSheet, HelpHint, InlineHint } from '@/components/ui/Primitives';
import type { RecurringBill } from '@/types/database';

const BILL_PRESETS = [
  { nameEn: 'House / Shop Rent', nameBn: 'বাসা / দোকান ভাড়া', keywords: ['rent', 'home'], day: 5 },
  { nameEn: 'Electricity Bill', nameBn: 'বিদ্যুৎ বিল', keywords: ['bills', 'utilities', 'internet'], day: 10 },
  { nameEn: 'Gas Bill', nameBn: 'গ্যাস বিল', keywords: ['bills', 'utilities'], day: 10 },
  { nameEn: 'Wi-Fi / Internet', nameBn: 'ওয়াই-ফাই বিল', keywords: ['internet', 'mobile', 'bills', 'utilities'], day: 5 },
  { nameEn: 'Staff / Maid Salary', nameBn: 'স্টাফ / বুয়ার বেতন', keywords: ['staff', 'salary', 'rent', 'home'], day: 2 },
  { nameEn: 'Mobile Recharge', nameBn: 'মোবাইল বিল', keywords: ['mobile', 'data', 'bills'], day: 1 },
];

export function RecurringBillsSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    language,
    activeWorkspace,
    wallets,
    categories,
    recurringBills,
    hideBalances,
    createRecurringBill,
    payRecurringBill,
    deleteRecurringBill,
    showToast,
  } = useApp();
  const t = getCopy(language);

  const activeWallets = useMemo(() => wallets.filter((w) => !w.is_archived), [wallets]);
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const currentMonthKey = useMemo(() => {
    const p = getDhakaParts();
    return `${p.year}-${String(p.month).padStart(2, '0')}`;
  }, []);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDayStr, setDueDayStr] = useState('5');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);

  const [payingBillId, setPayingBillId] = useState<string | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payWalletId, setPayWalletId] = useState('');
  const [payingSubmitting, setPayingSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setAddOpen(false);
      setPayingBillId(null);
    }
  }, [open]);

  const openAddForm = () => {
    setAddOpen(true);
    setName('');
    setAmountStr('');
    setDueDayStr('5');
    setCategoryId(expenseCategories[0]?.id || '');
    setWalletId(activeWallets[0]?.id || '');
  };

  const applyPreset = (preset: (typeof BILL_PRESETS)[number]) => {
    setName(language === 'bn' ? preset.nameBn : preset.nameEn);
    setDueDayStr(String(preset.day));
    const matched = expenseCategories.find((c) => {
      const hay = `${c.name_en} ${c.name_bn}`.toLowerCase();
      return preset.keywords.some((kw) => hay.includes(kw));
    });
    if (matched) setCategoryId(matched.id);
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = roundMoney(Number(amountStr));
    const day = Math.max(1, Math.min(31, Number(dueDayStr) || 5));
    if (!name.trim() || !Number.isFinite(amt) || amt <= 0 || !walletId) {
      showToast(
        language === 'bn' ? 'সঠিক নাম, টাকা এবং ওয়ালেট দিন।' : 'Enter valid name, amount, and wallet.',
        'error'
      );
      return;
    }
    setSavingAdd(true);
    try {
      await createRecurringBill({
        name: name.trim(),
        amount: amt,
        category_id: categoryId || null,
        wallet_id: walletId,
        due_day: day,
      });
      setAddOpen(false);
      showToast(t.common.savedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const startPayBill = (bill: RecurringBill) => {
    setPayingBillId(bill.id);
    setPayAmountStr(String(bill.amount));
    setPayWalletId(
      activeWallets.find((w) => w.id === bill.wallet_id)?.id || activeWallets[0]?.id || ''
    );
  };

  const handleConfirmPay = async (bill: RecurringBill) => {
    const amt = roundMoney(Number(payAmountStr));
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast(language === 'bn' ? 'সঠিক টাকার অঙ্ক লিখুন।' : 'Enter a valid amount.', 'error');
      return;
    }
    if (!payWalletId) {
      showToast(t.entry.needWalletFirst, 'error');
      return;
    }
    setPayingSubmitting(true);
    try {
      await payRecurringBill({
        bill_id: bill.id,
        wallet_id: payWalletId,
        amount: amt,
        note: bill.name,
      });
      setPayingBillId(null);
      showToast(t.common.savedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setPayingSubmitting(false);
    }
  };

  const pendingBills = recurringBills.filter((b) => b.last_paid_month !== currentMonthKey);
  const paidBills = recurringBills.filter((b) => b.last_paid_month === currentMonthKey);
  const pendingTotal = sumMoney(pendingBills.map((b) => b.amount));

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`${t.settings.billsTitle} · ${activeWorkspace.name}`}
      headerRight={<HelpHint helpKey="fixedBills" lang={language} />}
    >
      <div className="space-y-4">
        <InlineHint>{t.settings.billsDesc}</InlineHint>

        <div className="card-finish-obsidian rounded-[24px] p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/65">
              <CalendarClock className="h-4 w-4 text-[#FF4D1C]" />
              {language === 'bn' ? `মাস: ${currentMonthKey}` : `Month: ${currentMonthKey}`}
            </span>
            <span className="rounded-full bg-white/12 px-3 py-1 text-[12px] font-bold">
              {paidBills.length}/{recurringBills.length}{' '}
              {language === 'bn' ? 'শোধ' : 'paid'}
            </span>
          </div>
          <p className="tabular-nums mt-2 text-[28px] font-extrabold">
            {hideBalances ? '৳••••' : formatMoney(pendingTotal, { showDecimals: 'nonzero' })}
          </p>
          <p className="text-[12px] text-white/60">
            {pendingBills.length > 0
              ? `${pendingBills.length} ${t.settings.billsPendingBanner}`
              : language === 'bn'
                ? 'এই মাসের সব ফিক্সড বিল পরিশোধ হয়েছে!'
                : 'All fixed bills settled for this month!'}
          </p>
        </div>

        {!addOpen ? (
          <button
            type="button"
            onClick={openAddForm}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-dashed border-[#111111]/25 bg-white text-[14px] font-bold text-[#111111] transition hover:border-[#FF4D1C] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 text-[#FF4D1C]" />
            {t.settings.billsAddBtn.replace(/^\+\s*/, '')}
          </button>
        ) : (
          <form
            onSubmit={handleCreateBill}
            className="space-y-3 rounded-[24px] border border-[#FF4D1C]/25 bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-bold text-[#111111]">
                {t.settings.billsAddBtn.replace(/^\+\s*/, '')}
              </span>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFEFE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BILL_PRESETS.map((p) => (
                <button
                  key={p.nameEn}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="min-h-[32px] rounded-full bg-[#EFEFE9] px-3 text-[12px] font-semibold text-[#2C2C2A] hover:bg-[#E2E2DA]"
                >
                  {language === 'bn' ? p.nameBn : p.nameEn}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-semibold text-[#111111]">
                {t.settings.billsNameLabel}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.settings.billsNamePlaceholder}
                className="min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/50 px-3.5 text-[15px] outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#111111]">
                  {t.settings.billsAmountLabel}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="0"
                  className="tabular-nums min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/50 px-3.5 text-[16px] font-bold outline-none focus:border-[#111111] focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#111111]">
                  {t.settings.billsDueDayLabel}
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={dueDayStr}
                  onChange={(e) => setDueDayStr(e.target.value)}
                  className="tabular-nums min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/50 px-3.5 text-[16px] font-bold outline-none focus:border-[#111111] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-white px-3 py-0 text-[14px] font-semibold text-[#111111] outline-none"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {language === 'bn' ? c.name_bn : c.name_en}
                  </option>
                ))}
              </select>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-white px-3 py-0 text-[14px] font-semibold text-[#111111] outline-none"
              >
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={savingAdd}
              className="liquid-glass-dark flex min-h-[48px] w-full items-center justify-center rounded-full text-[15px] font-bold text-white disabled:opacity-50"
            >
              {savingAdd ? t.entry.saving : t.common.save}
            </button>
          </form>
        )}

        {recurringBills.length === 0 ? (
          <div className="rounded-[24px] bg-[#EFEFE9]/75 p-6 text-center text-[14px] leading-relaxed text-[#6C6C68]">
            {t.settings.billsEmpty}
          </div>
        ) : (
          <div className="space-y-2.5">
            {recurringBills.map((bill) => {
              const isPaid = bill.last_paid_month === currentMonthKey;
              const cat = bill.category_id ? catMap.get(bill.category_id) : null;
              const wal = walletMap.get(bill.wallet_id);
              const Icon = getCategoryIcon(cat?.icon);
              const isPayingThis = payingBillId === bill.id;

              return (
                <div
                  key={bill.id}
                  className="rounded-[22px] border border-[#111111]/8 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-extrabold text-[#111111]">
                          {bill.name}
                        </p>
                        <p className="text-[12px] text-[#7C7C78]">
                          {t.settings.billsDueDayPrefix} {bill.due_day} · {wal?.name ?? ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <p className="tabular-nums text-[16px] font-extrabold text-[#111111]">
                          {hideBalances ? '৳•••' : formatMoney(bill.amount)}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-700'
                              : 'bg-[#FF4D1C]/14 text-[#C73008]'
                          }`}
                        >
                          {isPaid && <CheckCircle2 className="h-3 w-3" />}
                          {isPaid ? t.settings.billsPaidBadge : t.settings.billsDueBadge}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(t.settings.billsDeleteConfirm)) return;
                          await deleteRecurringBill(bill.id);
                          showToast(t.common.deletedToast);
                        }}
                        aria-label={t.common.delete}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#FF4D1C]/10 hover:text-[#FF4D1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {!isPaid && !isPayingThis && (
                    <button
                      type="button"
                      onClick={() => startPayBill(bill)}
                      className="liquid-glass-signal mt-3 flex min-h-[42px] w-full items-center justify-center rounded-full text-[14px] font-bold text-white transition active:scale-[0.98]"
                    >
                      {t.settings.billsPayNow} · {formatMoney(bill.amount)}
                    </button>
                  )}

                  {isPayingThis && (
                    <div className="mt-3 space-y-2.5 rounded-2xl bg-[#EFEFE9]/90 p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center rounded-xl bg-white px-2.5">
                          <span className="text-[14px] font-bold text-[#8E8E8A]">৳</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            value={payAmountStr}
                            onChange={(e) => setPayAmountStr(e.target.value)}
                            className="tabular-nums min-h-[40px] w-full bg-transparent px-1.5 text-[15px] font-extrabold outline-none"
                          />
                        </div>
                        <select
                          value={payWalletId}
                          onChange={(e) => setPayWalletId(e.target.value)}
                          className="h-[40px] rounded-xl bg-white px-2.5 py-0 text-[13px] font-semibold outline-none"
                        >
                          {activeWallets.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPayingBillId(null)}
                          className="min-h-[40px] flex-1 rounded-full bg-white text-[13px] font-bold text-[#555552]"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={payingSubmitting}
                          onClick={() => void handleConfirmPay(bill)}
                          className="min-h-[40px] flex-1 rounded-full bg-[#111111] text-[13px] font-bold text-white disabled:opacity-50"
                        >
                          {payingSubmitting ? t.entry.saving : t.settings.billsConfirmPay}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
