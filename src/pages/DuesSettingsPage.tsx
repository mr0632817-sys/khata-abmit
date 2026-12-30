import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Layers,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { dhakaDateInputToIso, formatShortDateTime, toDhakaDateInputValue } from '@/lib/dates';
import { formatMoney, roundMoney, sumMoney } from '@/lib/money';
import { parseOfflineBackupJson } from '@/lib/storage';
import { DotProgressBar } from '@/components/charts/DotProgressBar';
import { BrandWordmark } from '@/components/ui/BrandMark';
import {
  AmountDisplay,
  BottomSheet,
  HelpHint,
  InlineHint,
  SegmentedPill,
} from '@/components/ui/Primitives';
import type { Due, DueDirection, OfflineVaultState } from '@/types/database';

export function DuesSettingsPage({
  initialDirection = 'pabo',
  onOpenNewDue,
  onOpenBudgetPlan,
  onOpenFixedBills,
  onOpenWorkspaces,
  onTriggerInstall,
}: {
  initialDirection?: DueDirection;
  onOpenNewDue: () => void;
  onOpenBudgetPlan: () => void;
  onOpenFixedBills: () => void;
  onOpenWorkspaces: () => void;
  onTriggerInstall: () => void;
}) {
  const {
    language,
    setLanguage,
    userName,
    updateUserName,
    vault,
    workspaces,
    activeWorkspace,
    wallets,
    categories,
    transactions,
    dues,
    duePayments,
    recurringBills,
    hideBalances,
    hasPinLock,
    enableOrChangePin,
    disablePin,
    lockNow,
    markBackupCompleted,
    updateMonthlyBudget,
    settleDue,
    undoDuePayment,
    deleteDue,
    restoreBackup,
    factoryReset,
    showToast,
    canInstallPwa,
    isStandalone,
    isIosDevice,
  } = useApp();
  const t = getCopy(language);

  const [direction, setDirection] = useState<DueDirection>(initialDirection);
  const [showSettled, setShowSettled] = useState(false);
  const [expandedDueId, setExpandedDueId] = useState<string | null>(null);

  // Settle Modal State
  const [settlingDue, setSettlingDue] = useState<Due | null>(null);
  const [settleAmountStr, setSettleAmountStr] = useState('');
  const [settleWalletId, setSettleWalletId] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [settleDateStr, setSettleDateStr] = useState(() => toDhakaDateInputValue());
  const [settleSubmitting, setSettleSubmitting] = useState(false);
  const [settleError, setSettleError] = useState<string | null>(null);

  // User Name & Budget
  const [nameInput, setNameInput] = useState(userName);
  const [budgetStr, setBudgetStr] = useState(String(activeWorkspace.monthly_budget_target));
  const [savingBudget, setSavingBudget] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Optional 4-Digit PIN Lock state
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Restore & Factory Reset states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    filename: string;
    exportedAt?: string;
    vault: OfflineVaultState;
    counts: { workspaces: number; wallets: number; transactions: number; dues: number };
  } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetMode, setResetMode] = useState<'entries_only' | 'full_wipe'>('entries_only');
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setDirection(initialDirection);
  }, [initialDirection]);

  useEffect(() => {
    setNameInput(userName);
  }, [userName]);

  useEffect(() => {
    setBudgetStr(String(activeWorkspace.monthly_budget_target));
    setExpandedDueId(null);
    setSettlingDue(null);
  }, [activeWorkspace.id, activeWorkspace.monthly_budget_target]);

  const activeWallets = useMemo(() => wallets.filter((w) => !w.is_archived), [wallets]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  const openDues = useMemo(
    () => dues.filter((d) => d.direction === direction && d.status === 'open'),
    [dues, direction]
  );
  const settledDues = useMemo(
    () => dues.filter((d) => d.direction === direction && d.status === 'settled'),
    [dues, direction]
  );

  const totalRemaining = useMemo(
    () => sumMoney(openDues.map((d) => d.total_amount - d.paid_amount)),
    [openDues]
  );
  const totalPrincipal = useMemo(() => sumMoney(openDues.map((d) => d.total_amount)), [openDues]);
  const totalPaid = useMemo(() => sumMoney(openDues.map((d) => d.paid_amount)), [openDues]);

  const openSettleSheet = (due: Due) => {
    const remaining = roundMoney(due.total_amount - due.paid_amount);
    setSettlingDue(due);
    setSettleAmountStr(String(remaining));
    setSettleWalletId(
      activeWallets.find((w) => w.id === due.wallet_id)?.id || activeWallets[0]?.id || ''
    );
    setSettleNote('');
    setSettleDateStr(toDhakaDateInputValue());
    setSettleError(null);
  };

  const handleConfirmSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingDue) return;
    setSettleError(null);
    const amt = roundMoney(Number(settleAmountStr));
    const remaining = roundMoney(settlingDue.total_amount - settlingDue.paid_amount);

    if (!Number.isFinite(amt) || amt <= 0 || amt > remaining) {
      setSettleError(
        language === 'bn'
          ? `0.01 থেকে ${formatMoney(remaining)} এর মধ্যে সঠিক টাকা লিখুন।`
          : `Enter an amount between 0.01 and ${formatMoney(remaining)}.`
      );
      return;
    }
    if (!settleWalletId) {
      setSettleError(language === 'bn' ? 'একটি ওয়ালেট বেছে নিন।' : 'Select a wallet.');
      return;
    }

    setSettleSubmitting(true);
    try {
      await settleDue({
        due_id: settlingDue.id,
        wallet_id: settleWalletId,
        amount: amt,
        note: settleNote,
        paid_at: dhakaDateInputToIso(settleDateStr),
      });
      showToast(t.common.savedToast);
      setSettlingDue(null);
    } catch (err) {
      setSettleError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSettleSubmitting(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    await updateUserName(nameInput.trim());
    showToast(t.common.updatedToast);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = roundMoney(Number(budgetStr));
    if (!Number.isFinite(val) || val < 0) return;
    setSavingBudget(true);
    try {
      await updateMonthlyBudget(val);
      showToast(t.common.updatedToast);
    } finally {
      setSavingBudget(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError(t.settings.pinInvalidError);
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError(t.settings.pinMismatchError);
      return;
    }
    await enableOrChangePin(pinInput);
    setPinInput('');
    setPinConfirm('');
    setPinFormOpen(false);
    showToast(t.settings.pinEnabledToast);
  };

  const handleDownloadJsonBackup = async () => {
    const { exportFullJsonBackup } = await import('@/lib/export');
    exportFullJsonBackup(vault);
    await markBackupCompleted();
    showToast(language === 'bn' ? 'JSON ব্যাকআপ ডাউনলোড হয়েছে' : 'JSON backup downloaded');
  };

  const handleBackupFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError(null);
    try {
      const text = await file.text();
      const parsed = parseOfflineBackupJson(text);
      if (!parsed) {
        showToast(t.settings.restoreInvalidFile, 'error');
        return;
      }
      setPendingRestore({
        filename: file.name,
        exportedAt: parsed.exportedAt,
        vault: parsed.vault,
        counts: parsed.counts,
      });
    } catch {
      showToast(t.settings.restoreInvalidFile, 'error');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoreError(null);
    setRestoring(true);
    try {
      await restoreBackup(pendingRestore.vault);
      setPendingRestore(null);
      showToast(t.settings.restoreSuccess);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmFactoryReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    setResetting(true);
    try {
      await factoryReset(resetMode);
      setResetOpen(false);
      setResetConfirmText('');
      showToast(t.settings.resetSuccess);
    } finally {
      setResetting(false);
    }
  };

  const handleCopyAbmContact = async () => {
    const txt = `${APP_CONFIG.company.name} — ${APP_CONFIG.name}\nPhone / WhatsApp: ${APP_CONFIG.company.phoneDisplay}\nEmail: ${APP_CONFIG.company.email}\nLocation: ${APP_CONFIG.company.locationEn}`;
    try {
      await navigator.clipboard.writeText(txt);
      showToast(t.settings.aboutCopiedToast);
    } catch {
      showToast(APP_CONFIG.company.phoneDisplay);
    }
  };

  const displayedDues = showSettled ? [...openDues, ...settledDues] : openDues;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111111]">
            {t.dues.headingTop}{' '}
            <span className="text-[#8E8E8A]">{t.dues.headingBottom}</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenNewDue}
          className="liquid-glass-signal inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[14px] font-bold text-white transition active:scale-95"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          {t.dues.addDue.replace(/^\+\s*/, '')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN: DUES TRACKER */}
        <section className="space-y-4 xl:col-span-6 xl:self-start">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <SegmentedPill
                layoutId="dues-direction-pill"
                value={direction}
                onChange={setDirection}
                options={[
                  { value: 'pabo', label: t.dues.paboTab },
                  { value: 'dibo', label: t.dues.diboTab },
                ]}
              />
            </div>
            <HelpHint helpKey="paboDibo" lang={language} />
          </div>

          <div
            className={`rounded-[28px] p-5 ${
              direction === 'dibo'
                ? 'card-finish-obsidian text-white'
                : 'liquid-glass-card text-[#111111]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-[13px] font-semibold ${
                  direction === 'dibo' ? 'text-white/65' : 'text-[#7C7C78]'
                }`}
              >
                {activeWorkspace.name} · {t.dues.totalRemaining} ({openDues.length})
              </span>
              <span className="rounded-full bg-[#FF4D1C] px-2.5 py-0.5 text-[12px] font-bold text-white">
                {direction === 'pabo'
                  ? t.dues.paboTab.split(' ')[0]
                  : t.dues.diboTab.split(' ')[0]}
              </span>
            </div>
            <div className="mt-2">
              <AmountDisplay
                value={totalRemaining}
                hidden={hideBalances}
                showDecimals="nonzero"
                className="text-[34px] font-extrabold"
                fractionClassName={direction === 'dibo' ? 'text-white/45' : 'text-[#8E8E8A]'}
              />
            </div>
            <div className="mt-3">
              <DotProgressBar
                ratio={totalPrincipal > 0 ? totalPaid / totalPrincipal : 1}
                dark={direction === 'dibo'}
                accent={direction === 'dibo'}
              />
            </div>
          </div>

          {displayedDues.length === 0 ? (
            <div className="liquid-glass-card rounded-[26px] p-7 text-center text-[15px] font-medium text-[#7C7C78]">
              {direction === 'pabo' ? t.dues.noDuesPabo : t.dues.noDuesDibo}
            </div>
          ) : (
            <div className="space-y-3">
              {displayedDues.map((due) => {
                const remaining = roundMoney(due.total_amount - due.paid_amount);
                const progress = due.total_amount > 0 ? due.paid_amount / due.total_amount : 1;
                const payments = duePayments.filter((p) => p.due_id === due.id);
                const isExpanded = expandedDueId === due.id;

                return (
                  <div key={due.id} className="liquid-glass-card rounded-[26px] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[18px] font-extrabold text-[#111111]">
                            {due.person_name}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              due.status === 'settled'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : 'bg-[#FF4D1C]/14 text-[#C73008]'
                            }`}
                          >
                            {due.status === 'settled' ? t.dues.settledBadge : t.dues.openBadge}
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] text-[#7C7C78]">
                          {formatShortDateTime(due.occurred_at, language)}
                          {due.note ? ` · ${due.note}` : ''}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tabular-nums text-[20px] font-extrabold text-[#111111]">
                          {hideBalances ? '৳•••' : formatMoney(remaining)}
                        </p>
                        <p className="tabular-nums text-[12px] text-[#8E8E8A]">
                          {hideBalances
                            ? '৳•• / ৳••'
                            : `${formatMoney(due.paid_amount)} / ${formatMoney(due.total_amount)}`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#EFEFE9]">
                      <div
                        style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
                        className={`h-full rounded-full transition-all ${
                          due.status === 'settled' ? 'bg-emerald-500' : 'bg-[#FF4D1C]'
                        }`}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {due.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => openSettleSheet(due)}
                            className="liquid-glass-dark min-h-[42px] rounded-full px-5 text-[14px] font-bold text-white transition active:scale-95"
                          >
                            {t.dues.settleBtn}
                          </button>
                        )}
                        {payments.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedDueId(isExpanded ? null : due.id)}
                            className="min-h-[42px] rounded-full bg-[#EFEFE9] px-3.5 text-[13px] font-semibold text-[#4E4E4A]"
                          >
                            {t.dues.paymentHistory} ({payments.length})
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(t.dues.deleteDueConfirm)) return;
                          await deleteDue(due.id);
                          showToast(t.common.deletedToast);
                        }}
                        aria-label={t.dues.deleteDue}
                        className="flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#FF4D1C]/10 hover:text-[#FF4D1C]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {isExpanded && payments.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-[#111111]/8 pt-3">
                        {payments.map((pay) => (
                          <div
                            key={pay.id}
                            className="flex items-center justify-between gap-2 rounded-2xl bg-[#EFEFE9]/80 px-3.5 py-2.5 text-[13px]"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="tabular-nums font-bold text-[#111111]">
                                {hideBalances ? '৳•••' : formatMoney(pay.amount)}
                              </span>{' '}
                              <span className="text-[#6C6C68]">
                                {walletMap.get(pay.wallet_id)?.name
                                  ? ` · ${walletMap.get(pay.wallet_id)!.name}`
                                  : ''}{' '}
                                · {formatShortDateTime(pay.paid_at, language)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await undoDuePayment(pay.id);
                                showToast(t.common.updatedToast);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-[#C73008] shadow-xs"
                            >
                              <RotateCcw className="h-3 w-3" />
                              {t.dues.undoPayment}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {settledDues.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSettled((s) => !s)}
              className="text-[14px] font-semibold text-[#7C7C78] hover:text-[#111111]"
            >
              {showSettled
                ? t.dues.hideSettled
                : `${t.dues.showSettled} (${settledDues.length})`}
            </button>
          )}
        </section>

        {/* RIGHT COLUMN: PROFILES, PIN LOCK, SETTINGS, EXPORTS, GUIDE & ABM IT CONTACT */}
        <section className="space-y-4 xl:col-span-6">
          <h2 className="px-1 text-[18px] font-extrabold text-[#111111]">
            {t.settings.sectionTitle}
          </h2>

          {/* User Name + Offline Privacy Pill */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[17px] font-extrabold text-white">
                {(userName || 'K').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#7C7C78]">{t.settings.userNameLabel}</p>
                <p className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t.settings.offlineBadge}
                </p>
              </div>
            </div>
            <form onSubmit={handleSaveName} className="mt-3 flex gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="min-h-[44px] flex-1 rounded-2xl bg-[#EFEFE9] px-3.5 text-[15px] font-bold text-[#111111] outline-none focus:ring-2 focus:ring-[#111111]/15"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-2xl bg-[#111111] px-4 text-[14px] font-bold text-white"
              >
                {t.settings.userNameSave}
              </button>
            </form>
          </div>

          {/* Multi-Profile Manager Card */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
                  <Layers className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[16px] font-bold text-[#111111]">
                    {t.settings.profilesCardTitle}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[#6C6C68]">
                    {t.settings.profilesCardDesc}
                  </p>
                </div>
              </div>
              <HelpHint helpKey="workspaces" lang={language} compact />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {workspaces.map((ws) => (
                <span
                  key={ws.id}
                  className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                    ws.id === activeWorkspace.id
                      ? 'bg-[#111111] text-white'
                      : 'bg-[#EFEFE9] text-[#4E4E4A]'
                  }`}
                >
                  {ws.name}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenWorkspaces}
              className="mt-3.5 flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#111111] text-[14px] font-bold text-white transition active:scale-[0.98]"
            >
              {t.settings.manageProfilesBtn}
            </button>
          </div>

          {/* 1-Tap Language Toggle */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <p className="text-[16px] font-bold text-[#111111]">{t.settings.languageTitle}</p>
            <p className="mt-0.5 text-[13px] text-[#7C7C78]">{t.settings.languageDesc}</p>
            <div className="mt-3">
              <SegmentedPill
                layoutId="settings-lang-pill"
                value={language}
                onChange={(val) => void setLanguage(val)}
                options={[
                  { value: 'bn', label: 'বাংলা (সহজ)' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </div>
          </div>

          {/* Optional 4-Digit App PIN Lock Card */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[16px] font-bold text-[#111111]">{t.settings.pinTitle}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        hasPinLock
                          ? 'bg-emerald-500/15 text-emerald-700'
                          : 'bg-[#111111]/8 text-[#6C6C68]'
                      }`}
                    >
                      {hasPinLock ? t.settings.pinOnBadge : t.settings.pinOffBadge}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[#6C6C68]">
                    {hasPinLock ? t.settings.pinDescOn : t.settings.pinDescOff}
                  </p>
                </div>
              </div>
              <HelpHint helpKey="pinLock" lang={language} compact />
            </div>

            {!pinFormOpen ? (
              <div className="mt-3.5 flex flex-wrap gap-2">
                {!hasPinLock ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPinFormOpen(true);
                      setPinError(null);
                    }}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#111111] px-4 text-[14px] font-bold text-white"
                  >
                    <Lock className="h-4 w-4 text-[#FF4D1C]" />
                    {t.settings.pinSetBtn}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={lockNow}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#111111] px-3 text-[13px] font-bold text-white"
                    >
                      <Lock className="h-3.5 w-3.5 text-[#FF4D1C]" />
                      {t.settings.pinLockNowBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPinFormOpen(true);
                        setPinError(null);
                      }}
                      className="min-h-[42px] rounded-2xl bg-[#EFEFE9] px-3.5 text-[13px] font-bold text-[#111111]"
                    >
                      {t.settings.pinChangeBtn}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await disablePin();
                        showToast(t.settings.pinDisabledToast);
                      }}
                      className="min-h-[42px] rounded-2xl bg-[#FF4D1C]/12 px-3.5 text-[13px] font-bold text-[#C73008]"
                    >
                      {t.settings.pinDisableBtn}
                    </button>
                  </>
                )}
              </div>
            ) : (
              <form onSubmit={handleSavePin} className="mt-3.5 space-y-2.5 border-t border-[#111111]/8 pt-3.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={t.settings.pinNewLabel}
                  className={`tabular-nums min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 outline-none focus:border-[#111111] ${
                    pinInput.length > 0
                      ? 'text-[18px] font-extrabold tracking-[0.35em]'
                      : 'text-[15px] font-medium tracking-normal'
                  }`}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={t.settings.pinConfirmLabel}
                  className={`tabular-nums min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 outline-none focus:border-[#111111] ${
                    pinConfirm.length > 0
                      ? 'text-[18px] font-extrabold tracking-[0.35em]'
                      : 'text-[15px] font-medium tracking-normal'
                  }`}
                />
                {pinError && (
                  <p className="text-[13px] font-semibold text-[#C73008]">{pinError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPinFormOpen(false);
                      setPinInput('');
                      setPinConfirm('');
                    }}
                    className="min-h-[44px] flex-1 rounded-full bg-[#EFEFE9] text-[14px] font-bold text-[#4E4E4A]"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="liquid-glass-dark min-h-[44px] flex-1 rounded-full text-[14px] font-bold text-white"
                  >
                    {t.settings.pinSaveBtn}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Monthly Budget Planner Card */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[16px] font-bold text-[#111111]">{t.settings.budgetTitle}</p>
                <p className="mt-0.5 text-[13px] text-[#7C7C78]">{t.settings.budgetDesc}</p>
              </div>
              <HelpHint helpKey="budgetGauge" lang={language} compact />
            </div>
            <form onSubmit={handleSaveBudget} className="mt-3 flex gap-2">
              <div className="flex flex-1 items-center rounded-2xl bg-[#EFEFE9] px-3.5">
                <span className="text-[18px] font-bold text-[#8E8E8A]">৳</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={budgetStr}
                  onChange={(e) => setBudgetStr(e.target.value)}
                  className="tabular-nums min-h-[48px] w-full bg-transparent px-2 text-[18px] font-bold text-[#111111] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingBudget}
                className="min-h-[48px] rounded-2xl bg-[#111111] px-5 text-[15px] font-bold text-white transition active:scale-95 disabled:opacity-50"
              >
                {t.settings.budgetSave}
              </button>
            </form>
            <button
              type="button"
              onClick={onOpenBudgetPlan}
              className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#EFEFE9] text-[14px] font-bold text-[#111111] transition hover:bg-[#E4E4DC] active:scale-[0.98]"
            >
              {t.settings.openBudgetPlan}
            </button>
          </div>

          {/* 1-Tap Monthly Fixed Bills Card */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
                  <CalendarClock className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[16px] font-bold text-[#111111]">
                    {t.settings.billsTitle} ({recurringBills.length})
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[#6C6C68]">
                    {t.settings.billsDesc}
                  </p>
                </div>
              </div>
              <HelpHint helpKey="fixedBills" lang={language} compact />
            </div>
            <button
              type="button"
              onClick={onOpenFixedBills}
              className="mt-3.5 flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#111111] text-[14px] font-bold text-white transition active:scale-[0.98]"
            >
              {t.settings.openBillsBtn}
            </button>
          </div>

          {/* All-Platform Installable PWA Card */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
                <Smartphone className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-bold text-[#111111]">{t.settings.installTitle}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[#6C6C68]">
                  {t.settings.installReadyDesc}
                </p>
              </div>
            </div>
            <div className="mt-3.5 space-y-2.5">
              {isStandalone ? (
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/14 px-4 py-2 text-[14px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {t.settings.installInstalled}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onTriggerInstall}
                    className="liquid-glass-signal flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-white transition active:scale-95"
                  >
                    <Download className="h-4 w-4" />
                    {t.settings.installBtn}
                  </button>
                  {!canInstallPwa && (
                    <InlineHint>
                      {isIosDevice ? t.settings.installIosSteps : t.settings.installGenericSteps}
                    </InlineHint>
                  )}
                </>
              )}
            </div>
          </div>

          {/* PDF, Excel, CSV, JSON Backup & Restore Card */}
          <div className="liquid-glass-card rounded-[26px] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[16px] font-bold text-[#111111]">{t.settings.backupTitle}</p>
              <HelpHint helpKey="backupRestore" lang={language} compact />
            </div>
            <p className="mt-0.5 text-[13px] leading-relaxed text-[#6C6C68]">
              {t.settings.backupDesc}
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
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
                className="liquid-glass-signal flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-[14px] font-bold text-white transition active:scale-95"
              >
                <FileText className="h-4 w-4" />
                {t.settings.exportPdf}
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
                    language === 'bn'
                      ? 'এক্সেল (.xlsx) ডাউনলোড হয়েছে'
                      : 'Excel (.xlsx) downloaded'
                  );
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#111111] px-3 text-[14px] font-bold text-white transition active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#FF4D1C]" />
                {t.settings.exportExcel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const { exportTransactionsCsv } = await import('@/lib/export');
                  exportTransactionsCsv({
                    userName,
                    workspace: activeWorkspace,
                    wallets,
                    categories,
                    transactions,
                    dues,
                    duePayments,
                    language,
                  });
                  showToast(language === 'bn' ? 'CSV ডাউনলোড হয়েছে' : 'CSV downloaded');
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#EFEFE9] px-3 text-[14px] font-bold text-[#111111] transition active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#6C6C68]" />
                {t.settings.exportCsv}
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadJsonBackup()}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#EFEFE9] px-3 text-[14px] font-bold text-[#111111] transition active:scale-95"
              >
                <FileJson className="h-4 w-4 text-[#FF4D1C]" />
                {t.settings.exportJson}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleBackupFilePick}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-2.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#111111]/12 bg-white px-3 text-[14px] font-bold text-[#111111] transition hover:bg-[#EFEFE9]/60 active:scale-95"
            >
              <Upload className="h-4 w-4 text-[#FF4D1C]" />
              {t.settings.restoreJson}
            </button>
          </div>

          {/* Easy Feature Guide Accordion */}
          <div className="liquid-glass-card overflow-hidden rounded-[26px]">
            <button
              type="button"
              onClick={() => setGuideOpen((o) => !o)}
              className="flex min-h-[66px] w-full items-center justify-between gap-3 p-5 text-left"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[16px] font-bold text-[#111111]">{t.settings.guideTitle}</p>
                  <p className="text-[13px] text-[#6C6C68]">{t.settings.guideSubtitle}</p>
                </div>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-[#6C6C68] transition-transform ${
                  guideOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {guideOpen && (
              <div className="space-y-3 border-t border-[#111111]/8 px-5 pt-4 pb-5">
                {t.guideItems.map((g) => (
                  <div key={g.title} className="rounded-2xl bg-[#EFEFE9]/85 p-3.5">
                    <p className="text-[15px] font-bold text-[#111111]">{g.title}</p>
                    <p className="mt-1 text-[14px] leading-relaxed text-[#4E4E4A]">{g.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Factory Reset Card */}
          <div className="liquid-glass-card rounded-[26px] border border-[#FF4D1C]/20 p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-bold text-[#111111]">
                  {t.settings.factoryResetTitle}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[#6C6C68]">
                  {t.settings.factoryResetDesc}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setResetMode('entries_only');
                setResetConfirmText('');
                setResetOpen(true);
              }}
              className="mt-3.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF4D1C]/12 px-4 text-[14px] font-bold text-[#C73008] transition hover:bg-[#FF4D1C]/18 active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
              {t.settings.factoryResetBtn}
            </button>
          </div>

          {/* Official Premium ABM IT Company Branding & Contact Card */}
          <div className="card-finish-obsidian rounded-[28px] p-6 text-white">
            <div className="flex items-center justify-between gap-2">
              <BrandWordmark lang={language} size="sm" dark />
              <span className="rounded-full bg-[#FF4D1C] px-3 py-1 text-[11px] font-extrabold tracking-wide text-white">
                {APP_CONFIG.company.name}
              </span>
            </div>
            <p className="mt-2.5 text-[15px] font-bold text-white">{t.settings.aboutTitle}</p>
            <p className="mt-0.5 text-[13px] text-white/65">{t.settings.aboutSubtitle}</p>
            <p className="mt-3 rounded-2xl bg-white/8 px-3.5 py-2.5 text-[13px] leading-relaxed text-white/80">
              {t.settings.aboutCta}
            </p>

            {/* Visible Contact Details */}
            <div className="mt-3.5 space-y-1.5 text-[13px] text-white/85">
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#FF4D1C]" />
                <span className="tabular-nums font-bold">{APP_CONFIG.company.phoneDisplay}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#FF4D1C]" />
                <span className="font-semibold">{APP_CONFIG.company.email}</span>
              </div>
            </div>

            {/* 1-Tap Action Buttons: Call, WhatsApp, Email, Copy */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a
                href={`tel:${APP_CONFIG.company.phoneRaw}`}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-white/12 px-3 text-[13px] font-bold text-white transition hover:bg-white/20"
              >
                <Phone className="h-3.5 w-3.5 text-[#FF4D1C]" />
                {t.settings.aboutCall}
              </a>
              <a
                href={APP_CONFIG.company.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-[#FF4D1C] px-3 text-[13px] font-bold text-white transition hover:brightness-110"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {t.settings.aboutWhatsapp}
              </a>
              <a
                href={`mailto:${APP_CONFIG.company.email}?subject=Khata%20Offline%20Inquiry`}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-white/12 px-3 text-[13px] font-bold text-white transition hover:bg-white/20"
              >
                <Mail className="h-3.5 w-3.5 text-[#FF4D1C]" />
                {t.settings.aboutEmail}
              </a>
              <button
                type="button"
                onClick={() => void handleCopyAbmContact()}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-white/12 px-3 text-[13px] font-bold text-white transition hover:bg-white/20"
              >
                <Copy className="h-3.5 w-3.5 text-[#FF4D1C]" />
                {t.settings.aboutCopy}
              </button>
            </div>

            <p className="mt-4 border-t border-white/10 pt-3 text-[11px] font-medium text-white/50">
              v{APP_CONFIG.version} · {APP_CONFIG.company.copyright}
            </p>
          </div>
        </section>
      </div>

      {/* Settle Due Bottom Sheet */}
      <BottomSheet
        open={Boolean(settlingDue)}
        onClose={() => setSettlingDue(null)}
        title={t.dues.settleTitle}
        headerRight={<HelpHint helpKey="settle" lang={language} />}
      >
        {settlingDue && (
          <form onSubmit={handleConfirmSettle} className="space-y-4">
            <div className="rounded-2xl bg-[#EFEFE9] p-4">
              <p className="text-[16px] font-extrabold text-[#111111]">
                {settlingDue.person_name}
              </p>
              <p className="tabular-nums mt-0.5 text-[14px] text-[#5E5E5A]">
                {t.dues.totalRemaining}:{' '}
                <strong>
                  {formatMoney(roundMoney(settlingDue.total_amount - settlingDue.paid_amount))}
                </strong>
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[14px] font-semibold text-[#111111]">
                  {t.dues.settleAmount}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSettleAmountStr(
                      String(roundMoney(settlingDue.total_amount - settlingDue.paid_amount))
                    )
                  }
                  className="text-[13px] font-bold text-[#FF4D1C]"
                >
                  {t.dues.settleFullBtn}
                </button>
              </div>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={settleAmountStr}
                onChange={(e) => setSettleAmountStr(e.target.value)}
                className="tabular-nums min-h-[52px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[22px] font-extrabold text-[#111111] outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
                {t.dues.settleWallet}
              </label>
              <select
                value={settleWalletId}
                onChange={(e) => setSettleWalletId(e.target.value)}
                className="h-[50px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 py-0 text-[15px] font-semibold text-[#111111] outline-none"
              >
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatMoney(w.current_balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#111111]">
                  {t.entry.noteLabel}
                </label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  className="min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-white px-3.5 text-[15px] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#111111]">
                  {t.entry.dateLabel}
                </label>
                <input
                  type="date"
                  value={settleDateStr}
                  onChange={(e) => setSettleDateStr(e.target.value)}
                  className="min-h-[46px] w-full rounded-2xl border border-[#111111]/12 bg-white px-3.5 text-[14px] font-semibold outline-none"
                />
              </div>
            </div>

            {settleError && (
              <div className="rounded-2xl bg-[#FF4D1C]/12 px-4 py-3 text-[14px] font-medium text-[#B82C06]">
                {settleError}
              </div>
            )}

            <button
              type="submit"
              disabled={settleSubmitting}
              className="liquid-glass-dark flex min-h-[54px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white disabled:opacity-50"
            >
              {settleSubmitting ? t.entry.saving : t.dues.settleSave}
            </button>
          </form>
        )}
      </BottomSheet>

      {/* Restore JSON Backup Confirmation Sheet */}
      <BottomSheet
        open={Boolean(pendingRestore)}
        onClose={() => !restoring && setPendingRestore(null)}
        title={t.settings.restoreTitle}
      >
        {pendingRestore && (
          <div className="space-y-4">
            <InlineHint>{t.settings.restoreHint}</InlineHint>
            <div className="space-y-2 rounded-2xl bg-[#EFEFE9] p-4 text-[14px]">
              <p className="truncate font-bold text-[#111111]">{pendingRestore.filename}</p>
              {pendingRestore.exportedAt && (
                <p className="text-[12px] text-[#6C6C68]">
                  {formatShortDateTime(pendingRestore.exportedAt, language)}
                </p>
              )}
              <div className="grid grid-cols-4 gap-2 pt-2 text-center">
                <div className="rounded-xl bg-white p-2">
                  <p className="tabular-nums text-[17px] font-extrabold text-[#111111]">
                    {pendingRestore.counts.workspaces}
                  </p>
                  <p className="text-[11.5px] font-semibold leading-normal text-[#6C6C68]">
                    {language === 'bn' ? 'প্রোফাইল' : 'Profiles'}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-2">
                  <p className="tabular-nums text-[17px] font-extrabold text-[#111111]">
                    {pendingRestore.counts.wallets}
                  </p>
                  <p className="text-[11.5px] font-semibold leading-normal text-[#6C6C68]">
                    {language === 'bn' ? 'কার্ড' : 'Wallets'}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-2">
                  <p className="tabular-nums text-[17px] font-extrabold text-[#111111]">
                    {pendingRestore.counts.transactions}
                  </p>
                  <p className="text-[11.5px] font-semibold leading-normal text-[#6C6C68]">
                    {language === 'bn' ? 'হিসাব' : 'Entries'}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-2">
                  <p className="tabular-nums text-[17px] font-extrabold text-[#111111]">
                    {pendingRestore.counts.dues}
                  </p>
                  <p className="text-[11.5px] font-semibold leading-normal text-[#6C6C68]">
                    {language === 'bn' ? 'ধার' : 'Dues'}
                  </p>
                </div>
              </div>
            </div>

            {restoreError && (
              <div className="rounded-2xl bg-[#FF4D1C]/12 px-4 py-3 text-[14px] font-medium text-[#B82C06]">
                {restoreError}
              </div>
            )}

            <button
              type="button"
              disabled={restoring}
              onClick={() => void handleConfirmRestore()}
              className="liquid-glass-dark flex min-h-[54px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white disabled:opacity-50"
            >
              {restoring ? t.settings.restoring : t.settings.restoreConfirmBtn}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Factory Reset Confirmation Sheet */}
      <BottomSheet
        open={resetOpen}
        onClose={() => !resetting && setResetOpen(false)}
        title={t.settings.factoryResetTitle}
      >
        <form onSubmit={handleConfirmFactoryReset} className="space-y-4">
          <button
            type="button"
            onClick={() => void handleDownloadJsonBackup()}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#111111]/15 bg-[#EFEFE9] px-4 text-[14px] font-bold text-[#111111]"
          >
            <Download className="h-4 w-4 text-[#FF4D1C]" />
            {t.settings.resetBackupFirstBtn}
          </button>

          <div className="space-y-2.5">
            {(
              [
                {
                  id: 'entries_only' as const,
                  title: t.settings.resetModeTxOnly,
                  desc: t.settings.resetModeTxOnlyDesc,
                },
                {
                  id: 'full_wipe' as const,
                  title: t.settings.resetModeFull,
                  desc: t.settings.resetModeFullDesc,
                },
              ] as const
            ).map((opt) => {
              const active = resetMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setResetMode(opt.id)}
                  className={`block w-full rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-[#FF4D1C] bg-[#FF4D1C]/8'
                      : 'border-[#111111]/10 bg-white'
                  }`}
                >
                  <p className="text-[15px] font-bold text-[#111111]">{opt.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#5E5E5A]">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          <div>
            <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
              {t.settings.resetTypePrompt}
            </label>
            <input
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET"
              className="min-h-[50px] w-full rounded-2xl border border-[#111111]/15 bg-white px-4 text-[16px] font-bold tracking-wider uppercase outline-none focus:border-[#FF4D1C]"
            />
          </div>

          <button
            type="submit"
            disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
            className="liquid-glass-signal flex min-h-[54px] w-full items-center justify-center rounded-full text-[16px] font-bold text-white disabled:opacity-40"
          >
            {resetting ? t.settings.resetting : t.settings.resetConfirmBtn}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
