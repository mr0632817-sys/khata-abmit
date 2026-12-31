import { lazy, startTransition, Suspense, useCallback, useEffect, useState } from 'react';
import { APP_CONFIG } from '@/config/app';
import { getCopy } from '@/config/i18n';
import { AppProvider, useApp } from '@/context/AppContext';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceSheet } from '@/components/workspace/WorkspaceSheet';
import { AbmItBadge } from '@/components/ui/BrandMark';
import { HomePage } from '@/pages/HomePage';
import type { AppTab, DueDirection, QuickEntryMode, Transaction } from '@/types/database';

const loadWelcomeSetupPage = () =>
  import('@/pages/WelcomeSetupPage').then((m) => ({ default: m.WelcomeSetupPage }));
const loadPinLockScreen = () =>
  import('@/components/auth/PinLockScreen').then((m) => ({ default: m.PinLockScreen }));
const loadActivityPage = () =>
  import('@/pages/ActivityPage').then((m) => ({ default: m.ActivityPage }));
const loadCardsPage = () =>
  import('@/pages/CardsPage').then((m) => ({ default: m.CardsPage }));
const loadDuesSettingsPage = () =>
  import('@/pages/DuesSettingsPage').then((m) => ({ default: m.DuesSettingsPage }));
const loadQuickEntrySheet = () =>
  import('@/components/entry/QuickEntrySheet').then((m) => ({ default: m.QuickEntrySheet }));
const loadWalletModal = () =>
  import('@/components/wallet/WalletModal').then((m) => ({ default: m.WalletModal }));
const loadBudgetPlanSheet = () =>
  import('@/components/budget/BudgetPlanSheet').then((m) => ({ default: m.BudgetPlanSheet }));
const loadRecurringBillsSheet = () =>
  import('@/components/bills/RecurringBillsSheet').then((m) => ({ default: m.RecurringBillsSheet }));
const loadInstallAppModal = () =>
  import('@/components/ui/InstallAppModal').then((m) => ({ default: m.InstallAppModal }));

const WelcomeSetupPage = lazy(loadWelcomeSetupPage);
const PinLockScreen = lazy(loadPinLockScreen);
const ActivityPage = lazy(loadActivityPage);
const CardsPage = lazy(loadCardsPage);
const DuesSettingsPage = lazy(loadDuesSettingsPage);
const QuickEntrySheet = lazy(loadQuickEntrySheet);
const WalletModal = lazy(loadWalletModal);
const BudgetPlanSheet = lazy(loadBudgetPlanSheet);
const RecurringBillsSheet = lazy(loadRecurringBillsSheet);
const InstallAppModal = lazy(loadInstallAppModal);

function TabFallback() {
  return (
    <div className="space-y-4 py-2">
      <div className="h-10 w-44 animate-pulse rounded-2xl bg-[#111111]/8" />
      <div className="h-44 w-full animate-pulse rounded-[28px] bg-white/70" />
      <div className="h-36 w-full animate-pulse rounded-[28px] bg-white/70" />
    </div>
  );
}

function KhataOfflineApp() {
  const {
    vaultLoading,
    onboardingDone,
    isLocked,
    language,
    canInstallPwa,
    triggerInstallPwa,
    showToast,
  } = useApp();
  const t = getCopy(language);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [duesDirection, setDuesDirection] = useState<DueDirection>('pabo');
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [quickEntryMounted, setQuickEntryMounted] = useState(false);
  const [quickEntryMode, setQuickEntryMode] = useState<QuickEntryMode>('expense');
  const [quickEntryWalletId, setQuickEntryWalletId] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [newWalletOpen, setNewWalletOpen] = useState(false);
  const [newWalletMounted, setNewWalletMounted] = useState(false);
  const [budgetPlanOpen, setBudgetPlanOpen] = useState(false);
  const [budgetPlanMounted, setBudgetPlanMounted] = useState(false);
  const [fixedBillsOpen, setFixedBillsOpen] = useState(false);
  const [fixedBillsMounted, setFixedBillsMounted] = useState(false);
  const [workspacesOpen, setWorkspacesOpen] = useState(false);
  const [workspacesMounted, setWorkspacesMounted] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installModalMounted, setInstallModalMounted] = useState(false);

  // Always land cleanly on Home after fresh onboarding or JSON backup restore
  useEffect(() => {
    if (onboardingDone) {
      setActiveTab('home');
    }
  }, [onboardingDone]);

  // Silently preload sibling tabs & quick sheets on idle for 0ms instant navigation
  useEffect(() => {
    if (!onboardingDone || isLocked) return;
    const preload = () => {
      void loadActivityPage();
      void loadCardsPage();
      void loadDuesSettingsPage();
      void loadQuickEntrySheet();
      void loadWalletModal();
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      const id = ric(preload, { timeout: 1200 });
      return () => {
        const cic = (window as unknown as { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback;
        if (typeof cic === 'function') cic(id);
      };
    }
    const timer = window.setTimeout(preload, 450);
    return () => window.clearTimeout(timer);
  }, [onboardingDone, isLocked]);

  const handleOpenBudgetPlan = useCallback(() => {
    setBudgetPlanMounted(true);
    setBudgetPlanOpen(true);
  }, []);

  const handleOpenFixedBills = useCallback(() => {
    setFixedBillsMounted(true);
    setFixedBillsOpen(true);
  }, []);

  const handleTriggerInstall = useCallback(async () => {
    if (canInstallPwa) {
      const ok = await triggerInstallPwa();
      if (ok) {
        showToast(t.settings.installInstalled);
        return;
      }
    }
    setInstallModalMounted(true);
    setInstallModalOpen(true);
  }, [canInstallPwa, triggerInstallPwa, showToast, t.settings.installInstalled]);

  // Support PWA launcher shortcuts (?quick=expense or ?tab=cards)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const quickParam = params.get('quick');
    if (tabParam === 'home' || tabParam === 'activity' || tabParam === 'cards' || tabParam === 'dues') {
      setActiveTab(tabParam);
    }
    if (
      quickParam === 'expense' ||
      quickParam === 'income' ||
      quickParam === 'transfer' ||
      quickParam === 'dhar' ||
      quickParam === 'milao'
    ) {
      setQuickEntryMode(quickParam);
      setQuickEntryMounted(true);
      setQuickEntryOpen(true);
    }
  }, []);

  const handleTabChange = useCallback((next: AppTab) => {
    startTransition(() => {
      setActiveTab(next);
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleOpenQuickAdd = useCallback((mode: QuickEntryMode = 'expense', walletId?: string) => {
    setEditingTx(null);
    setQuickEntryMode(mode);
    setQuickEntryWalletId(walletId);
    setQuickEntryMounted(true);
    setQuickEntryOpen(true);
  }, []);

  const handleEditTransaction = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setQuickEntryWalletId(tx.wallet_id);
    setQuickEntryMounted(true);
    setQuickEntryOpen(true);
  }, []);

  const handleOpenNewWallet = useCallback(() => {
    setNewWalletMounted(true);
    setNewWalletOpen(true);
  }, []);

  const handleOpenWorkspaces = useCallback(() => {
    setWorkspacesMounted(true);
    setWorkspacesOpen(true);
  }, []);

  if (vaultLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#EFEFE9] px-6">
        <div className="liquid-glass-dark flex h-16 w-16 items-center justify-center gap-0.5 rounded-[22px] text-[24px] font-extrabold text-white">
          <span>K</span>
          <span className="mt-2.5 h-2.5 w-2.5 rounded-[2.5px] bg-[#FF4D1C]" />
        </div>
        <p className="mt-4 text-[15px] font-semibold text-[#6C6C68]">
          {language === 'bn' ? APP_CONFIG.nameBn : APP_CONFIG.name} · {t.common.loading}
        </p>
        <div className="mt-2">
          <AbmItBadge />
        </div>
      </div>
    );
  }

  if (!onboardingDone) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-[#EFEFE9]" />}>
        <WelcomeSetupPage />
      </Suspense>
    );
  }

  if (isLocked) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-[#EFEFE9]" />}>
        <PinLockScreen />
      </Suspense>
    );
  }

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      onOpenQuickAdd={handleOpenQuickAdd}
      onOpenWorkspaces={handleOpenWorkspaces}
      onTriggerInstall={() => void handleTriggerInstall()}
    >
      <div key={activeTab} className="tab-panel-enter">
        <Suspense fallback={<TabFallback />}>
          {activeTab === 'home' && (
            <HomePage
              onNavigate={handleTabChange}
              onOpenQuickAdd={handleOpenQuickAdd}
              onOpenDuesWithDirection={(dir) => {
                setDuesDirection(dir);
                handleTabChange('dues');
              }}
              onOpenNewWallet={handleOpenNewWallet}
              onOpenBudgetPlan={handleOpenBudgetPlan}
              onOpenFixedBills={handleOpenFixedBills}
              onOpenWorkspaces={handleOpenWorkspaces}
              onTriggerInstall={() => void handleTriggerInstall()}
            />
          )}
          {activeTab === 'activity' && (
            <ActivityPage
              onEditTransaction={handleEditTransaction}
              onOpenWorkspaces={handleOpenWorkspaces}
            />
          )}
          {activeTab === 'cards' && (
            <CardsPage
              onQuickAction={handleOpenQuickAdd}
              onEditTransaction={handleEditTransaction}
              onOpenWorkspaces={handleOpenWorkspaces}
            />
          )}
          {activeTab === 'dues' && (
            <DuesSettingsPage
              initialDirection={duesDirection}
              onOpenNewDue={() => handleOpenQuickAdd('dhar')}
              onOpenBudgetPlan={handleOpenBudgetPlan}
              onOpenFixedBills={handleOpenFixedBills}
              onOpenWorkspaces={handleOpenWorkspaces}
              onTriggerInstall={() => void handleTriggerInstall()}
            />
          )}
        </Suspense>
      </div>

      {workspacesMounted && (
        <WorkspaceSheet open={workspacesOpen} onClose={() => setWorkspacesOpen(false)} />
      )}

      {quickEntryMounted && (
        <Suspense fallback={null}>
          <QuickEntrySheet
            open={quickEntryOpen}
            onClose={() => {
              setQuickEntryOpen(false);
              setEditingTx(null);
            }}
            initialMode={quickEntryMode}
            initialWalletId={quickEntryWalletId}
            editingTransaction={editingTx}
            onRequestNewWallet={handleOpenNewWallet}
          />
        </Suspense>
      )}

      {budgetPlanMounted && (
        <Suspense fallback={null}>
          <BudgetPlanSheet open={budgetPlanOpen} onClose={() => setBudgetPlanOpen(false)} />
        </Suspense>
      )}

      {fixedBillsMounted && (
        <Suspense fallback={null}>
          <RecurringBillsSheet open={fixedBillsOpen} onClose={() => setFixedBillsOpen(false)} />
        </Suspense>
      )}

      {newWalletMounted && (
        <Suspense fallback={null}>
          <WalletModal open={newWalletOpen} onClose={() => setNewWalletOpen(false)} />
        </Suspense>
      )}

      {installModalMounted && (
        <Suspense fallback={null}>
          <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
        </Suspense>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <KhataOfflineApp />
    </AppProvider>
  );
}
