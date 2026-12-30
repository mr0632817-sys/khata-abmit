import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { APP_CONFIG } from '@/config/app';
import { getCopy } from '@/config/i18n';
import { AppProvider, useApp } from '@/context/AppContext';
import { AppShell } from '@/components/layout/AppShell';
import { QuickEntrySheet } from '@/components/entry/QuickEntrySheet';
import { BudgetPlanSheet } from '@/components/budget/BudgetPlanSheet';
import { RecurringBillsSheet } from '@/components/bills/RecurringBillsSheet';
import { WalletModal } from '@/components/wallet/WalletModal';
import { WorkspaceSheet } from '@/components/workspace/WorkspaceSheet';
import { PinLockScreen } from '@/components/auth/PinLockScreen';
import { AbmItBadge } from '@/components/ui/BrandMark';
import { InstallAppModal } from '@/components/ui/InstallAppModal';
import { WelcomeSetupPage } from '@/pages/WelcomeSetupPage';
import { HomePage } from '@/pages/HomePage';
import type { AppTab, DueDirection, QuickEntryMode, Transaction } from '@/types/database';

const ActivityPage = lazy(() =>
  import('@/pages/ActivityPage').then((m) => ({ default: m.ActivityPage }))
);
const CardsPage = lazy(() =>
  import('@/pages/CardsPage').then((m) => ({ default: m.CardsPage }))
);
const DuesSettingsPage = lazy(() =>
  import('@/pages/DuesSettingsPage').then((m) => ({ default: m.DuesSettingsPage }))
);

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
  const [quickEntryMode, setQuickEntryMode] = useState<QuickEntryMode>('expense');
  const [quickEntryWalletId, setQuickEntryWalletId] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [newWalletOpen, setNewWalletOpen] = useState(false);
  const [budgetPlanOpen, setBudgetPlanOpen] = useState(false);
  const [fixedBillsOpen, setFixedBillsOpen] = useState(false);
  const [workspacesOpen, setWorkspacesOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  // Always land cleanly on Home after fresh onboarding or JSON backup restore
  useEffect(() => {
    if (onboardingDone) {
      setActiveTab('home');
    }
  }, [onboardingDone]);

  const handleTriggerInstall = async () => {
    if (canInstallPwa) {
      const ok = await triggerInstallPwa();
      if (ok) {
        showToast(t.settings.installInstalled);
        return;
      }
    }
    setInstallModalOpen(true);
  };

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
      setQuickEntryOpen(true);
    }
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
    return <WelcomeSetupPage />;
  }

  if (isLocked) {
    return <PinLockScreen />;
  }

  const handleTabChange = (next: AppTab) => {
    setActiveTab(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenQuickAdd = (mode: QuickEntryMode = 'expense', walletId?: string) => {
    setEditingTx(null);
    setQuickEntryMode(mode);
    setQuickEntryWalletId(walletId);
    setQuickEntryOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setQuickEntryWalletId(tx.wallet_id);
    setQuickEntryOpen(true);
  };

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      onOpenQuickAdd={(mode) => handleOpenQuickAdd(mode)}
      onOpenWorkspaces={() => setWorkspacesOpen(true)}
      onTriggerInstall={() => void handleTriggerInstall()}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Suspense fallback={<TabFallback />}>
            {activeTab === 'home' && (
              <HomePage
                onNavigate={handleTabChange}
                onOpenQuickAdd={(mode) => handleOpenQuickAdd(mode)}
                onOpenDuesWithDirection={(dir) => {
                  setDuesDirection(dir);
                  handleTabChange('dues');
                }}
                onOpenNewWallet={() => setNewWalletOpen(true)}
                onOpenBudgetPlan={() => setBudgetPlanOpen(true)}
                onOpenFixedBills={() => setFixedBillsOpen(true)}
                onOpenWorkspaces={() => setWorkspacesOpen(true)}
                onTriggerInstall={() => void handleTriggerInstall()}
              />
            )}
            {activeTab === 'activity' && (
              <ActivityPage
                onEditTransaction={handleEditTransaction}
                onOpenWorkspaces={() => setWorkspacesOpen(true)}
              />
            )}
            {activeTab === 'cards' && (
              <CardsPage
                onQuickAction={(mode, wid) => handleOpenQuickAdd(mode, wid)}
                onEditTransaction={handleEditTransaction}
                onOpenWorkspaces={() => setWorkspacesOpen(true)}
              />
            )}
            {activeTab === 'dues' && (
              <DuesSettingsPage
                initialDirection={duesDirection}
                onOpenNewDue={() => handleOpenQuickAdd('dhar')}
                onOpenBudgetPlan={() => setBudgetPlanOpen(true)}
                onOpenFixedBills={() => setFixedBillsOpen(true)}
                onOpenWorkspaces={() => setWorkspacesOpen(true)}
                onTriggerInstall={() => void handleTriggerInstall()}
              />
            )}
          </Suspense>
        </motion.div>
      </AnimatePresence>

      <WorkspaceSheet open={workspacesOpen} onClose={() => setWorkspacesOpen(false)} />

      <QuickEntrySheet
        open={quickEntryOpen}
        onClose={() => {
          setQuickEntryOpen(false);
          setEditingTx(null);
        }}
        initialMode={quickEntryMode}
        initialWalletId={quickEntryWalletId}
        editingTransaction={editingTx}
        onRequestNewWallet={() => setNewWalletOpen(true)}
      />

      <BudgetPlanSheet open={budgetPlanOpen} onClose={() => setBudgetPlanOpen(false)} />

      <RecurringBillsSheet open={fixedBillsOpen} onClose={() => setFixedBillsOpen(false)} />

      <WalletModal open={newWalletOpen} onClose={() => setNewWalletOpen(false)} />

      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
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
