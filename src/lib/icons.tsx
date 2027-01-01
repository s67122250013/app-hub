import React from 'react';
import {
  Banknote,
  Briefcase,
  Building2,
  Bus,
  Car,
  Coffee,
  CreditCard,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Receipt,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

export const WALLET_ICON_OPTIONS = [
  { key: 'wallet', label: 'กระเป๋าเงิน' },
  { key: 'banknote', label: 'เงินสด' },
  { key: 'landmark', label: 'ธนาคาร' },
  { key: 'credit-card', label: 'บัตร' },
  { key: 'piggy-bank', label: 'ออมทรัพย์' },
  { key: 'smartphone', label: 'วอลเล็ตมือถือ' },
  { key: 'building-2', label: 'บัญชีหลัก' },
] as const;

export const FINANCE_CATEGORY_ICON_OPTIONS = [
  { key: 'utensils', label: 'อาหาร' },
  { key: 'coffee', label: 'เครื่องดื่ม' },
  { key: 'bus', label: 'เดินทาง' },
  { key: 'car', label: 'รถยนต์' },
  { key: 'shopping-bag', label: 'ช้อปปิ้ง' },
  { key: 'shopping-cart', label: 'ของใช้' },
  { key: 'home', label: 'ที่พัก' },
  { key: 'zap', label: 'ค่าน้ำไฟ' },
  { key: 'smartphone', label: 'มือถือ/เน็ต' },
  { key: 'heart-pulse', label: 'สุขภาพ' },
  { key: 'graduation-cap', label: 'การศึกษา' },
  { key: 'film', label: 'บันเทิง' },
  { key: 'gamepad-2', label: 'เกม' },
  { key: 'receipt', label: 'บิล' },
  { key: 'briefcase', label: 'เงินเดือน' },
  { key: 'laptop', label: 'งานเสริม' },
  { key: 'trending-up', label: 'ลงทุน' },
  { key: 'gift', label: 'ของขวัญ' },
  { key: 'banknote', label: 'เงินสด' },
  { key: 'repeat', label: 'คืนเงิน' },
  { key: 'tag', label: 'ทั่วไป' },
  { key: 'sparkles', label: 'อื่นๆ' },
] as const;

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  wallet: Wallet,
  banknote: Banknote,
  landmark: Landmark,
  'credit-card': CreditCard,
  'piggy-bank': PiggyBank,
  smartphone: Smartphone,
  'building-2': Building2,
  utensils: Utensils,
  coffee: Coffee,
  bus: Bus,
  car: Car,
  'shopping-bag': ShoppingBag,
  'shopping-cart': ShoppingCart,
  home: Home,
  zap: Zap,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  film: Film,
  'gamepad-2': Gamepad2,
  receipt: Receipt,
  briefcase: Briefcase,
  laptop: Laptop,
  'trending-up': TrendingUp,
  gift: Gift,
  repeat: Repeat,
  tag: Tag,
  sparkles: Sparkles,
};

export function DynamicIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon className={className} />;
}
