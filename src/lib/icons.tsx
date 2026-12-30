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
  switch (type) {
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
      return Wallet;
  }
}
