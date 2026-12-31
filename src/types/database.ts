export type Language = 'en' | 'bn';
export type WorkspaceKind = 'personal' | 'business' | 'office' | 'other';
export type BuiltInWalletType = 'cash' | 'bkash' | 'nagad' | 'bank' | 'card';
export type WalletType = BuiltInWalletType | (string & {});
export type CardStyle = 'obsidian' | 'charcoal' | 'stone' | 'ember' | 'slate';
export type CategoryType = 'expense' | 'income';
export type DueDirection = 'pabo' | 'dibo';
export type DueStatus = 'open' | 'settled';

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'fee'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'due_give'
  | 'due_take'
  | 'due_settle_in'
  | 'due_settle_out';

export interface UserSettings {
  user_name: string;
  language: Language;
  onboarding_done: boolean;
  active_workspace_id: string;
  /** Salted SHA-256 hash when 4-digit PIN lock is enabled; null when disabled */
  pin_hash: string | null;
  pin_salt: string | null;
  last_backup_at: string | null;
  backup_reminder_dismissed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  kind: WorkspaceKind;
  monthly_budget_target: number;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  workspace_id: string;
  name: string;
  type: WalletType;
  card_style: CardStyle;
  last4: string | null;
  is_archived: boolean;
  opening_balance: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WalletWithBalance extends Wallet {
  workspace_name: string;
  current_balance: number;
  month_in: number;
  month_out: number;
}

export interface Category {
  id: string;
  workspace_id: string;
  name_en: string;
  name_bn: string;
  type: CategoryType;
  icon: string;
  sort_order: number;
  is_system: boolean;
  monthly_budget: number;
  created_at: string;
}

export interface Transaction {
  id: string;
  workspace_id: string;
  wallet_id: string;
  counterparty_wallet_id: string | null;
  category_id: string | null;
  due_id: string | null;
  due_payment_id: string | null;
  type: TransactionType;
  amount: number;
  fee_amount: number;
  note: string | null;
  occurred_at: string;
  created_at: string;
}

export interface Due {
  id: string;
  workspace_id: string;
  direction: DueDirection;
  person_name: string;
  total_amount: number;
  paid_amount: number;
  wallet_id: string | null;
  note: string | null;
  status: DueStatus;
  occurred_at: string;
  created_at: string;
  updated_at: string;
}

export interface DuePayment {
  id: string;
  workspace_id: string;
  due_id: string;
  wallet_id: string;
  amount: number;
  note: string | null;
  paid_at: string;
  created_at: string;
}

export interface RecurringBill {
  id: string;
  workspace_id: string;
  name: string;
  amount: number;
  category_id: string | null;
  wallet_id: string;
  due_day: number;
  last_paid_month: string | null;
  last_paid_tx_id: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface OfflineVaultState {
  schema_version: number;
  settings: UserSettings;
  workspaces: WorkspaceProfile[];
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  dues: Due[];
  due_payments: DuePayment[];
  recurring_bills: RecurringBill[];
}

export type AppTab = 'home' | 'activity' | 'cards' | 'dues';
export type QuickEntryMode = 'expense' | 'income' | 'transfer' | 'dhar' | 'milao';
