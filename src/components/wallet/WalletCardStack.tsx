import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Edit3,
  Minus,
  Plus,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { getCopy, getWalletTypeLabel } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { formatShortDateTime } from '@/lib/dates';
import { getCategoryIcon, getWalletIcon } from '@/lib/icons';
import { formatMoney } from '@/lib/money';
import { AmountDisplay } from '@/components/ui/Primitives';
import type { QuickEntryMode, Transaction, WalletWithBalance } from '@/types/database';

const SPRING_DECK = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.82,
};

export function WalletCardStack({
  wallets,
  onQuickAction,
  onEditTransaction,
  onAddNewCard,
  onEditWallet,
}: {
  wallets: WalletWithBalance[];
  onQuickAction: (mode: QuickEntryMode, walletId: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onAddNewCard: () => void;
  onEditWallet: (wallet: WalletWithBalance) => void;
}) {
  const {
    language,
    activeWorkspace,
    hideBalances,
    transactions,
    categories,
    wallets: allWallets,
    updateWallet,
    deleteTransaction,
    showToast,
  } = useApp();
  const t = getCopy(language);
  const reduceMotion = useReducedMotion();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [visibleTxCount, setVisibleTxCount] = useState(30);

  const handleSelectWallet = (walletId: string) => {
    setSelectedId(walletId);
    setVisibleTxCount(30);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseWallet = () => {
    setSelectedId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeWallets = useMemo(() => wallets.filter((w) => !w.is_archived), [wallets]);
  const archivedWallets = useMemo(() => wallets.filter((w) => w.is_archived), [wallets]);

  const selectedWallet = useMemo(
    () => activeWallets.find((w) => w.id === selectedId) ?? null,
    [activeWallets, selectedId]
  );

  const otherWallets = useMemo(
    () => activeWallets.filter((w) => w.id !== selectedId),
    [activeWallets, selectedId]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const walletMap = useMemo(() => new Map(allWallets.map((w) => [w.id, w])), [allWallets]);

  const allSelectedTransactions = useMemo(() => {
    if (!selectedWallet) return [];
    return transactions.filter(
      (tx) => tx.wallet_id === selectedWallet.id || tx.counterparty_wallet_id === selectedWallet.id
    );
  }, [transactions, selectedWallet]);

  const selectedTransactions = useMemo(
    () => allSelectedTransactions.slice(0, visibleTxCount),
    [allSelectedTransactions, visibleTxCount]
  );

  const handleArchiveToggle = async (wallet: WalletWithBalance) => {
    await updateWallet(wallet.id, { is_archived: !wallet.is_archived });
    setSelectedId(null);
    showToast(t.common.updatedToast);
  };

  return (
    <LayoutGroup id="khata-offline-wallet-deck">
      <div className="relative">
        <AnimatePresence mode="wait">
          {!selectedWallet ? (
            <motion.div
              key="deck-collapsed"
              initial={{ opacity: 0.92 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
              className="flex flex-col"
            >
              {activeWallets.length > 0 && (
                <div className="relative pt-1 pb-2">
                  {activeWallets.map((wallet, idx) => {
                    const Icon = getWalletIcon(wallet.type);
                    const isLight = wallet.card_style === 'stone';
                    const isLast = idx === activeWallets.length - 1;

                    return (
                      <motion.button
                        key={wallet.id}
                        layoutId={`wallet-card-${wallet.id}`}
                        layout="position"
                        transition={reduceMotion ? { duration: 0.01 } : SPRING_DECK}
                        whileTap={{ scale: 0.985 }}
                        type="button"
                        onClick={() => handleSelectWallet(wallet.id)}
                        style={{
                          marginTop: idx === 0 ? 0 : -114,
                          zIndex: idx + 1,
                        }}
                        className={`card-finish-${wallet.card_style} relative flex h-[192px] w-full flex-col justify-between overflow-hidden rounded-[28px] p-5 text-left will-change-transform ${
                          isLight ? 'text-[#111111]' : 'text-white'
                        } ${isLast ? '' : 'cursor-pointer'}`}
                      >
                        <div className="flex min-h-[52px] items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                                isLight
                                  ? 'bg-[#111111]/8 text-[#111111]'
                                  : 'bg-white/12 text-white backdrop-blur-md'
                              }`}
                            >
                              <Icon className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate text-[17px] font-bold tracking-tight">
                                {wallet.name}
                              </span>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    isLight
                                      ? 'bg-[#111111]/8 text-[#4E4E4A]'
                                      : 'bg-white/12 text-white/80'
                                  }`}
                                >
                                  {activeWorkspace.name}
                                </span>
                                <span
                                  className={`text-[12px] ${
                                    isLight ? 'text-[#6C6C68]' : 'text-white/55'
                                  }`}
                                >
                                  {getWalletTypeLabel(wallet.type, language)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <AmountDisplay
                              value={wallet.current_balance}
                              hidden={hideBalances}
                              showDecimals="nonzero"
                              className="text-[20px] font-extrabold"
                              fractionClassName={isLight ? 'text-[#8E8E8A]' : 'text-white/45'}
                            />
                          </div>
                        </div>

                        <div className="flex items-end justify-between">
                          <div className="space-y-0.5">
                            <p
                              className={`text-[12px] font-medium ${
                                isLight ? 'text-[#6C6C68]' : 'text-white/55'
                              }`}
                            >
                              {wallet.last4 ? `···· ${wallet.last4}` : getWalletTypeLabel(wallet.type, language)}
                            </p>
                            <div className="flex items-center gap-3 text-[12px] font-semibold">
                              <span className="text-emerald-500">
                                {hideBalances
                                  ? '+৳••'
                                  : `+${formatMoney(wallet.month_in, { showDecimals: 'never' })}`}
                              </span>
                              <span className="text-[#FF4D1C]">
                                {hideBalances
                                  ? '-৳••'
                                  : `-${formatMoney(wallet.month_out, { showDecimals: 'never' })}`}
                              </span>
                            </div>
                          </div>

                          <div className="flex -space-x-2">
                            <span className="h-5 w-5 rounded-[5px] bg-[#FF4D1C]" />
                            <span
                              className={`h-5 w-5 rounded-full ${
                                isLight ? 'bg-[#111111]' : 'bg-white/90'
                              }`}
                            />
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              <motion.button
                layout
                type="button"
                onClick={onAddNewCard}
                whileTap={{ scale: 0.985 }}
                className="liquid-glass mt-4 flex min-h-[84px] w-full items-center justify-center gap-3 rounded-[28px] border-2 border-dashed border-[#111111]/20 px-5 py-4 text-left transition hover:border-[#FF4D1C]/60"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#111111] text-white">
                  <Plus className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[16px] font-bold text-[#111111]">{t.cards.addNewCard}</p>
                  <p className="text-[13px] text-[#6C6C68]">{t.cards.addNewCardSub}</p>
                </div>
              </motion.button>

              {archivedWallets.length > 0 && (
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => setShowArchived((s) => !s)}
                    className="text-[14px] font-semibold text-[#8E8E8A] hover:text-[#111111]"
                  >
                    {t.cards.archivedSection} ({archivedWallets.length})
                  </button>
                  {showArchived && (
                    <div className="mt-3 space-y-2.5">
                      {archivedWallets.map((w) => (
                        <div
                          key={w.id}
                          className="liquid-glass-card flex items-center justify-between rounded-2xl p-4 opacity-80"
                        >
                          <div>
                            <p className="text-[15px] font-bold text-[#111111]">{w.name}</p>
                            <p className="tabular-nums text-[13px] text-[#6C6C68]">
                              {hideBalances ? '৳••••' : formatMoney(w.current_balance)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleArchiveToggle(w)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-semibold text-white"
                          >
                            <ArchiveRestore className="h-4 w-4" />
                            {t.cards.unarchiveCard}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="deck-expanded"
              initial={{ opacity: 0.96 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleCloseWallet}
                  className="liquid-glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold text-[#111111] transition active:scale-95"
                >
                  <ArrowLeft className="h-4 w-4 text-[#FF4D1C]" />
                  <span>{language === 'bn' ? 'সব কার্ডে ফিরুন' : 'All cards'}</span>
                </button>
              </div>

              {(() => {
                const Icon = getWalletIcon(selectedWallet.type);
                const isLight = selectedWallet.card_style === 'stone';
                return (
                  <motion.div
                    layoutId={`wallet-card-${selectedWallet.id}`}
                    transition={reduceMotion ? { duration: 0.01 } : SPRING_DECK}
                    className={`card-finish-${selectedWallet.card_style} relative overflow-hidden rounded-[32px] p-5 sm:p-6 ${
                      isLight ? 'text-[#111111]' : 'text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12 ${
                            isLight ? 'bg-[#111111]/8' : 'bg-white/12'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="break-words text-[19px] font-extrabold leading-snug tracking-tight sm:text-[20px]">
                            {selectedWallet.name}
                          </h2>
                          <p
                            className={`mt-0.5 text-[13px] leading-snug ${
                              isLight ? 'text-[#6C6C68]' : 'text-white/60'
                            }`}
                          >
                            {activeWorkspace.name} · {getWalletTypeLabel(selectedWallet.type, language)}
                            {selectedWallet.last4 ? ` ···· ${selectedWallet.last4}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditWallet(selectedWallet)}
                          aria-label={t.cards.editCard}
                          className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-90 ${
                            isLight
                              ? 'bg-[#111111]/8 text-[#111111]'
                              : 'bg-white/12 text-white hover:bg-white/20'
                          }`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleCloseWallet}
                          aria-label={t.common.close}
                          className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-90 ${
                            isLight
                              ? 'bg-[#111111] text-white'
                              : 'bg-white text-[#111111]'
                          }`}
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-6">
                      <AmountDisplay
                        value={selectedWallet.current_balance}
                        hidden={hideBalances}
                        showDecimals="always"
                        className="text-[38px] font-extrabold sm:text-[42px]"
                        fractionClassName={isLight ? 'text-[#8E8E8A]' : 'text-white/40'}
                      />
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div
                        className={`rounded-2xl p-3 ${
                          isLight ? 'bg-[#111111]/6' : 'bg-white/8 backdrop-blur-sm'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[12px] font-medium opacity-70">
                          <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />
                          {t.cards.monthIn}
                        </div>
                        <p className="tabular-nums mt-1 text-[17px] font-bold text-emerald-400">
                          {hideBalances ? '৳••••' : `+${formatMoney(selectedWallet.month_in)}`}
                        </p>
                      </div>
                      <div
                        className={`rounded-2xl p-3 ${
                          isLight ? 'bg-[#111111]/6' : 'bg-white/8 backdrop-blur-sm'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[12px] font-medium opacity-70">
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#FF4D1C]" />
                          {t.cards.monthOut}
                        </div>
                        <p className="tabular-nums mt-1 text-[17px] font-bold text-[#FF4D1C]">
                          {hideBalances ? '৳••••' : `-${formatMoney(selectedWallet.month_out)}`}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })()}

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="grid grid-cols-4 gap-2.5"
              >
                {[
                  { mode: 'income' as const, label: t.entry.tabIncome, icon: Plus, highlight: false },
                  { mode: 'expense' as const, label: t.entry.tabExpense, icon: Minus, highlight: true },
                  {
                    mode: 'transfer' as const,
                    label: t.entry.tabTransfer,
                    icon: ArrowLeftRight,
                    highlight: false,
                  },
                  { mode: 'milao' as const, label: t.entry.tabMilao, icon: Scale, highlight: false },
                ].map((act) => {
                  const ActIcon = act.icon;
                  return (
                    <button
                      key={act.mode}
                      type="button"
                      onClick={() => onQuickAction(act.mode, selectedWallet.id)}
                      className="liquid-glass-card flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-[22px] p-2 transition active:scale-95"
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${
                          act.highlight
                            ? 'liquid-glass-signal text-white'
                            : 'bg-[#EFEFE9] text-[#111111]'
                        }`}
                      >
                        <ActIcon className="h-4 w-4 stroke-[2.4]" />
                      </span>
                      <span className="text-[13px] font-semibold text-[#111111]">{act.label}</span>
                    </button>
                  );
                })}
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
                className="liquid-glass-card rounded-[28px] p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-[17px] font-bold text-[#111111]">
                    {t.cards.cardTransactions}
                    {allSelectedTransactions.length > 0 && (
                      <span className="ml-1.5 text-[14px] font-semibold text-[#8E8E8A]">
                        ({allSelectedTransactions.length})
                      </span>
                    )}
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleArchiveToggle(selectedWallet)}
                    className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#8E8E8A] hover:text-[#111111]"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {t.cards.archiveCard}
                  </button>
                </div>

                {selectedTransactions.length === 0 ? (
                  <p className="py-6 text-center text-[15px] text-[#8E8E8A]">
                    {t.cards.noCardTransactions}
                  </p>
                ) : (
                  <>
                    <div className="divide-y divide-[#111111]/6">
                      {selectedTransactions.map((tx) => {
                        const cat = tx.category_id ? catMap.get(tx.category_id) : null;
                        const Icon = getCategoryIcon(cat?.icon);
                        const isIncomingTransfer =
                          tx.type === 'transfer' && tx.counterparty_wallet_id === selectedWallet.id;
                        const isCredit =
                          isIncomingTransfer ||
                          ['income', 'adjustment_in', 'due_take', 'due_settle_in'].includes(tx.type);
                        const signedAmt = isCredit
                          ? tx.amount
                          : -(tx.type === 'transfer' ? tx.amount + tx.fee_amount : tx.amount);

                        const title =
                          tx.type === 'transfer'
                            ? isIncomingTransfer
                              ? `${t.activity.transferTag} ← ${walletMap.get(tx.wallet_id)?.name ?? ''}`
                              : `${t.activity.transferTag} → ${walletMap.get(tx.counterparty_wallet_id || '')?.name ?? ''}`
                            : tx.note ||
                              (cat
                                ? language === 'bn'
                                  ? cat.name_bn
                                  : cat.name_en
                                : tx.type.startsWith('adjustment')
                                  ? t.activity.reconcileTag
                                  : t.activity.dueTag);

                        return (
                          <div
                            key={tx.id}
                            className="tx-row-perf flex items-center justify-between gap-2.5 py-3"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-[14.5px] font-semibold leading-snug text-[#111111] sm:text-[15px]">
                                  {title}
                                </p>
                                <p className="mt-0.5 whitespace-nowrap text-[11.5px] text-[#8E8E8A] sm:text-[12px]">
                                  {formatShortDateTime(tx.occurred_at, language)}
                                </p>
                                {tx.type === 'transfer' && !isIncomingTransfer && tx.fee_amount > 0 && (
                                  <p className="text-[11px] font-semibold text-[#FF4D1C]">
                                    {t.activity.feeTag} {formatMoney(tx.fee_amount)}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                              <span
                                className={`tabular-nums whitespace-nowrap text-[14.5px] font-bold sm:text-[15px] ${
                                  isCredit ? 'text-emerald-600' : 'text-[#111111]'
                                }`}
                              >
                                {hideBalances
                                  ? '৳•••'
                                  : formatMoney(signedAmt, { showPlus: true })}
                              </span>
                              {!tx.due_id &&
                                (tx.type === 'expense' ||
                                  tx.type === 'income' ||
                                  tx.type === 'transfer') && (
                                  <button
                                    type="button"
                                    onClick={() => onEditTransaction(tx)}
                                    aria-label={t.common.edit}
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#111111]/8 hover:text-[#111111] sm:h-8 sm:w-8"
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
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E8E8A] hover:bg-[#FF4D1C]/10 hover:text-[#FF4D1C] sm:h-8 sm:w-8"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {allSelectedTransactions.length > visibleTxCount && (
                      <button
                        type="button"
                        onClick={() => setVisibleTxCount((c) => c + 30)}
                        className="mt-3 flex min-h-[42px] w-full items-center justify-center rounded-2xl bg-[#EFEFE9] text-[13.5px] font-bold text-[#111111] transition active:scale-[0.99]"
                      >
                        {language === 'bn'
                          ? `আরও দেখুন (${allSelectedTransactions.length - visibleTxCount})`
                          : `Show more (${allSelectedTransactions.length - visibleTxCount})`}
                      </button>
                    )}
                  </>
                )}
              </motion.div>

              {otherWallets.length > 0 && (
                <button
                  type="button"
                  onClick={handleCloseWallet}
                  className="w-full pt-2 pb-2 text-center"
                >
                  <div className="mx-auto flex max-w-[340px] flex-col items-center">
                    {otherWallets.slice(0, 3).map((w, idx) => (
                      <motion.div
                        key={w.id}
                        layoutId={`wallet-card-${w.id}`}
                        transition={reduceMotion ? { duration: 0.01 } : SPRING_DECK}
                        style={{
                          marginTop: idx === 0 ? 0 : -24,
                          width: `${92 + idx * 4}%`,
                          zIndex: idx + 1,
                        }}
                        className={`card-finish-${w.card_style} h-9 rounded-t-[20px] opacity-90`}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-[12px] font-medium text-[#8E8E8A]">
                    {t.cards.swipeHint}
                  </p>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
