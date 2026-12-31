import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Edit3, Plus } from 'lucide-react';
import { getCopy, getWalletTypeLabel } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { getWalletIcon } from '@/lib/icons';
import { formatMoney, sumMoney } from '@/lib/money';
import { AmountDisplay } from '@/components/ui/Primitives';
import { WalletCardStack } from '@/components/wallet/WalletCardStack';
import { WalletModal } from '@/components/wallet/WalletModal';
import { getWorkspaceIcon } from '@/components/workspace/WorkspaceSheet';
import type { QuickEntryMode, Transaction, WalletWithBalance } from '@/types/database';

export function CardsPage({
  onQuickAction,
  onEditTransaction,
  onOpenWorkspaces,
}: {
  onQuickAction: (mode: QuickEntryMode, walletId?: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenWorkspaces: () => void;
}) {
  const { language, wallets, workspaces, activeWorkspace, switchWorkspace, hideBalances } =
    useApp();
  const t = getCopy(language);

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletWithBalance | null>(null);

  const activeWallets = useMemo(() => wallets.filter((w) => !w.is_archived), [wallets]);
  const totalBalance = useMemo(
    () => sumMoney(activeWallets.map((w) => w.current_balance)),
    [activeWallets]
  );
  const positiveSum = useMemo(
    () => sumMoney(activeWallets.map((w) => Math.max(0, w.current_balance))),
    [activeWallets]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111111] lg:text-[36px]">
            {t.cards.headingTop}{' '}
            <span className="text-[#8E8E8A]">{t.cards.headingBottom}</span>
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5E5E5A]">{t.cards.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingWallet(null);
            setWalletModalOpen(true);
          }}
          className="liquid-glass-dark hidden min-h-[44px] items-center gap-2 rounded-full px-5 text-[14px] font-bold text-white transition hover:opacity-95 active:scale-95 xl:inline-flex"
        >
          <Plus className="h-4 w-4 text-[#FF4D1C]" />
          {t.cards.addNewCard}
        </button>
      </div>

      {/* Multi-Profile Quick Switcher Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {workspaces.map((ws) => {
          const Icon = getWorkspaceIcon(ws.kind);
          const active = ws.id === activeWorkspace.id;
          return (
            <button
              key={ws.id}
              type="button"
              onClick={() => void switchWorkspace(ws.id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition active:scale-95 ${
                active
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'liquid-glass-pill text-[#4E4E4A] hover:text-[#111111]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#FF4D1C]' : 'text-[#7C7C78]'}`} />
              {ws.name}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenWorkspaces}
          className="liquid-glass-pill inline-flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[13px] font-bold text-[#111111] transition active:scale-95"
        >
          <Plus className="h-3.5 w-3.5 text-[#FF4D1C]" />
          {language === 'bn' ? 'প্রোফাইল' : 'Profile'}
        </button>
      </div>

      {/* Desktop 2-Column Studio Layout: Left = Proportioned Apple Wallet Deck, Right = Live Overview Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="mx-auto w-full max-w-[520px] xl:col-span-6 xl:mx-0">
          <WalletCardStack
            wallets={wallets}
            onQuickAction={(mode, walletId) => onQuickAction(mode, walletId)}
            onEditTransaction={onEditTransaction}
            onAddNewCard={() => {
              setEditingWallet(null);
              setWalletModalOpen(true);
            }}
            onEditWallet={(w) => {
              setEditingWallet(w);
              setWalletModalOpen(true);
            }}
          />
        </div>

        {/* Desktop Live Cards Overview & Quick Actions Panel */}
        <aside className="hidden space-y-4 xl:col-span-6 xl:block">
          <div className="card-finish-obsidian rounded-[30px] p-6 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-white/65">
                {activeWorkspace.name} · {t.home.totalBalance}
              </span>
              <span className="rounded-full bg-white/12 px-3 py-1 text-[12px] font-bold text-white/90">
                {activeWallets.length} {t.home.walletsCount}
              </span>
            </div>
            <div className="mt-2.5">
              <AmountDisplay
                value={totalBalance}
                hidden={hideBalances}
                showDecimals="always"
                className="text-[38px] font-extrabold leading-none"
                fractionClassName="text-white/40 font-semibold"
              />
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">
              {language === 'bn'
                ? 'বাম দিকের যেকোনো কার্ডে ক্লিক করলে ওই কার্ডের সম্পূর্ণ লেনদেন, আর্কাইভ ও বিস্তারিত হিসাব দেখতে পারবেন।'
                : 'Click any card in the deck on the left to inspect its full transaction history and archive options.'}
            </p>
          </div>

          <div className="liquid-glass-card rounded-[28px] p-5">
            <h2 className="mb-3.5 text-[16px] font-extrabold text-[#111111]">
              {language === 'bn' ? 'সব ওয়ালেটের ব্যালেন্স তালিকা' : 'Wallet Breakdown'}
            </h2>
            {activeWallets.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-[#7C7C78]">
                {t.home.noWalletsBanner}
              </p>
            ) : (
              <div className="space-y-3">
                {activeWallets.map((w) => {
                  const Icon = getWalletIcon(w.type);
                  const pct =
                    positiveSum > 0 && w.current_balance > 0
                      ? Math.round((w.current_balance / positiveSum) * 100)
                      : 0;
                  return (
                    <div
                      key={w.id}
                      className="rounded-2xl border border-[#111111]/8 bg-white p-4 transition hover:border-[#111111]/20"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFEFE9] text-[#111111]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[15px] font-extrabold leading-snug text-[#111111]">
                              {w.name}
                            </p>
                            <p className="text-[12px] text-[#7C7C78]">
                              {getWalletTypeLabel(w.type, language)}
                              {w.last4 ? ` ···· ${w.last4}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <AmountDisplay
                            value={w.current_balance}
                            hidden={hideBalances}
                            showDecimals="nonzero"
                            className="text-[17px] font-extrabold text-[#111111]"
                          />
                          <div className="mt-0.5 flex items-center justify-end gap-2.5 text-[11.5px] font-semibold">
                            <span className="inline-flex items-center gap-0.5 text-emerald-600">
                              <ArrowDownLeft className="h-3 w-3" />
                              {hideBalances
                                ? '৳••'
                                : formatMoney(w.month_in, { showDecimals: 'never' })}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[#FF4D1C]">
                              <ArrowUpRight className="h-3 w-3" />
                              {hideBalances
                                ? '৳••'
                                : formatMoney(w.month_out, { showDecimals: 'never' })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFE9]">
                        <div
                          style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                          className="h-full rounded-full bg-[#111111]"
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickAction('expense', w.id)}
                          className="min-h-[34px] rounded-full bg-[#FF4D1C] px-3.5 text-[12px] font-bold text-white transition hover:brightness-105"
                        >
                          - {t.entry.tabExpense}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAction('income', w.id)}
                          className="min-h-[34px] rounded-full bg-[#EFEFE9] px-3.5 text-[12px] font-bold text-[#111111] transition hover:bg-[#E2E2DA]"
                        >
                          + {t.entry.tabIncome}
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAction('transfer', w.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#EFEFE9] px-3.5 text-[12px] font-bold text-[#111111] transition hover:bg-[#E2E2DA]"
                        >
                          <ArrowLeftRight className="h-3 w-3 text-[#FF4D1C]" />
                          {t.entry.tabTransfer}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWallet(w);
                            setWalletModalOpen(true);
                          }}
                          className="ml-auto inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#EFEFE9] px-3 text-[12px] font-semibold text-[#555552] hover:text-[#111111]"
                        >
                          <Edit3 className="h-3 w-3" />
                          {t.cards.editCard}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      <WalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        editingWallet={editingWallet}
      />
    </div>
  );
}
