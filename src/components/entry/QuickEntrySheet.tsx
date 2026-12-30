import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Sparkles, X } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { getCopy, type HelpKey } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { dhakaDateInputToIso, toDhakaDateInputValue } from '@/lib/dates';
import { CUSTOM_CATEGORY_ICONS, getCategoryIcon, getWalletIcon } from '@/lib/icons';
import { calculatePercentFee, formatMoney, roundMoney } from '@/lib/money';
import { BottomSheet, HelpHint, InlineHint, SegmentedPill } from '@/components/ui/Primitives';
import type { DueDirection, QuickEntryMode, Transaction } from '@/types/database';

export function QuickEntrySheet({
  open,
  onClose,
  initialMode = 'expense',
  initialWalletId,
  editingTransaction,
  onRequestNewWallet,
}: {
  open: boolean;
  onClose: () => void;
  initialMode?: QuickEntryMode;
  initialWalletId?: string;
  editingTransaction?: Transaction | null;
  onRequestNewWallet: () => void;
}) {
  const {
    language,
    wallets,
    categories,
    createTransaction,
    updateTransaction,
    createCategory,
    reconcileWallet,
    createDue,
    showToast,
  } = useApp();
  const t = getCopy(language);

  const activeWallets = useMemo(() => wallets.filter((w) => !w.is_archived), [wallets]);

  const [mode, setMode] = useState<QuickEntryMode>(initialMode);
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [walletId, setWalletId] = useState<string>('');
  const [toWalletId, setToWalletId] = useState<string>('');
  const [note, setNote] = useState('');
  const [dateStr, setDateStr] = useState(() => toDhakaDateInputValue());

  // Flexible Transfer Fee (৳ Amount OR % Rate)
  const [feeMode, setFeeMode] = useState<'amount' | 'percent'>('amount');
  const [feeInputStr, setFeeInputStr] = useState('0');

  // Dhar fields
  const [dueDirection, setDueDirection] = useState<DueDirection>('pabo');
  const [personName, setPersonName] = useState('');
  const [affectWallet, setAffectWallet] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline custom category creator
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState<string>('Tag');
  const [creatingCat, setCreatingCat] = useState(false);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);

    if (editingTransaction) {
      const editMode: QuickEntryMode =
        editingTransaction.type === 'income'
          ? 'income'
          : editingTransaction.type === 'transfer'
            ? 'transfer'
            : 'expense';
      setMode(editMode);
      setAmountStr(String(editingTransaction.amount));
      setCategoryId(editingTransaction.category_id || '');
      setWalletId(editingTransaction.wallet_id);
      setToWalletId(editingTransaction.counterparty_wallet_id || '');
      setNote(editingTransaction.note || '');
      setDateStr(toDhakaDateInputValue(new Date(editingTransaction.occurred_at)));
      setFeeMode('amount');
      setFeeInputStr(String(editingTransaction.fee_amount || 0));
      return;
    }

    setMode(initialMode);
    setAmountStr('');
    setNote('');
    setDateStr(toDhakaDateInputValue());
    setFeeMode('amount');
    setFeeInputStr('0');
    setPersonName('');
    setDueDirection('pabo');
    setAffectWallet(true);
    setNewCatOpen(false);
    setNewCatName('');
    setNewCatIcon('Tag');

    const firstWallet =
      activeWallets.find((w) => w.id === initialWalletId)?.id || activeWallets[0]?.id || '';
    setWalletId(firstWallet);
    setToWalletId(activeWallets.find((w) => w.id !== firstWallet)?.id || '');
  }, [open, initialMode, initialWalletId, editingTransaction, activeWallets]);

  useEffect(() => {
    if (mode !== 'transfer' || !walletId) return;
    if (toWalletId && toWalletId !== walletId && activeWallets.some((w) => w.id === toWalletId)) {
      return;
    }
    setToWalletId(activeWallets.find((w) => w.id !== walletId)?.id || '');
  }, [mode, walletId, toWalletId, activeWallets]);

  useEffect(() => {
    if (mode === 'expense') {
      if (!expenseCategories.some((c) => c.id === categoryId)) {
        setCategoryId(expenseCategories[0]?.id || '');
      }
    } else if (mode === 'income') {
      if (!incomeCategories.some((c) => c.id === categoryId)) {
        setCategoryId(incomeCategories[0]?.id || '');
      }
    }
  }, [mode, expenseCategories, incomeCategories, categoryId]);

  const parsedAmount = Number(amountStr);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? roundMoney(parsedAmount) : 0;

  const parsedFeeInput = Number(feeInputStr);
  const safeFeeInput = Number.isFinite(parsedFeeInput) && parsedFeeInput >= 0 ? parsedFeeInput : 0;

  const computedFeeAmount = useMemo(() => {
    if (mode !== 'transfer') return 0;
    if (feeMode === 'amount') return roundMoney(safeFeeInput);
    return calculatePercentFee(validAmount, safeFeeInput);
  }, [mode, feeMode, safeFeeInput, validAmount]);

  const sourceWallet = activeWallets.find((w) => w.id === walletId);
  const destWallet = activeWallets.find((w) => w.id === toWalletId);

  const milaoActual = Number(amountStr);
  const milaoHasValidInput = amountStr.trim() !== '' && Number.isFinite(milaoActual);
  const milaoDiff =
    mode === 'milao' && sourceWallet && milaoHasValidInput
      ? roundMoney(milaoActual - sourceWallet.current_balance)
      : 0;

  const currentHelpKey: HelpKey =
    mode === 'expense'
      ? 'expense'
      : mode === 'income'
        ? 'income'
        : mode === 'transfer'
          ? 'transfer'
          : mode === 'dhar'
            ? 'paboDibo'
            : 'milao';

  const isEditing = Boolean(editingTransaction);

  const sheetTitle = isEditing
    ? language === 'bn'
      ? 'হিসাব পরিবর্তন করুন'
      : 'Edit Entry'
    : mode === 'expense'
      ? t.entry.titleExpense
      : mode === 'income'
        ? t.entry.titleIncome
        : mode === 'transfer'
          ? t.entry.titleTransfer
          : mode === 'dhar'
            ? t.entry.titleDhar
            : t.entry.titleMilao;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (activeWallets.length === 0) {
      setErrorMsg(t.entry.needWalletFirst);
      return;
    }

    const originalDateKey = editingTransaction
      ? toDhakaDateInputValue(new Date(editingTransaction.occurred_at))
      : null;
    const occurred_at =
      editingTransaction && dateStr === originalDateKey
        ? editingTransaction.occurred_at
        : dhakaDateInputToIso(dateStr);

    setSubmitting(true);
    try {
      if (mode === 'expense' || mode === 'income') {
        if (validAmount <= 0 || !walletId) {
          throw new Error(
            language === 'bn' ? 'সঠিক টাকার অঙ্ক ও ওয়ালেট দিন।' : 'Enter a valid amount and wallet.'
          );
        }
        if (editingTransaction) {
          await updateTransaction(editingTransaction.id, {
            wallet_id: walletId,
            category_id: categoryId || null,
            type: mode,
            amount: validAmount,
            fee_amount: 0,
            note,
            occurred_at,
          });
        } else {
          await createTransaction({
            wallet_id: walletId,
            category_id: categoryId || null,
            type: mode,
            amount: validAmount,
            note,
            occurred_at,
          });
        }
      } else if (mode === 'transfer') {
        if (validAmount <= 0 || !walletId || !toWalletId || walletId === toWalletId) {
          throw new Error(
            language === 'bn'
              ? 'সঠিক টাকা এবং দুটি আলাদা ওয়ালেট বেছে নিন।'
              : 'Enter a valid amount and pick two different wallets.'
          );
        }
        if (editingTransaction) {
          await updateTransaction(editingTransaction.id, {
            wallet_id: walletId,
            counterparty_wallet_id: toWalletId,
            type: 'transfer',
            amount: validAmount,
            fee_amount: computedFeeAmount,
            note,
            occurred_at,
          });
        } else {
          await createTransaction({
            wallet_id: walletId,
            counterparty_wallet_id: toWalletId,
            type: 'transfer',
            amount: validAmount,
            fee_amount: computedFeeAmount,
            note,
            occurred_at,
          });
        }
      } else if (mode === 'milao') {
        if (!sourceWallet || !milaoHasValidInput) {
          throw new Error(
            language === 'bn' ? 'হাতে আসল কত টাকা আছে লিখুন।' : 'Enter the actual balance on hand.'
          );
        }
        if (milaoDiff === 0) {
          throw new Error(t.entry.milaoMatches);
        }
        await reconcileWallet({
          wallet_id: sourceWallet.id,
          actual_balance: roundMoney(milaoActual),
          note,
          occurred_at,
        });
      } else if (mode === 'dhar') {
        if (validAmount <= 0 || !personName.trim()) {
          throw new Error(
            language === 'bn'
              ? 'ব্যক্তির নাম ও সঠিক টাকার অঙ্ক লিখুন।'
              : 'Enter person name and valid amount.'
          );
        }
        if (affectWallet && !walletId) {
          throw new Error(language === 'bn' ? 'ওয়ালেট বেছে নিন।' : 'Select a wallet.');
        }
        await createDue({
          direction: dueDirection,
          person_name: personName,
          total_amount: validAmount,
          wallet_id: affectWallet ? walletId : null,
          affect_wallet: affectWallet,
          note,
          occurred_at,
        });
      }

      showToast(isEditing ? t.common.updatedToast : t.common.savedToast);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const modeTabs: Array<{ id: QuickEntryMode; label: string }> = [
    { id: 'expense', label: t.entry.tabExpense },
    { id: 'income', label: t.entry.tabIncome },
    { id: 'transfer', label: t.entry.tabTransfer },
    { id: 'dhar', label: t.entry.tabDhar },
    { id: 'milao', label: t.entry.tabMilao },
  ];

  const activeCategories = mode === 'income' ? incomeCategories : expenseCategories;
  const selectedCategory = activeCategories.find((c) => c.id === categoryId) ?? null;
  const isOtherSelected = Boolean(
    selectedCategory &&
      (selectedCategory.name_en.toLowerCase() === 'other' ||
        selectedCategory.name_en.toLowerCase() === 'other income')
  );

  const handleAddCustomCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setCreatingCat(true);
    setErrorMsg(null);
    try {
      const created = await createCategory({
        name_en: trimmed,
        name_bn: trimmed,
        type: mode === 'income' ? 'income' : 'expense',
        icon: newCatIcon,
      });
      setCategoryId(created.id);
      setNewCatOpen(false);
      setNewCatName('');
      setNewCatIcon('Tag');
      showToast(t.common.savedToast);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setCreatingCat(false);
    }
  };

  const totalSourceDebit = roundMoney(validAmount + computedFeeAmount);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={sheetTitle}
      headerRight={<HelpHint helpKey={currentHelpKey} lang={language} />}
    >
      {!isEditing && (
        <div className="mb-4 flex flex-wrap gap-1 sm:gap-1.5">
          {modeTabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] shrink-0 rounded-full px-3 text-[13px] font-semibold transition active:scale-95 sm:min-h-[42px] sm:px-4 sm:text-[14px] ${
                  active
                    ? tab.id === 'expense'
                      ? 'bg-[#FF4D1C] text-white shadow-sm'
                      : 'bg-[#111111] text-white shadow-sm'
                    : 'bg-[#EFEFE9] text-[#555552] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <InlineHint>{t.help[currentHelpKey].body}</InlineHint>

      {activeWallets.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-dashed border-[#111111]/20 p-6 text-center">
          <p className="text-[16px] font-medium text-[#4E4E4A]">{t.entry.needWalletFirst}</p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestNewWallet();
            }}
            className="mt-4 min-h-[48px] rounded-full bg-[#111111] px-6 text-[15px] font-semibold text-white"
          >
            {t.home.addFirstWallet}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'dhar' && (
            <SegmentedPill
              layoutId="dhar-dir-pill"
              value={dueDirection}
              onChange={setDueDirection}
              options={[
                { value: 'pabo', label: t.entry.dharDirectionPabo },
                { value: 'dibo', label: t.entry.dharDirectionDibo },
              ]}
            />
          )}

          {/* Amount-First Giant Input */}
          <div className="rounded-[24px] bg-[#EFEFE9]/90 px-5 py-4">
            <label className="block text-[13px] font-semibold text-[#6C6C68]">
              {mode === 'milao' ? t.entry.milaoActualLabel : t.entry.amountLabel}
            </label>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-[32px] font-bold text-[#8E8E8A]">
                {APP_CONFIG.currencySymbol}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={mode === 'milao' ? undefined : '0.01'}
                autoFocus
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0"
                className="tabular-nums w-full bg-transparent text-[40px] font-extrabold tracking-tight text-[#111111] outline-none placeholder:text-[#111111]/20"
              />
            </div>
          </div>

          {mode === 'dhar' && (
            <div>
              <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
                {t.entry.personNameLabel}
              </label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder={t.entry.personNamePlaceholder}
                className="min-h-[50px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[16px] text-[#111111] outline-none focus:border-[#111111]"
              />
            </div>
          )}

          {(mode === 'expense' || mode === 'income') && (
            <div className="space-y-3">
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#111111]">
                  {t.entry.categoryLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {activeCategories.map((cat) => {
                    const Icon = getCategoryIcon(cat.icon);
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(cat.id)}
                        className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 text-[14px] font-semibold transition active:scale-95 ${
                          selected
                            ? 'bg-[#111111] text-white shadow-sm'
                            : 'bg-[#EFEFE9] text-[#2C2C2A] hover:bg-[#E4E4DC]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${selected ? 'text-[#FF4D1C]' : 'text-[#6C6C68]'}`}
                        />
                        <span>{language === 'bn' ? cat.name_bn : cat.name_en}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setNewCatOpen((o) => !o)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-dashed px-3.5 text-[14px] font-bold transition active:scale-95 ${
                      newCatOpen
                        ? 'border-[#FF4D1C] bg-[#FF4D1C]/10 text-[#C73008]'
                        : 'border-[#111111]/25 bg-white text-[#111111] hover:border-[#FF4D1C]'
                    }`}
                  >
                    <Plus className="h-4 w-4 text-[#FF4D1C]" />
                    <span>{t.entry.addCategoryPill.replace(/^\+\s*/, '')}</span>
                  </button>
                </div>
              </div>

              {newCatOpen && (
                <div className="rounded-[24px] border border-[#FF4D1C]/25 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold text-[#111111]">
                      {t.entry.newCategoryTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewCatOpen(false)}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFE9] text-[#111111]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2.5">
                    <label className="mb-1 block text-[12px] font-semibold text-[#6C6C68]">
                      {t.entry.newCategoryNameLabel}
                    </label>
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder={t.entry.newCategoryNamePlaceholder}
                      className="min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/60 px-3.5 text-[15px] text-[#111111] outline-none focus:border-[#111111] focus:bg-white"
                    />
                  </div>
                  <div className="mt-3">
                    <label className="mb-1.5 block text-[12px] font-semibold text-[#6C6C68]">
                      {t.entry.newCategoryIconLabel}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_CATEGORY_ICONS.map((iconName) => {
                        const Ic = getCategoryIcon(iconName);
                        const active = newCatIcon === iconName;
                        return (
                          <button
                            key={iconName}
                            type="button"
                            onClick={() => setNewCatIcon(iconName)}
                            className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                              active
                                ? 'bg-[#111111] text-[#FF4D1C]'
                                : 'bg-[#EFEFE9] text-[#4E4E4A] hover:bg-[#E2E2DA]'
                            }`}
                          >
                            <Ic className="h-4 w-4" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={creatingCat || !newCatName.trim()}
                    onClick={() => void handleAddCustomCategory()}
                    className="mt-3.5 flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#111111] text-[14px] font-bold text-white transition active:scale-[0.98] disabled:opacity-45"
                  >
                    {creatingCat ? t.entry.saving : t.entry.newCategorySave}
                  </button>
                </div>
              )}

              {isOtherSelected && (
                <div className="rounded-[24px] border border-[#FF4D1C]/30 bg-[#FF4D1C]/[0.06] p-4">
                  <label className="flex items-center gap-1.5 text-[14px] font-bold text-[#111111]">
                    <Sparkles className="h-4 w-4 text-[#FF4D1C]" />
                    {t.entry.otherDescLabel}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t.entry.otherDescPlaceholder}
                    className="mt-2 min-h-[48px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[15px] text-[#111111] outline-none focus:border-[#FF4D1C]"
                  />
                  <p className="mt-2 text-[12px] leading-relaxed text-[#6C6C68]">
                    {t.entry.otherDescTip}
                  </p>
                </div>
              )}
            </div>
          )}

          {mode === 'dhar' && (
            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[#EFEFE9]/80 px-4 py-3">
              <div>
                <p className="text-[15px] font-semibold text-[#111111]">
                  {t.entry.affectWalletLabel}
                </p>
                <p className="text-[13px] text-[#6C6C68]">{t.entry.affectWalletHint}</p>
              </div>
              <input
                type="checkbox"
                checked={affectWallet}
                onChange={(e) => setAffectWallet(e.target.checked)}
                className="h-5 w-5 accent-[#FF4D1C]"
              />
            </label>
          )}

          {(mode !== 'dhar' || affectWallet) && (
            <div>
              <label className="mb-2 block text-[14px] font-semibold text-[#111111]">
                {mode === 'transfer' ? t.entry.fromWalletLabel : t.entry.walletLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {activeWallets.map((w) => {
                  const Icon = getWalletIcon(w.type);
                  const selected = walletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWalletId(w.id)}
                      className={`flex min-h-[56px] items-center gap-2.5 rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                        selected
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#111111]/10 bg-white text-[#111111] hover:border-[#111111]/30'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          selected ? 'text-[#FF4D1C]' : 'text-[#6C6C68]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold">{w.name}</p>
                        <p
                          className={`tabular-nums text-[12px] ${
                            selected ? 'text-white/70' : 'text-[#8E8E8A]'
                          }`}
                        >
                          {formatMoney(w.current_balance)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'transfer' && (
            <>
              <div>
                <label className="mb-2 block text-[14px] font-semibold text-[#111111]">
                  {t.entry.toWalletLabel}
                </label>
                {activeWallets.length < 2 ? (
                  <p className="text-[14px] text-[#8E8E8A]">{t.entry.needTwoWallets}</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {activeWallets
                      .filter((w) => w.id !== walletId)
                      .map((w) => {
                        const Icon = getWalletIcon(w.type);
                        const selected = toWalletId === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setToWalletId(w.id)}
                            className={`flex min-h-[56px] items-center gap-2.5 rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                              selected
                                ? 'border-[#111111] bg-[#111111] text-white'
                                : 'border-[#111111]/10 bg-white text-[#111111] hover:border-[#111111]/30'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                selected ? 'text-[#FF4D1C]' : 'text-[#6C6C68]'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-bold">{w.name}</p>
                              <p
                                className={`tabular-nums text-[12px] ${
                                  selected ? 'text-white/70' : 'text-[#8E8E8A]'
                                }`}
                              >
                                {formatMoney(w.current_balance)}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Flexible Fee: BOTH ৳ Exact Amount AND % Percentage Rate */}
              <div className="rounded-[24px] border border-[#111111]/10 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14px] font-bold text-[#111111]">
                      {t.entry.feeLabel}
                    </span>
                    <HelpHint helpKey="fee" lang={language} compact />
                  </div>
                  <div className="w-[188px]">
                    <SegmentedPill
                      layoutId="fee-mode-pill"
                      compact
                      value={feeMode}
                      onChange={(next) => {
                        setFeeMode(next);
                        setFeeInputStr('0');
                      }}
                      options={[
                        { value: 'amount', label: t.entry.feeModeAmount },
                        { value: 'percent', label: t.entry.feeModePercent },
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="flex flex-1 items-center rounded-2xl bg-[#EFEFE9] px-3.5">
                    <span className="text-[18px] font-bold text-[#8E8E8A]">
                      {feeMode === 'amount' ? '৳' : '%'}
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={feeInputStr}
                      onChange={(e) => setFeeInputStr(e.target.value)}
                      placeholder="0"
                      className="tabular-nums min-h-[48px] w-full bg-transparent px-2 text-[20px] font-bold text-[#111111] outline-none"
                    />
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[12px] font-medium text-[#8E8E8A]">
                      {feeMode === 'percent' ? '= ' : ''}
                      {language === 'bn' ? 'মোট ফি' : 'Exact fee'}
                    </p>
                    <p className="tabular-nums text-[17px] font-extrabold text-[#FF4D1C]">
                      {formatMoney(computedFeeAmount, { showDecimals: 'nonzero' })}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {APP_CONFIG.feePresets.map((preset) => {
                    const isSelected =
                      feeMode === preset.mode && Number(feeInputStr) === preset.value;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setFeeMode(preset.mode);
                          setFeeInputStr(String(preset.value));
                        }}
                        className={`min-h-[34px] rounded-full px-3 text-[12px] font-semibold transition active:scale-95 ${
                          isSelected
                            ? 'bg-[#111111] text-white'
                            : 'bg-[#EFEFE9] text-[#4E4E4A] hover:bg-[#E2E2DA]'
                        }`}
                      >
                        {language === 'bn' ? preset.labelBn : preset.labelEn}
                      </button>
                    );
                  })}
                </div>

                {validAmount > 0 && sourceWallet && destWallet && (
                  <div className="mt-3.5 space-y-1.5 rounded-2xl bg-[#EFEFE9]/80 p-3 text-[13px]">
                    <div className="flex items-center justify-between font-semibold text-[#111111]">
                      <span className="inline-flex items-center gap-1">
                        {sourceWallet.name} <ArrowRight className="h-3.5 w-3.5 text-[#FF4D1C]" />{' '}
                        {destWallet.name}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(validAmount, { showDecimals: 'nonzero' })}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#5E5E5A]">
                      <span>{t.entry.feeSummaryFrom}</span>
                      <span className="tabular-nums font-bold text-[#111111]">
                        -{formatMoney(totalSourceDebit, { showDecimals: 'nonzero' })}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#5E5E5A]">
                      <span>{t.entry.feeSummaryTo}</span>
                      <span className="tabular-nums font-bold text-emerald-600">
                        +{formatMoney(validAmount, { showDecimals: 'nonzero' })}
                      </span>
                    </div>
                    {computedFeeAmount > 0 && (
                      <div className="flex justify-between text-[#C73008]">
                        <span>{t.entry.feeSummaryExpense}</span>
                        <span className="tabular-nums font-bold">
                          {formatMoney(computedFeeAmount, { showDecimals: 'nonzero' })}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Milao Live Diff Preview */}
          {mode === 'milao' && sourceWallet && (
            <div className="rounded-[22px] bg-[#EFEFE9] p-4 text-[14px]">
              <div className="flex justify-between text-[#5E5E5A]">
                <span>{t.entry.milaoCurrent}</span>
                <span className="tabular-nums font-bold text-[#111111]">
                  {formatMoney(sourceWallet.current_balance)}
                </span>
              </div>
              {milaoHasValidInput && (
                <div className="mt-2 flex justify-between border-t border-[#111111]/10 pt-2 font-bold">
                  <span>
                    {milaoDiff === 0
                      ? t.entry.milaoMatches
                      : milaoDiff > 0
                        ? t.entry.milaoDiffAdd
                        : t.entry.milaoDiffSub}
                  </span>
                  {milaoDiff !== 0 && (
                    <span
                      className={`tabular-nums ${
                        milaoDiff > 0 ? 'text-emerald-600' : 'text-[#FF4D1C]'
                      }`}
                    >
                      {formatMoney(milaoDiff, { showPlus: true })}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Note & Date Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {!isOtherSelected && (
              <div>
                <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
                  {t.entry.noteLabel}
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    mode === 'income'
                      ? t.entry.notePlaceholderIncome
                      : mode === 'transfer'
                        ? t.entry.notePlaceholderTransfer
                        : mode === 'milao'
                          ? t.entry.notePlaceholderMilao
                          : t.entry.notePlaceholderExpense
                  }
                  className="min-h-[48px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[15px] text-[#111111] outline-none focus:border-[#111111]"
                />
              </div>
            )}

            <div className={isOtherSelected ? 'sm:col-span-2' : ''}>
              <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
                {t.entry.dateLabel}
              </label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[15px] font-semibold text-[#111111] outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl bg-[#FF4D1C]/12 px-4 py-3 text-[14px] font-medium text-[#B82C06]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`flex min-h-[56px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white transition active:scale-[0.98] disabled:opacity-55 ${
              mode === 'expense' ? 'liquid-glass-signal' : 'liquid-glass-dark'
            }`}
          >
            {submitting
              ? t.entry.saving
              : isEditing
                ? t.common.save
                : mode === 'expense'
                  ? t.entry.saveExpense
                  : mode === 'income'
                    ? t.entry.saveIncome
                    : mode === 'transfer'
                      ? t.entry.saveTransfer
                      : mode === 'dhar'
                        ? t.entry.saveDhar
                        : t.entry.saveMilao}
          </button>
        </form>
      )}
    </BottomSheet>
  );
}
