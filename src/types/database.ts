export type AbsenceType = 'absent' | 'sick' | 'leave' | 'late';

export type NoteCardColorKey =
  | 'default'
  | 'sand'
  | 'sage'
  | 'sky'
  | 'lavender'
  | 'rose'
  | 'amber';

export type NoteCardColor = NoteCardColorKey | (string & {});

export type FinanceCategoryType = 'income' | 'expense';
export type TransactionType = 'income' | 'expense' | 'transfer';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  code: string;
  max_quota: number;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AbsenceRecord {
  id: string;
  user_id: string;
  subject_id: string;
  type: AbsenceType;
  amount: number;
  record_date: string;
  note: string;
  created_at: string;
}

export interface NoteCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  content: string;
  checklist: ChecklistItem[];
  card_color: NoteCardColor;
  is_pinned: boolean;
  due_date: string | null;
  is_archived: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  initial_balance: number;
  icon: string;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FinanceCategory {
  id: string;
  user_id: string;
  name: string;
  type: FinanceCategoryType;
  icon: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  note: string;
  transaction_date: string;
  created_at: string;
  updated_at: string;
}

export const ABSENCE_TYPE_META: Record<
  AbsenceType,
  { label: string; color: string; bg: string }
> = {
  absent: { label: 'ขาด', color: '#B91C1C', bg: '#FEE2E2' },
  sick: { label: 'ป่วย', color: '#C2410C', bg: '#FFEDD5' },
  leave: { label: 'ลากิจ', color: '#2563EB', bg: '#DBEAFE' },
  late: { label: 'สาย', color: '#64748B', bg: '#F1F5F9' },
};

export const NOTE_CARD_COLORS: Record<
  NoteCardColor,
  { label: string; bg: string; border: string; swatch: string }
> = {
  default: { label: 'ขาว', bg: '#FFFFFF', border: '#E6E6E1', swatch: '#FFFFFF' },
  sand: { label: 'ทราย', bg: '#FBF7F0', border: '#EAE0CE', swatch: '#EFE4CE' },
  sage: { label: 'เสจ', bg: '#F3F7F2', border: '#D7E3D5', swatch: '#D6E4D3' },
  sky: { label: 'ฟ้าอ่อน', bg: '#F2F7FC', border: '#D4E3F3', swatch: '#CFE2F6' },
  lavender: { label: 'ลาเวนเดอร์', bg: '#F6F4FB', border: '#E0DAF0', swatch: '#DDD4F2' },
  rose: { label: 'กุหลาบ', bg: '#FCF4F5', border: '#F0D7DA', swatch: '#F3D4D8' },
  amber: { label: 'อำพัน', bg: '#FDF8EC', border: '#EFE1BE', swatch: '#F5E1B0' },
};

export const SWATCH_COLORS = [
  '#2563EB',
  '#0F766E',
  '#15803D',
  '#C2410C',
  '#B91C1C',
  '#475569',
  '#7C3AED',
  '#0284C7',
  '#CA8A04',
  '#BE185D',
];
