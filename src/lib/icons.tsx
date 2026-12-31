import {
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  CircleEllipsis,
  Coffee,
  CreditCard,
  Fuel,
  Gift,
  Heart,
  HeartHandshake,
  Home,
  Laptop,
  Percent,
  Pill,
  Plane,
  Shield,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  Tv,
  Users,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { WalletType } from '@/types/database';

const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  ShoppingBasket,
  Zap,
  Pill,
  Car,
  Utensils,
  ShoppingBag,
  Home,
  Percent,
  CircleEllipsis,
  Briefcase,
  Laptop,
  HeartHandshake,
  Gift,
  Sparkles,
  Tag,
  Heart,
  Smartphone,
  BookOpen,
  Fuel,
  Wrench,
  Shirt,
  Coffee,
  Users,
  Shield,
  Tv,
  Plane,
};

export const CUSTOM_CATEGORY_ICONS = [
  'Tag',
  'Heart',
  'Smartphone',
  'BookOpen',
  'Fuel',
  'Wrench',
  'Shirt',
  'Coffee',
  'Users',
  'Gift',
  'Shield',
  'Tv',
  'Plane',
  'Home',
] as const;

export function getCategoryIcon(name: string | null | undefined): LucideIcon {
  if (!name) return Tag;
  return CATEGORY_ICON_MAP[name] || Tag;
}

export function getWalletIcon(type: WalletType): LucideIcon {
  const normalized = String(type || '').trim().toLowerCase();
  switch (normalized) {
    case 'cash':
      return Banknote;
    case 'bkash':
    case 'nagad':
      return Smartphone;
    case 'bank':
      return Building2;
    case 'card':
      return CreditCard;
    default:
      if (/cash|ক্যাশ|হাতে/.test(normalized)) return Banknote;
      if (/bkash|nagad|rocket|upay|cellfin|tap|mcash|surecash|mfs|রকেট|উপায়|উপায়|বিকাশ|নগদ|মোবাইল/.test(normalized)) {
        return Smartphone;
      }
      if (/bank|dps|fdr|saving|সঞ্চয়|সঞ্চয়|ব্যাংক|ডিপিএস/.test(normalized)) return Building2;
      if (/card|visa|master|amex|credit|debit|কার্ড/.test(normalized)) return CreditCard;
      if (/rent|home|house|flat|ভাড়া|ভাড়া|বাসা|বাড়ি|বাড়ি/.test(normalized)) return Home;
      if (/business|shop|office|freelance|salary|ব্যবসা|অফিস|বেতন/.test(normalized)) return Briefcase;
      if (/vault|fund|reserve|emergency|সেভিংস|ফান্ড/.test(normalized)) return Shield;
      return Wallet;
  }
}
