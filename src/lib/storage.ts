import { getDhakaMonthRange } from '@/lib/dates';
import { roundMoney } from '@/lib/money';
import type {
  CardStyle,
  Category,
  Language,
  OfflineVaultState,
  Transaction,
  Wallet,
  WalletType,
  WalletWithBalance,
  WorkspaceKind,
  WorkspaceProfile,
} from '@/types/database';

const DB_NAME = 'khata_offline_abmit_v1';
const DB_VERSION = 1;
const STORE_NAME = 'vault_store';
const VAULT_KEY = 'main';
const FALLBACK_LS_KEY = 'khata-offline-vault-fallback-v1';

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Ask browser to mark our IndexedDB storage as persistent so OS/browser storage pressure
 * does not silently evict the user's offline financial ledger.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore on browsers that do not expose navigator.storage
  }
  return false;
}

/* ============================================================================
   Salted SHA-256 PIN Hashing (Web Crypto API with deterministic fallback)
   ============================================================================ */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `khata-offline::${salt}::${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for non-HTTPS dev origins without crypto.subtle
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

export async function createPinRecord(pin: string): Promise<{ hash: string; salt: string }> {
  const salt = makeId();
  const hash = await hashPin(pin, salt);
  return { hash, salt };
}

export async function verifyPin(pin: string, salt: string | null, expectedHash: string | null): Promise<boolean> {
  if (!salt || !expectedHash) return true;
  const computed = await hashPin(pin, salt);
  return computed === expectedHash;
}

/* ============================================================================
   Context-Smart Default Categories & Starter Wallets per Profile Type
   ============================================================================ */
interface CategorySeed {
  name_en: string;
  name_bn: string;
  type: 'expense' | 'income';
  icon: string;
}

const PERSONAL_CATEGORIES: CategorySeed[] = [
  { name_en: 'Groceries & Bazar', name_bn: 'বাজার ও খাবার', type: 'expense', icon: 'ShoppingBasket' },
  { name_en: 'Transport', name_bn: 'যাতায়াত', type: 'expense', icon: 'Car' },
  { name_en: 'Bills & Utilities', name_bn: 'বিল ও ইউটিলিটি', type: 'expense', icon: 'Zap' },
  { name_en: 'Home & Rent', name_bn: 'বাসা ভাড়া', type: 'expense', icon: 'Home' },
  { name_en: 'Health & Medicine', name_bn: 'চিকিৎসা ও ওষুধ', type: 'expense', icon: 'HeartPulse' },
  { name_en: 'Shopping', name_bn: 'কেনাকাটা', type: 'expense', icon: 'ShoppingBag' },
  { name_en: 'Mobile & Internet', name_bn: 'মোবাইল ও নেট', type: 'expense', icon: 'Smartphone' },
  { name_en: 'Fees & Charges', name_bn: 'ক্যাশ-আউট ফি', type: 'expense', icon: 'Percent' },
  { name_en: 'Family & Gifts', name_bn: 'পরিবার ও উপহার', type: 'expense', icon: 'Gift' },
  { name_en: 'Other', name_bn: 'অন্যান্য', type: 'expense', icon: 'MoreHorizontal' },
  { name_en: 'Salary', name_bn: 'বেতন', type: 'income', icon: 'Briefcase' },
  { name_en: 'Business / Freelance', name_bn: 'ব্যবসা / ফ্রিল্যান্স', type: 'income', icon: 'TrendingUp' },
  { name_en: 'Family Support', name_bn: 'পারিবারিক জমা', type: 'income', icon: 'Users' },
  { name_en: 'Other Income', name_bn: 'অন্যান্য আয়', type: 'income', icon: 'PlusCircle' },
];

const BUSINESS_CATEGORIES: CategorySeed[] = [
  { name_en: 'Stock & Inventory', name_bn: 'পণ্য ক্রয় / স্টক', type: 'expense', icon: 'ShoppingBag' },
  { name_en: 'Delivery & Courier', name_bn: 'ডেলিভারি ও কুরিয়ার', type: 'expense', icon: 'Car' },
  { name_en: 'Marketing & Ads', name_bn: 'বিজ্ঞাপন ও বুস্টিং', type: 'expense', icon: 'TrendingUp' },
  { name_en: 'Shop / Office Rent', name_bn: 'দোকান / অফিস ভাড়া', type: 'expense', icon: 'Home' },
  { name_en: 'Staff Salary', name_bn: 'স্টাফ বেতন', type: 'expense', icon: 'Users' },
  { name_en: 'Packaging & Supplies', name_bn: 'প্যাকেজিং ও সরঞ্জাম', type: 'expense', icon: 'Tag' },
  { name_en: 'Bills & Internet', name_bn: 'বিদ্যুৎ ও ইন্টারনেট', type: 'expense', icon: 'Zap' },
  { name_en: 'Fees & Charges', name_bn: 'ক্যাশ-আউট ফি', type: 'expense', icon: 'Percent' },
  { name_en: 'Other', name_bn: 'অন্যান্য খরচ', type: 'expense', icon: 'MoreHorizontal' },
  { name_en: 'Product Sales', name_bn: 'পণ্য বিক্রয়', type: 'income', icon: 'ShoppingBasket' },
  { name_en: 'Advance / Deposit', name_bn: 'অর্ডার অ্যাডভান্স', type: 'income', icon: 'Briefcase' },
  { name_en: 'Other Income', name_bn: 'অন্যান্য আয়', type: 'income', icon: 'PlusCircle' },
];

const OFFICE_CATEGORIES: CategorySeed[] = [
  { name_en: 'Conveyance / Travel', name_bn: 'অফিস যাতায়াত', type: 'expense', icon: 'Car' },
  { name_en: 'Lunch & Snacks', name_bn: 'লাঞ্চ ও চা-নাস্তা', type: 'expense', icon: 'Coffee' },
  { name_en: 'Client Meeting', name_bn: 'ক্লায়েন্ট মিটিং', type: 'expense', icon: 'Users' },
  { name_en: 'Printing & Stationery', name_bn: 'প্রিন্টিং ও স্টেশনারি', type: 'expense', icon: 'BookOpen' },
  { name_en: 'Mobile & Data', name_bn: 'মোবাইল ও ডেটা', type: 'expense', icon: 'Smartphone' },
  { name_en: 'Fees & Charges', name_bn: 'ক্যাশ-আউট ফি', type: 'expense', icon: 'Percent' },
  { name_en: 'Other', name_bn: 'অন্যান্য অফিস খরচ', type: 'expense', icon: 'MoreHorizontal' },
  { name_en: 'Office Advance', name_bn: 'অফিস অ্যাডভান্স', type: 'income', icon: 'Briefcase' },
  { name_en: 'Bill Reimbursement', name_bn: 'বিল রিইমবার্সমেন্ট', type: 'income', icon: 'TrendingUp' },
  { name_en: 'Other Income', name_bn: 'অন্যান্য জমা', type: 'income', icon: 'PlusCircle' },
];

interface WalletSeed {
  nameEn: string;
  nameBn: string;
  type: WalletType;
  card_style: CardStyle;
}

const STARTER_WALLETS: Record<WorkspaceKind, WalletSeed[]> = {
  personal: [
    { nameEn: 'My Cash', nameBn: 'আমার ক্যাশ', type: 'cash', card_style: 'obsidian' },
    { nameEn: 'bKash', nameBn: 'বিকাশ', type: 'bkash', card_style: 'ember' },
  ],
  business: [
    { nameEn: 'Business Cash', nameBn: 'ব্যবসার ক্যাশ', type: 'cash', card_style: 'obsidian' },
    { nameEn: 'Business bKash', nameBn: 'বিজনেস বিকাশ', type: 'bkash', card_style: 'ember' },
    { nameEn: 'Business Bank', nameBn: 'বিজনেস ব্যাংক', type: 'bank', card_style: 'slate' },
  ],
  office: [
    { nameEn: 'Office Petty Cash', nameBn: 'অফিস পেটি ক্যাশ', type: 'cash', card_style: 'charcoal' },
    { nameEn: 'Personal Pocket', nameBn: 'নিজ পকেট (বিল)', type: 'bkash', card_style: 'stone' },
  ],
  other: [
    { nameEn: 'Main Cash', nameBn: 'ক্যাশ', type: 'cash', card_style: 'obsidian' },
    { nameEn: 'Mobile Wallet', nameBn: 'মোবাইল ওয়ালেট', type: 'bkash', card_style: 'ember' },
  ],
};

export function createWorkspaceBundle(params: {
  name: string;
  kind: WorkspaceKind;
  language: Language;
  monthlyBudget?: number;
}): {
  workspace: WorkspaceProfile;
  wallets: Wallet[];
  categories: Category[];
} {
  const now = new Date().toISOString();
  const wsId = makeId();
  const workspace: WorkspaceProfile = {
    id: wsId,
    name: params.name.trim(),
    kind: params.kind,
    monthly_budget_target:
      params.monthlyBudget ?? (params.kind === 'office' ? 10000 : params.kind === 'business' ? 50000 : 30000),
    created_at: now,
    updated_at: now,
  };

  const catSeeds =
    params.kind === 'business'
      ? BUSINESS_CATEGORIES
      : params.kind === 'office'
        ? OFFICE_CATEGORIES
        : PERSONAL_CATEGORIES;

  const categories: Category[] = catSeeds.map((c, idx) => ({
    id: makeId(),
    workspace_id: wsId,
    name_en: c.name_en,
    name_bn: c.name_bn,
    type: c.type,
    icon: c.icon,
    sort_order: idx + 1,
    is_system: true,
    monthly_budget: 0,
    created_at: now,
  }));

  const walSeeds = STARTER_WALLETS[params.kind];
  const wallets: Wallet[] = walSeeds.map((w, idx) => ({
    id: makeId(),
    workspace_id: wsId,
    name: params.language === 'bn' ? w.nameBn : w.nameEn,
    type: w.type,
    card_style: w.card_style,
    last4: null,
    is_archived: false,
    opening_balance: 0,
    sort_order: idx,
    created_at: now,
    updated_at: now,
  }));

  return { workspace, wallets, categories };
}

export function createDefaultVault(language: Language = 'bn', userName = ''): OfflineVaultState {
  const now = new Date().toISOString();
  const personal = createWorkspaceBundle({
    name: language === 'bn' ? 'ব্যক্তিগত' : 'Personal',
    kind: 'personal',
    language,
    monthlyBudget: 30000,
  });

  return {
    schema_version: 1,
    settings: {
      user_name: userName.trim(),
      language,
      onboarding_done: Boolean(userName.trim()),
      active_workspace_id: personal.workspace.id,
      pin_hash: null,
      pin_salt: null,
      last_backup_at: null,
      backup_reminder_dismissed_at: null,
      created_at: now,
      updated_at: now,
    },
    workspaces: [personal.workspace],
    wallets: personal.wallets,
    categories: personal.categories,
    transactions: [],
    dues: [],
    due_payments: [],
    recurring_bills: [],
  };
}

/* ============================================================================
   Live Wallet Balance Calculator (Matches Asia/Dhaka Accounting Ledger Math)
   ============================================================================ */
export function computeWalletsWithBalance(
  wallets: Wallet[],
  transactions: Transaction[],
  workspaceMap: Map<string, WorkspaceProfile>
): WalletWithBalance[] {
  const monthRange = getDhakaMonthRange(0);
  const mStart = monthRange.start.getTime();
  const mEnd = monthRange.end.getTime();

  const balanceMap = new Map<string, number>();
  const monthInMap = new Map<string, number>();
  const monthOutMap = new Map<string, number>();

  for (const w of wallets) {
    balanceMap.set(w.id, roundMoney(w.opening_balance));
    monthInMap.set(w.id, 0);
    monthOutMap.set(w.id, 0);
  }

  for (const tx of transactions) {
    const ts = new Date(tx.occurred_at).getTime();
    const inMonth = ts >= mStart && ts <= mEnd;

    if (tx.type === 'income' || tx.type === 'adjustment_in' || tx.type === 'due_take' || tx.type === 'due_settle_in') {
      if (balanceMap.has(tx.wallet_id)) {
        balanceMap.set(tx.wallet_id, roundMoney((balanceMap.get(tx.wallet_id) ?? 0) + tx.amount));
        if (inMonth && tx.type === 'income') {
          monthInMap.set(tx.wallet_id, roundMoney((monthInMap.get(tx.wallet_id) ?? 0) + tx.amount));
        }
      }
    } else if (
      tx.type === 'expense' ||
      tx.type === 'fee' ||
      tx.type === 'adjustment_out' ||
      tx.type === 'due_give' ||
      tx.type === 'due_settle_out'
    ) {
      if (balanceMap.has(tx.wallet_id)) {
        balanceMap.set(tx.wallet_id, roundMoney((balanceMap.get(tx.wallet_id) ?? 0) - tx.amount));
        if (inMonth && (tx.type === 'expense' || tx.type === 'fee')) {
          monthOutMap.set(tx.wallet_id, roundMoney((monthOutMap.get(tx.wallet_id) ?? 0) + tx.amount));
        }
      }
    } else if (tx.type === 'transfer') {
      const totalDebit = roundMoney(tx.amount + (tx.fee_amount || 0));
      if (balanceMap.has(tx.wallet_id)) {
        balanceMap.set(tx.wallet_id, roundMoney((balanceMap.get(tx.wallet_id) ?? 0) - totalDebit));
        if (inMonth) {
          monthOutMap.set(tx.wallet_id, roundMoney((monthOutMap.get(tx.wallet_id) ?? 0) + totalDebit));
        }
      }
      if (tx.counterparty_wallet_id && balanceMap.has(tx.counterparty_wallet_id)) {
        balanceMap.set(
          tx.counterparty_wallet_id,
          roundMoney((balanceMap.get(tx.counterparty_wallet_id) ?? 0) + tx.amount)
        );
        if (inMonth) {
          monthInMap.set(
            tx.counterparty_wallet_id,
            roundMoney((monthInMap.get(tx.counterparty_wallet_id) ?? 0) + tx.amount)
          );
        }
      }
    }
  }

  return wallets
    .map((w) => ({
      ...w,
      workspace_name: workspaceMap.get(w.workspace_id)?.name ?? '',
      current_balance: balanceMap.get(w.id) ?? roundMoney(w.opening_balance),
      month_in: monthInMap.get(w.id) ?? 0,
      month_out: monthOutMap.get(w.id) ?? 0,
    }))
    .sort((a, b) => {
      if (a.is_archived !== b.is_archived) return a.is_archived ? 1 : -1;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.created_at.localeCompare(b.created_at);
    });
}

/* ============================================================================
   Native IndexedDB Persistence Engine
   ============================================================================ */
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadVault(): Promise<OfflineVaultState | null> {
  try {
    const db = await openDb();
    const record = await new Promise<OfflineVaultState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(VAULT_KEY);
      getReq.onsuccess = () => resolve(getReq.result as OfflineVaultState | undefined);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    if (record && record.settings && Array.isArray(record.workspaces) && record.workspaces.length > 0) {
      return record;
    }
  } catch {
    // Fall through to localStorage backup mirror if IndexedDB is blocked in private mode
  }

  try {
    const raw = localStorage.getItem(FALLBACK_LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OfflineVaultState;
      if (parsed?.settings && Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore
  }

  return null;
}

export async function saveVault(vault: OfflineVaultState): Promise<void> {
  const stamped: OfflineVaultState = {
    ...vault,
    settings: {
      ...vault.settings,
      updated_at: new Date().toISOString(),
    },
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(stamped, VAULT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return;
  } catch {
    // Fallback mirror if IndexedDB throws (e.g. restricted iframe/incognito)
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore quota errors
    }
  }
}

export async function wipeVaultStorage(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(VAULT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // Ignore
  }
}

/* ============================================================================
   Safe Backup Validation & Normalization
   ============================================================================ */
export function parseOfflineBackupJson(rawText: string): {
  exportedAt?: string;
  vault: OfflineVaultState;
  counts: { workspaces: number; wallets: number; transactions: number; dues: number };
} | null {
  try {
    const parsed = JSON.parse(rawText) as {
      exported_at?: string;
      data?: Partial<OfflineVaultState>;
    };
    const data = parsed?.data;
    if (!data || !Array.isArray(data.workspaces) || data.workspaces.length === 0) return null;
    if (!Array.isArray(data.wallets) || !Array.isArray(data.transactions)) return null;

    const now = new Date().toISOString();
    const workspaces = data.workspaces.map((ws) => ({
      id: String(ws.id || makeId()),
      name: String(ws.name || 'Personal'),
      kind: (['personal', 'business', 'office', 'other'].includes(String(ws.kind))
        ? ws.kind
        : 'personal') as WorkspaceKind,
      monthly_budget_target: Math.max(0, Number(ws.monthly_budget_target ?? 30000) || 30000),
      created_at: String(ws.created_at || now),
      updated_at: String(ws.updated_at || now),
    }));

    const firstWsId = workspaces[0].id;
    const validWsIds = new Set(workspaces.map((w) => w.id));
    const safeWs = (id: unknown) => (typeof id === 'string' && validWsIds.has(id) ? id : firstWsId);

    const wallets: Wallet[] = data.wallets.map((w, idx) => ({
      id: String(w.id || makeId()),
      workspace_id: safeWs(w.workspace_id),
      name: String(w.name || 'Wallet'),
      type: (['cash', 'bkash', 'nagad', 'bank', 'card'].includes(String(w.type))
        ? w.type
        : 'cash') as WalletType,
      card_style: (['obsidian', 'charcoal', 'stone', 'ember', 'slate'].includes(String(w.card_style))
        ? w.card_style
        : 'obsidian') as CardStyle,
      last4: w.last4 ? String(w.last4).slice(0, 4) : null,
      is_archived: Boolean(w.is_archived),
      opening_balance: roundMoney(Number(w.opening_balance ?? 0) || 0),
      sort_order: Number(w.sort_order ?? idx) || idx,
      created_at: String(w.created_at || now),
      updated_at: String(w.updated_at || now),
    }));

    const categories: Category[] = Array.isArray(data.categories)
      ? data.categories.map((c, idx) => ({
          id: String(c.id || makeId()),
          workspace_id: safeWs(c.workspace_id),
          name_en: String(c.name_en || c.name_bn || 'Category'),
          name_bn: String(c.name_bn || c.name_en || 'খাত'),
          type: c.type === 'income' ? 'income' : 'expense',
          icon: String(c.icon || 'Tag'),
          sort_order: Number(c.sort_order ?? idx + 1) || idx + 1,
          is_system: Boolean(c.is_system),
          monthly_budget: Math.max(0, roundMoney(Number(c.monthly_budget ?? 0) || 0)),
          created_at: String(c.created_at || now),
        }))
      : [];

    const transactions: Transaction[] = data.transactions.map((t) => ({
      id: String(t.id || makeId()),
      workspace_id: safeWs(t.workspace_id),
      wallet_id: String(t.wallet_id || ''),
      counterparty_wallet_id: t.counterparty_wallet_id ? String(t.counterparty_wallet_id) : null,
      category_id: t.category_id ? String(t.category_id) : null,
      due_id: t.due_id ? String(t.due_id) : null,
      due_payment_id: t.due_payment_id ? String(t.due_payment_id) : null,
      type: t.type,
      amount: Math.max(0, roundMoney(Number(t.amount ?? 0) || 0)),
      fee_amount: Math.max(0, roundMoney(Number(t.fee_amount ?? 0) || 0)),
      note: t.note ? String(t.note) : null,
      occurred_at: String(t.occurred_at || now),
      created_at: String(t.created_at || now),
    }));

    const dues = Array.isArray(data.dues)
      ? data.dues.map((d) => ({
          id: String(d.id || makeId()),
          workspace_id: safeWs(d.workspace_id),
          direction: (d.direction === 'dibo' ? 'dibo' : 'pabo') as 'pabo' | 'dibo',
          person_name: String(d.person_name || 'Unknown'),
          total_amount: Math.max(0, roundMoney(Number(d.total_amount ?? 0) || 0)),
          paid_amount: Math.max(0, roundMoney(Number(d.paid_amount ?? 0) || 0)),
          wallet_id: d.wallet_id ? String(d.wallet_id) : null,
          note: d.note ? String(d.note) : null,
          status: (d.status === 'settled' ? 'settled' : 'open') as 'open' | 'settled',
          occurred_at: String(d.occurred_at || now),
          created_at: String(d.created_at || now),
          updated_at: String(d.updated_at || now),
        }))
      : [];

    const due_payments = Array.isArray(data.due_payments)
      ? data.due_payments.map((p) => ({
          id: String(p.id || makeId()),
          workspace_id: safeWs(p.workspace_id),
          due_id: String(p.due_id || ''),
          wallet_id: String(p.wallet_id || ''),
          amount: Math.max(0, roundMoney(Number(p.amount ?? 0) || 0)),
          note: p.note ? String(p.note) : null,
          paid_at: String(p.paid_at || now),
          created_at: String(p.created_at || now),
        }))
      : [];

    const recurring_bills = Array.isArray(data.recurring_bills)
      ? data.recurring_bills.map((b) => ({
          id: String(b.id || makeId()),
          workspace_id: safeWs(b.workspace_id),
          name: String(b.name || 'Bill'),
          amount: Math.max(0, roundMoney(Number(b.amount ?? 0) || 0)),
          category_id: b.category_id ? String(b.category_id) : null,
          wallet_id: String(b.wallet_id || ''),
          due_day: Math.max(1, Math.min(31, Number(b.due_day ?? 5) || 5)),
          last_paid_month: b.last_paid_month ? String(b.last_paid_month) : null,
          last_paid_tx_id: b.last_paid_tx_id ? String(b.last_paid_tx_id) : null,
          note: b.note ? String(b.note) : null,
          created_at: String(b.created_at || now),
          updated_at: String(b.updated_at || now),
        }))
      : [];

    const settings = {
      user_name: String(data.settings?.user_name || 'User'),
      language: (data.settings?.language === 'en' ? 'en' : 'bn') as Language,
      onboarding_done: true,
      active_workspace_id: safeWs(data.settings?.active_workspace_id),
      pin_hash: null,
      pin_salt: null,
      last_backup_at: now,
      backup_reminder_dismissed_at: null,
      created_at: String(data.settings?.created_at || now),
      updated_at: now,
    };

    return {
      exportedAt: parsed.exported_at,
      vault: {
        schema_version: 1,
        settings,
        workspaces,
        wallets,
        categories,
        transactions,
        dues,
        due_payments,
        recurring_bills,
      },
      counts: {
        workspaces: workspaces.length,
        wallets: wallets.length,
        transactions: transactions.length,
        dues: dues.length,
      },
    };
  } catch {
    return null;
  }
}
