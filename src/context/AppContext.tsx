import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { APP_CONFIG } from '@/config/app';
import { getDhakaParts } from '@/lib/dates';
import { roundMoney, sumMoney } from '@/lib/money';
import {
  computeWalletsWithBalance,
  createDefaultVault,
  createPinRecord,
  createWorkspaceBundle,
  loadVault,
  makeId,
  requestPersistentStorage,
  saveVault,
  verifyPin,
  wipeVaultStorage,
} from '@/lib/storage';
import type {
  CardStyle,
  Category,
  Due,
  DueDirection,
  DuePayment,
  Language,
  OfflineVaultState,
  RecurringBill,
  Transaction,
  WalletType,
  WalletWithBalance,
  WorkspaceKind,
  WorkspaceProfile,
} from '@/types/database';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'dark' | 'error';
}

interface AppContextValue {
  vaultLoading: boolean;
  vault: OfflineVaultState;
  onboardingDone: boolean;
  userName: string;
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  completeOnboarding: (params: {
    userName: string;
    language: Language;
    initialWorkspaces?: Array<{ name: string; kind: WorkspaceKind }>;
  }) => Promise<void>;
  updateUserName: (name: string) => Promise<void>;

  // Multi-Profile Workspaces
  workspaces: WorkspaceProfile[];
  activeWorkspace: WorkspaceProfile;
  workspaceBalances: Map<string, number>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (payload: {
    name: string;
    kind: WorkspaceKind;
    monthly_budget_target?: number;
  }) => Promise<WorkspaceProfile>;
  updateWorkspace: (
    id: string,
    payload: Partial<{ name: string; kind: WorkspaceKind; monthly_budget_target: number }>
  ) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;

  // Active-workspace scoped data
  wallets: WalletWithBalance[];
  allWalletsWithBalance: WalletWithBalance[];
  categories: Category[];
  transactions: Transaction[];
  dues: Due[];
  duePayments: DuePayment[];
  recurringBills: RecurringBill[];

  // UI & Privacy helpers
  hideBalances: boolean;
  toggleHideBalances: () => void;
  showToast: (text: string, tone?: 'dark' | 'error') => void;

  // Optional 4-Digit PIN Lock
  hasPinLock: boolean;
  isLocked: boolean;
  enableOrChangePin: (pin: string) => Promise<void>;
  disablePin: () => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  lockNow: () => void;

  // Backup Reminder
  shouldShowBackupReminder: boolean;
  markBackupCompleted: () => Promise<void>;
  dismissBackupReminder: () => Promise<void>;

  // CRUD Actions (Active Workspace)
  updateMonthlyBudget: (target: number) => Promise<void>;
  createCategory: (payload: {
    name_en: string;
    name_bn: string;
    type: 'expense' | 'income';
    icon: string;
    monthly_budget?: number;
  }) => Promise<Category>;
  updateCategoryBudgets: (
    updates: Array<{ id: string; monthly_budget: number }>,
    overallMonthlyTarget?: number
  ) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  createWallet: (payload: {
    name: string;
    type: WalletType;
    card_style: CardStyle;
    opening_balance: number;
    last4?: string;
  }) => Promise<void>;
  updateWallet: (
    id: string,
    payload: Partial<{
      name: string;
      type: WalletType;
      card_style: CardStyle;
      opening_balance: number;
      last4: string | null;
      is_archived: boolean;
    }>
  ) => Promise<void>;
  deleteWallet: (id: string) => Promise<void>;
  createTransaction: (payload: {
    wallet_id: string;
    counterparty_wallet_id?: string | null;
    category_id?: string | null;
    type: 'income' | 'expense' | 'transfer' | 'fee';
    amount: number;
    fee_amount?: number;
    note?: string;
    occurred_at: string;
  }) => Promise<void>;
  updateTransaction: (
    id: string,
    payload: {
      wallet_id: string;
      counterparty_wallet_id?: string | null;
      category_id?: string | null;
      type: 'income' | 'expense' | 'transfer' | 'fee';
      amount: number;
      fee_amount?: number;
      note?: string;
      occurred_at: string;
    }
  ) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  reconcileWallet: (payload: {
    wallet_id: string;
    actual_balance: number;
    note?: string;
    occurred_at: string;
  }) => Promise<void>;
  createDue: (payload: {
    direction: DueDirection;
    person_name: string;
    total_amount: number;
    wallet_id: string | null;
    affect_wallet: boolean;
    note?: string;
    occurred_at: string;
  }) => Promise<void>;
  settleDue: (payload: {
    due_id: string;
    wallet_id: string;
    amount: number;
    note?: string;
    paid_at: string;
  }) => Promise<void>;
  undoDuePayment: (paymentId: string) => Promise<void>;
  deleteDue: (dueId: string) => Promise<void>;
  createRecurringBill: (payload: {
    name: string;
    amount: number;
    category_id: string | null;
    wallet_id: string;
    due_day: number;
    note?: string;
  }) => Promise<void>;
  payRecurringBill: (payload: {
    bill_id: string;
    wallet_id?: string;
    amount?: number;
    note?: string;
  }) => Promise<void>;
  deleteRecurringBill: (billId: string) => Promise<void>;

  // Backup Restore & Factory Reset
  restoreBackup: (nextVault: OfflineVaultState) => Promise<void>;
  factoryReset: (mode: 'entries_only' | 'full_wipe') => Promise<void>;

  // PWA Install
  canInstallPwa: boolean;
  isStandalone: boolean;
  isIosDevice: boolean;
  triggerInstallPwa: () => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);
const ToastContext = createContext<ToastMessage[]>([]);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [vaultLoading, setVaultLoading] = useState(true);
  const [vault, setVault] = useState<OfflineVaultState>(() => createDefaultVault('bn', ''));
  const vaultRef = useRef(vault);
  vaultRef.current = vault;

  const [isLocked, setIsLocked] = useState(false);
  const [hideBalances, setHideBalances] = useState<boolean>(
    () => localStorage.getItem('khata-offline-hide-balances') === '1'
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });

  const isIosDevice = useMemo(() => {
    const ua = window.navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }, []);

  const showToast = useCallback((text: string, tone: 'dark' | 'error' = 'dark') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  // Load persisted IndexedDB vault immediately at boot (don't block on storage persistence request)
  useEffect(() => {
    let active = true;
    void requestPersistentStorage();
    void (async () => {
      const loaded = await loadVault();
      if (!active) return;
      if (loaded) {
        setVault(loaded);
        vaultRef.current = loaded;
        if (loaded.settings.onboarding_done && loaded.settings.pin_hash) {
          setIsLocked(true);
        }
      } else {
        const savedLang = localStorage.getItem('khata-offline-lang');
        const initial = createDefaultVault(savedLang === 'en' ? 'en' : 'bn', '');
        setVault(initial);
        vaultRef.current = initial;
      }
      setVaultLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const language = vault.settings.language;

  useEffect(() => {
    document.documentElement.lang = language;
    document.title =
      language === 'bn'
        ? `${APP_CONFIG.nameBn} — অফলাইন হিসাব | ${APP_CONFIG.company.name}`
        : `${APP_CONFIG.name} — Offline Expense Tracker | ${APP_CONFIG.company.name}`;
    try {
      localStorage.setItem('khata-offline-lang', language);
    } catch {
      // Ignore
    }
  }, [language]);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  /** Atomic state update + IndexedDB commit helper */
  const commit = useCallback(async (updater: (prev: OfflineVaultState) => OfflineVaultState) => {
    const next = updater(vaultRef.current);
    vaultRef.current = next;
    setVault(next);
    await saveVault(next);
    return next;
  }, []);

  const workspaceMap = useMemo(
    () => new Map(vault.workspaces.map((ws) => [ws.id, ws])),
    [vault.workspaces]
  );

  const activeWorkspace = useMemo(
    () =>
      workspaceMap.get(vault.settings.active_workspace_id) ??
      vault.workspaces[0],
    [workspaceMap, vault.settings.active_workspace_id, vault.workspaces]
  );

  const allWalletsWithBalance = useMemo(
    () => computeWalletsWithBalance(vault.wallets, vault.transactions, workspaceMap),
    [vault.wallets, vault.transactions, workspaceMap]
  );

  const workspaceBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const ws of vault.workspaces) {
      const activeWsWallets = allWalletsWithBalance.filter(
        (w) => w.workspace_id === ws.id && !w.is_archived
      );
      map.set(ws.id, sumMoney(activeWsWallets.map((w) => w.current_balance)));
    }
    return map;
  }, [vault.workspaces, allWalletsWithBalance]);

  const activeWsId = activeWorkspace.id;

  const wallets = useMemo(
    () => allWalletsWithBalance.filter((w) => w.workspace_id === activeWsId),
    [allWalletsWithBalance, activeWsId]
  );

  const categories = useMemo(
    () =>
      vault.categories
        .filter((c) => c.workspace_id === activeWsId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [vault.categories, activeWsId]
  );

  const transactions = useMemo(
    () =>
      vault.transactions
        .filter((tx) => tx.workspace_id === activeWsId)
        .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()),
    [vault.transactions, activeWsId]
  );

  const dues = useMemo(
    () =>
      vault.dues
        .filter((d) => d.workspace_id === activeWsId)
        .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()),
    [vault.dues, activeWsId]
  );

  const duePayments = useMemo(
    () =>
      vault.due_payments
        .filter((p) => p.workspace_id === activeWsId)
        .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime()),
    [vault.due_payments, activeWsId]
  );

  const recurringBills = useMemo(
    () =>
      vault.recurring_bills
        .filter((b) => b.workspace_id === activeWsId)
        .sort((a, b) => a.due_day - b.due_day),
    [vault.recurring_bills, activeWsId]
  );

  // Gentle local backup reminder: show if >= 6 total transactions and no backup in 15 days
  const shouldShowBackupReminder = useMemo(() => {
    if (!vault.settings.onboarding_done) return false;
    if (vault.transactions.length < 6) return false;
    const nowMs = Date.now();
    const fifteenDaysMs = 15 * 24 * 60 * 60 * 1000;
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

    if (vault.settings.backup_reminder_dismissed_at) {
      const dismissedMs = new Date(vault.settings.backup_reminder_dismissed_at).getTime();
      if (nowMs - dismissedMs < threeDaysMs) return false;
    }
    if (!vault.settings.last_backup_at) return true;
    const lastMs = new Date(vault.settings.last_backup_at).getTime();
    return nowMs - lastMs >= fifteenDaysMs;
  }, [
    vault.settings.onboarding_done,
    vault.settings.last_backup_at,
    vault.settings.backup_reminder_dismissed_at,
    vault.transactions.length,
  ]);

  /* ---------------- Onboarding & Settings ---------------- */
  const setLanguage = useCallback(
    async (lang: Language) => {
      await commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, language: lang },
      }));
    },
    [commit]
  );

  const completeOnboarding = useCallback(
    async (params: {
      userName: string;
      language: Language;
      initialWorkspaces?: Array<{ name: string; kind: WorkspaceKind }>;
    }) => {
      const cleanName = params.userName.trim() || (params.language === 'bn' ? 'ব্যবহারকারী' : 'User');
      const wsSpecs =
        params.initialWorkspaces && params.initialWorkspaces.length > 0
          ? params.initialWorkspaces
          : [{ name: params.language === 'bn' ? 'ব্যক্তিগত' : 'Personal', kind: 'personal' as const }];

      const bundles = wsSpecs.map((spec) =>
        createWorkspaceBundle({
          name: spec.name,
          kind: spec.kind,
          language: params.language,
        })
      );

      const now = new Date().toISOString();
      const fresh: OfflineVaultState = {
        schema_version: 1,
        settings: {
          user_name: cleanName,
          language: params.language,
          onboarding_done: true,
          active_workspace_id: bundles[0].workspace.id,
          pin_hash: null,
          pin_salt: null,
          last_backup_at: null,
          backup_reminder_dismissed_at: null,
          created_at: now,
          updated_at: now,
        },
        workspaces: bundles.map((b) => b.workspace),
        wallets: bundles.flatMap((b) => b.wallets),
        categories: bundles.flatMap((b) => b.categories),
        transactions: [],
        dues: [],
        due_payments: [],
        recurring_bills: [],
      };
      vaultRef.current = fresh;
      setVault(fresh);
      await saveVault(fresh);
    },
    []
  );

  const updateUserName = useCallback(
    async (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      await commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, user_name: clean },
      }));
    },
    [commit]
  );

  /* ---------------- Multi-Profile Workspaces ---------------- */
  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      await commit((prev) => {
        if (!prev.workspaces.some((w) => w.id === workspaceId)) return prev;
        return {
          ...prev,
          settings: { ...prev.settings, active_workspace_id: workspaceId },
        };
      });
    },
    [commit]
  );

  const createWorkspace = useCallback(
    async (payload: { name: string; kind: WorkspaceKind; monthly_budget_target?: number }) => {
      const bundle = createWorkspaceBundle({
        name: payload.name,
        kind: payload.kind,
        language: vaultRef.current.settings.language,
        monthlyBudget: payload.monthly_budget_target,
      });
      await commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, active_workspace_id: bundle.workspace.id },
        workspaces: [...prev.workspaces, bundle.workspace],
        wallets: [...prev.wallets, ...bundle.wallets],
        categories: [...prev.categories, ...bundle.categories],
      }));
      return bundle.workspace;
    },
    [commit]
  );

  const updateWorkspace = useCallback(
    async (
      id: string,
      payload: Partial<{ name: string; kind: WorkspaceKind; monthly_budget_target: number }>
    ) => {
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((ws) =>
          ws.id === id
            ? {
                ...ws,
                ...payload,
                name: payload.name !== undefined ? payload.name.trim() || ws.name : ws.name,
                updated_at: now,
              }
            : ws
        ),
      }));
    },
    [commit]
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      await commit((prev) => {
        if (prev.workspaces.length <= 1) return prev;
        const remaining = prev.workspaces.filter((ws) => ws.id !== id);
        const nextActive =
          prev.settings.active_workspace_id === id
            ? remaining[0].id
            : prev.settings.active_workspace_id;
        return {
          ...prev,
          settings: { ...prev.settings, active_workspace_id: nextActive },
          workspaces: remaining,
          wallets: prev.wallets.filter((w) => w.workspace_id !== id),
          categories: prev.categories.filter((c) => c.workspace_id !== id),
          transactions: prev.transactions.filter((t) => t.workspace_id !== id),
          dues: prev.dues.filter((d) => d.workspace_id !== id),
          due_payments: prev.due_payments.filter((p) => p.workspace_id !== id),
          recurring_bills: prev.recurring_bills.filter((b) => b.workspace_id !== id),
        };
      });
    },
    [commit]
  );

  /* ---------------- Optional 4-Digit PIN Lock ---------------- */
  const enableOrChangePin = useCallback(
    async (pin: string) => {
      const { hash, salt } = await createPinRecord(pin);
      await commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, pin_hash: hash, pin_salt: salt },
      }));
      setIsLocked(false);
    },
    [commit]
  );

  const disablePin = useCallback(async () => {
    await commit((prev) => ({
      ...prev,
      settings: { ...prev.settings, pin_hash: null, pin_salt: null },
    }));
    setIsLocked(false);
  }, [commit]);

  const unlockWithPin = useCallback(async (pin: string) => {
    const { pin_salt, pin_hash } = vaultRef.current.settings;
    const ok = await verifyPin(pin, pin_salt, pin_hash);
    if (ok) setIsLocked(false);
    return ok;
  }, []);

  const lockNow = useCallback(() => {
    if (vaultRef.current.settings.pin_hash) {
      setIsLocked(true);
    }
  }, []);

  /* ---------------- Backup Reminder ---------------- */
  const markBackupCompleted = useCallback(async () => {
    const now = new Date().toISOString();
    await commit((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        last_backup_at: now,
        backup_reminder_dismissed_at: null,
      },
    }));
  }, [commit]);

  const dismissBackupReminder = useCallback(async () => {
    const now = new Date().toISOString();
    await commit((prev) => ({
      ...prev,
      settings: { ...prev.settings, backup_reminder_dismissed_at: now },
    }));
  }, [commit]);

  const toggleHideBalances = useCallback(() => {
    setHideBalances((prev) => {
      const next = !prev;
      localStorage.setItem('khata-offline-hide-balances', next ? '1' : '0');
      return next;
    });
  }, []);

  /* ---------------- Budget & Categories ---------------- */
  const updateMonthlyBudget = useCallback(
    async (target: number) => {
      await updateWorkspace(activeWsId, { monthly_budget_target: Math.max(0, roundMoney(target)) });
    },
    [activeWsId, updateWorkspace]
  );

  const createCategory = useCallback(
    async (payload: {
      name_en: string;
      name_bn: string;
      type: 'expense' | 'income';
      icon: string;
      monthly_budget?: number;
    }) => {
      const now = new Date().toISOString();
      const cat: Category = {
        id: makeId(),
        workspace_id: activeWsId,
        name_en: payload.name_en.trim(),
        name_bn: payload.name_bn.trim(),
        type: payload.type,
        icon: payload.icon || 'Tag',
        sort_order: categories.length + 1,
        is_system: false,
        monthly_budget: Math.max(0, roundMoney(payload.monthly_budget ?? 0)),
        created_at: now,
      };
      await commit((prev) => ({
        ...prev,
        categories: [...prev.categories, cat],
      }));
      return cat;
    },
    [activeWsId, categories.length, commit]
  );

  const updateCategoryBudgets = useCallback(
    async (updates: Array<{ id: string; monthly_budget: number }>, overallMonthlyTarget?: number) => {
      const updateMap = new Map(updates.map((u) => [u.id, Math.max(0, roundMoney(u.monthly_budget))]));
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          updateMap.has(c.id) ? { ...c, monthly_budget: updateMap.get(c.id)! } : c
        ),
        workspaces:
          overallMonthlyTarget !== undefined
            ? prev.workspaces.map((ws) =>
                ws.id === activeWsId
                  ? {
                      ...ws,
                      monthly_budget_target: Math.max(0, roundMoney(overallMonthlyTarget)),
                      updated_at: now,
                    }
                  : ws
              )
            : prev.workspaces,
      }));
    },
    [activeWsId, commit]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await commit((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
        transactions: prev.transactions.map((t) =>
          t.category_id === id ? { ...t, category_id: null } : t
        ),
        recurring_bills: prev.recurring_bills.map((b) =>
          b.category_id === id ? { ...b, category_id: null } : b
        ),
      }));
    },
    [commit]
  );

  /* ---------------- Wallets ---------------- */
  const createWallet = useCallback(
    async (payload: {
      name: string;
      type: WalletType;
      card_style: CardStyle;
      opening_balance: number;
      last4?: string;
    }) => {
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        wallets: [
          ...prev.wallets,
          {
            id: makeId(),
            workspace_id: activeWsId,
            name: payload.name.trim(),
            type: payload.type,
            card_style: payload.card_style,
            opening_balance: roundMoney(payload.opening_balance),
            last4: payload.last4?.trim() || null,
            is_archived: false,
            sort_order: wallets.length,
            created_at: now,
            updated_at: now,
          },
        ],
      }));
    },
    [activeWsId, wallets.length, commit]
  );

  const updateWallet = useCallback(
    async (
      id: string,
      payload: Partial<{
        name: string;
        type: WalletType;
        card_style: CardStyle;
        opening_balance: number;
        last4: string | null;
        is_archived: boolean;
      }>
    ) => {
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.id === id
            ? {
                ...w,
                ...payload,
                opening_balance:
                  payload.opening_balance !== undefined
                    ? roundMoney(payload.opening_balance)
                    : w.opening_balance,
                updated_at: now,
              }
            : w
        ),
      }));
    },
    [commit]
  );

  const deleteWallet = useCallback(
    async (id: string) => {
      await commit((prev) => ({
        ...prev,
        wallets: prev.wallets.filter((w) => w.id !== id),
        transactions: prev.transactions.filter(
          (tx) => tx.wallet_id !== id && tx.counterparty_wallet_id !== id
        ),
        dues: prev.dues.map((d) => (d.wallet_id === id ? { ...d, wallet_id: null } : d)),
        recurring_bills: prev.recurring_bills.filter((b) => b.wallet_id !== id),
      }));
    },
    [commit]
  );

  /* ---------------- Transactions & Reconcile (Milao) ---------------- */
  const createTransaction = useCallback(
    async (payload: {
      wallet_id: string;
      counterparty_wallet_id?: string | null;
      category_id?: string | null;
      type: 'income' | 'expense' | 'transfer' | 'fee';
      amount: number;
      fee_amount?: number;
      note?: string;
      occurred_at: string;
    }) => {
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        transactions: [
          {
            id: makeId(),
            workspace_id: activeWsId,
            wallet_id: payload.wallet_id,
            counterparty_wallet_id: payload.counterparty_wallet_id ?? null,
            category_id: payload.category_id ?? null,
            due_id: null,
            due_payment_id: null,
            type: payload.type,
            amount: roundMoney(payload.amount),
            fee_amount: roundMoney(payload.fee_amount ?? 0),
            note: payload.note?.trim() || null,
            occurred_at: payload.occurred_at,
            created_at: now,
          },
          ...prev.transactions,
        ],
      }));
    },
    [activeWsId, commit]
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      payload: {
        wallet_id: string;
        counterparty_wallet_id?: string | null;
        category_id?: string | null;
        type: 'income' | 'expense' | 'transfer' | 'fee';
        amount: number;
        fee_amount?: number;
        note?: string;
        occurred_at: string;
      }
    ) => {
      await commit((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === id
            ? {
                ...tx,
                wallet_id: payload.wallet_id,
                counterparty_wallet_id: payload.counterparty_wallet_id ?? null,
                category_id: payload.category_id ?? null,
                type: payload.type,
                amount: roundMoney(payload.amount),
                fee_amount: roundMoney(payload.fee_amount ?? 0),
                note: payload.note?.trim() || null,
                occurred_at: payload.occurred_at,
              }
            : tx
        ),
      }));
    },
    [commit]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
        recurring_bills: prev.recurring_bills.map((b) =>
          b.last_paid_tx_id === id
            ? { ...b, last_paid_month: null, last_paid_tx_id: null, updated_at: now }
            : b
        ),
      }));
    },
    [commit]
  );

  const reconcileWallet = useCallback(
    async (payload: {
      wallet_id: string;
      actual_balance: number;
      note?: string;
      occurred_at: string;
    }) => {
      const targetWallet = wallets.find((w) => w.id === payload.wallet_id);
      if (!targetWallet) throw new Error('Wallet not found');
      const diff = roundMoney(payload.actual_balance - targetWallet.current_balance);
      if (diff === 0) return;
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        transactions: [
          {
            id: makeId(),
            workspace_id: activeWsId,
            wallet_id: payload.wallet_id,
            counterparty_wallet_id: null,
            category_id: null,
            due_id: null,
            due_payment_id: null,
            type: diff > 0 ? 'adjustment_in' : 'adjustment_out',
            amount: Math.abs(diff),
            fee_amount: 0,
            note:
              payload.note?.trim() ||
              (vaultRef.current.settings.language === 'bn'
                ? 'ব্যালেন্স মেলানো হয়েছে'
                : 'Balance reconciled'),
            occurred_at: payload.occurred_at,
            created_at: now,
          },
          ...prev.transactions,
        ],
      }));
    },
    [activeWsId, wallets, commit]
  );

  /* ---------------- Dues (Pabo / Dibo) + Atomic Settlement & Undo ---------------- */
  const createDue = useCallback(
    async (payload: {
      direction: DueDirection;
      person_name: string;
      total_amount: number;
      wallet_id: string | null;
      affect_wallet: boolean;
      note?: string;
      occurred_at: string;
    }) => {
      const now = new Date().toISOString();
      const dueId = makeId();
      const amt = roundMoney(payload.total_amount);

      await commit((prev) => {
        const nextDue: Due = {
          id: dueId,
          workspace_id: activeWsId,
          direction: payload.direction,
          person_name: payload.person_name.trim(),
          total_amount: amt,
          paid_amount: 0,
          wallet_id: payload.affect_wallet ? payload.wallet_id : null,
          note: payload.note?.trim() || null,
          status: 'open',
          occurred_at: payload.occurred_at,
          created_at: now,
          updated_at: now,
        };

        const extraTx: Transaction[] =
          payload.affect_wallet && payload.wallet_id
            ? [
                {
                  id: makeId(),
                  workspace_id: activeWsId,
                  wallet_id: payload.wallet_id,
                  counterparty_wallet_id: null,
                  category_id: null,
                  due_id: dueId,
                  due_payment_id: null,
                  type: payload.direction === 'pabo' ? 'due_give' : 'due_take',
                  amount: amt,
                  fee_amount: 0,
                  note: `${payload.person_name.trim()}${payload.note?.trim() ? ` — ${payload.note.trim()}` : ''}`,
                  occurred_at: payload.occurred_at,
                  created_at: now,
                },
              ]
            : [];

        return {
          ...prev,
          dues: [nextDue, ...prev.dues],
          transactions: [...extraTx, ...prev.transactions],
        };
      });
    },
    [activeWsId, commit]
  );

  const settleDue = useCallback(
    async (payload: {
      due_id: string;
      wallet_id: string;
      amount: number;
      note?: string;
      paid_at: string;
    }) => {
      const now = new Date().toISOString();
      const amt = roundMoney(payload.amount);
      await commit((prev) => {
        const due = prev.dues.find((d) => d.id === payload.due_id);
        if (!due) return prev;
        const nextPaid = roundMoney(Math.min(due.total_amount, due.paid_amount + amt));
        const paymentId = makeId();

        const payment: DuePayment = {
          id: paymentId,
          workspace_id: due.workspace_id,
          due_id: due.id,
          wallet_id: payload.wallet_id,
          amount: amt,
          note: payload.note?.trim() || null,
          paid_at: payload.paid_at,
          created_at: now,
        };

        const tx: Transaction = {
          id: makeId(),
          workspace_id: due.workspace_id,
          wallet_id: payload.wallet_id,
          counterparty_wallet_id: null,
          category_id: null,
          due_id: due.id,
          due_payment_id: paymentId,
          type: due.direction === 'pabo' ? 'due_settle_in' : 'due_settle_out',
          amount: amt,
          fee_amount: 0,
          note: `${due.person_name}${payload.note?.trim() ? ` — ${payload.note.trim()}` : ''}`,
          occurred_at: payload.paid_at,
          created_at: now,
        };

        return {
          ...prev,
          dues: prev.dues.map((d) =>
            d.id === due.id
              ? {
                  ...d,
                  paid_amount: nextPaid,
                  status: nextPaid >= d.total_amount ? 'settled' : 'open',
                  updated_at: now,
                }
              : d
          ),
          due_payments: [payment, ...prev.due_payments],
          transactions: [tx, ...prev.transactions],
        };
      });
    },
    [commit]
  );

  const undoDuePayment = useCallback(
    async (paymentId: string) => {
      const now = new Date().toISOString();
      await commit((prev) => {
        const pay = prev.due_payments.find((p) => p.id === paymentId);
        if (!pay) return prev;
        return {
          ...prev,
          due_payments: prev.due_payments.filter((p) => p.id !== paymentId),
          transactions: prev.transactions.filter((tx) => tx.due_payment_id !== paymentId),
          dues: prev.dues.map((d) => {
            if (d.id !== pay.due_id) return d;
            const nextPaid = Math.max(0, roundMoney(d.paid_amount - pay.amount));
            return {
              ...d,
              paid_amount: nextPaid,
              status: nextPaid >= d.total_amount ? 'settled' : 'open',
              updated_at: now,
            };
          }),
        };
      });
    },
    [commit]
  );

  const deleteDue = useCallback(
    async (dueId: string) => {
      await commit((prev) => ({
        ...prev,
        dues: prev.dues.filter((d) => d.id !== dueId),
        due_payments: prev.due_payments.filter((p) => p.due_id !== dueId),
        transactions: prev.transactions.filter((tx) => tx.due_id !== dueId),
      }));
    },
    [commit]
  );

  /* ---------------- 1-Tap Monthly Fixed Bills ---------------- */
  const createRecurringBill = useCallback(
    async (payload: {
      name: string;
      amount: number;
      category_id: string | null;
      wallet_id: string;
      due_day: number;
      note?: string;
    }) => {
      const now = new Date().toISOString();
      await commit((prev) => ({
        ...prev,
        recurring_bills: [
          ...prev.recurring_bills,
          {
            id: makeId(),
            workspace_id: activeWsId,
            name: payload.name.trim(),
            amount: roundMoney(payload.amount),
            category_id: payload.category_id,
            wallet_id: payload.wallet_id,
            due_day: Math.max(1, Math.min(31, Math.round(payload.due_day))),
            last_paid_month: null,
            last_paid_tx_id: null,
            note: payload.note?.trim() || null,
            created_at: now,
            updated_at: now,
          },
        ],
      }));
    },
    [activeWsId, commit]
  );

  const payRecurringBill = useCallback(
    async (payload: { bill_id: string; wallet_id?: string; amount?: number; note?: string }) => {
      const now = new Date().toISOString();
      const dp = getDhakaParts();
      const monthKey = `${dp.year}-${String(dp.month).padStart(2, '0')}`;

      await commit((prev) => {
        const bill = prev.recurring_bills.find((b) => b.id === payload.bill_id);
        if (!bill) return prev;
        const txId = makeId();
        const tx: Transaction = {
          id: txId,
          workspace_id: bill.workspace_id,
          wallet_id: payload.wallet_id || bill.wallet_id,
          counterparty_wallet_id: null,
          category_id: bill.category_id,
          due_id: null,
          due_payment_id: null,
          type: 'expense',
          amount: roundMoney(payload.amount ?? bill.amount),
          fee_amount: 0,
          note: payload.note?.trim() || bill.name,
          occurred_at: now,
          created_at: now,
        };

        return {
          ...prev,
          transactions: [tx, ...prev.transactions],
          recurring_bills: prev.recurring_bills.map((b) =>
            b.id === bill.id
              ? { ...b, last_paid_month: monthKey, last_paid_tx_id: txId, updated_at: now }
              : b
          ),
        };
      });
    },
    [commit]
  );

  const deleteRecurringBill = useCallback(
    async (billId: string) => {
      await commit((prev) => ({
        ...prev,
        recurring_bills: prev.recurring_bills.filter((b) => b.id !== billId),
      }));
    },
    [commit]
  );

  /* ---------------- Restore Backup & Factory Reset ---------------- */
  const restoreBackup = useCallback(async (nextVault: OfflineVaultState) => {
    // Keep existing PIN lock untouched if user had one enabled (or clear cleanly if resetting)
    const merged: OfflineVaultState = {
      ...nextVault,
      settings: {
        ...nextVault.settings,
        pin_hash: vaultRef.current.settings.pin_hash,
        pin_salt: vaultRef.current.settings.pin_salt,
      },
    };
    vaultRef.current = merged;
    setVault(merged);
    await saveVault(merged);
  }, []);

  const factoryReset = useCallback(
    async (mode: 'entries_only' | 'full_wipe') => {
      if (mode === 'entries_only') {
        await commit((prev) => ({
          ...prev,
          wallets: prev.wallets.map((w) => ({ ...w, opening_balance: 0 })),
          transactions: [],
          dues: [],
          due_payments: [],
          recurring_bills: prev.recurring_bills.map((b) => ({
            ...b,
            last_paid_month: null,
            last_paid_tx_id: null,
          })),
        }));
      } else {
        await wipeVaultStorage();
        const fresh = createDefaultVault(vaultRef.current.settings.language, '');
        vaultRef.current = fresh;
        setVault(fresh);
        setIsLocked(false);
      }
    },
    [commit]
  );

  const triggerInstallPwa = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const value = useMemo<AppContextValue>(
    () => ({
      vaultLoading,
      vault,
      onboardingDone: vault.settings.onboarding_done,
      userName: vault.settings.user_name,
      language,
      setLanguage,
      completeOnboarding,
      updateUserName,
      workspaces: vault.workspaces,
      activeWorkspace,
      workspaceBalances,
      switchWorkspace,
      createWorkspace,
      updateWorkspace,
      deleteWorkspace,
      wallets,
      allWalletsWithBalance,
      categories,
      transactions,
      dues,
      duePayments,
      recurringBills,
      hideBalances,
      toggleHideBalances,
      showToast,
      hasPinLock: Boolean(vault.settings.pin_hash),
      isLocked,
      enableOrChangePin,
      disablePin,
      unlockWithPin,
      lockNow,
      shouldShowBackupReminder,
      markBackupCompleted,
      dismissBackupReminder,
      updateMonthlyBudget,
      createCategory,
      updateCategoryBudgets,
      deleteCategory,
      createWallet,
      updateWallet,
      deleteWallet,
      createTransaction,
      updateTransaction,
      deleteTransaction,
      reconcileWallet,
      createDue,
      settleDue,
      undoDuePayment,
      deleteDue,
      createRecurringBill,
      payRecurringBill,
      deleteRecurringBill,
      restoreBackup,
      factoryReset,
      canInstallPwa: Boolean(deferredPrompt),
      isStandalone,
      isIosDevice,
      triggerInstallPwa,
    }),
    [
      vaultLoading,
      vault,
      language,
      setLanguage,
      completeOnboarding,
      updateUserName,
      activeWorkspace,
      workspaceBalances,
      switchWorkspace,
      createWorkspace,
      updateWorkspace,
      deleteWorkspace,
      wallets,
      allWalletsWithBalance,
      categories,
      transactions,
      dues,
      duePayments,
      recurringBills,
      hideBalances,
      toggleHideBalances,
      showToast,
      isLocked,
      enableOrChangePin,
      disablePin,
      unlockWithPin,
      lockNow,
      shouldShowBackupReminder,
      markBackupCompleted,
      dismissBackupReminder,
      updateMonthlyBudget,
      createCategory,
      updateCategoryBudgets,
      deleteCategory,
      createWallet,
      updateWallet,
      deleteWallet,
      createTransaction,
      updateTransaction,
      deleteTransaction,
      reconcileWallet,
      createDue,
      settleDue,
      undoDuePayment,
      deleteDue,
      createRecurringBill,
      payRecurringBill,
      deleteRecurringBill,
      restoreBackup,
      factoryReset,
      deferredPrompt,
      isStandalone,
      isIosDevice,
      triggerInstallPwa,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <ToastContext.Provider value={toasts}>{children}</ToastContext.Provider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useToasts() {
  return useContext(ToastContext);
}
