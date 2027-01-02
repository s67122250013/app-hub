import type {
  AbsenceRecord,
  AbsenceType,
  ChecklistItem,
  FinanceCategory,
  Note,
  Subject,
  Transaction,
  Wallet,
} from '../types/database';
import { getDueDateStatus } from './date';
import { fromSatang, toNumber, toSatang } from './format';

/* ======================== Attendance ======================== */

export interface SubjectSummary {
  subject: Subject;
  totalUsed: number;
  remaining: number;
  percentage: number;
  status: 'normal' | 'warning' | 'danger';
  byType: Record<AbsenceType, number>;
  recordCount: number;
}

export function computeSubjectSummaries(
  subjects: Subject[],
  records: AbsenceRecord[],
): SubjectSummary[] {
  const grouped = new Map<string, AbsenceRecord[]>();
  for (const r of records) {
    const list = grouped.get(r.subject_id) ?? [];
    list.push(r);
    grouped.set(r.subject_id, list);
  }

  return subjects.map((subject) => {
    const list = grouped.get(subject.id) ?? [];
    const byType: Record<AbsenceType, number> = {
      absent: 0,
      sick: 0,
      leave: 0,
      late: 0,
    };
    // Multiply by 100 to keep half-days and decimals exact without floating drift
    let totalHundredths = 0;
    for (const r of list) {
      const amtHundredths = Math.round(toNumber(r.amount) * 100);
      totalHundredths += amtHundredths;
      if (r.type in byType) {
        byType[r.type] = Math.round(byType[r.type] * 100 + amtHundredths) / 100;
      }
    }
    const totalUsed = totalHundredths / 100;
    const maxQuota = Math.max(0, toNumber(subject.max_quota));
    const remaining = Math.round((maxQuota - totalUsed) * 100) / 100;
    const percentage = maxQuota > 0 ? Math.round((totalUsed / maxQuota) * 1000) / 10 : 0;
    const status: 'normal' | 'warning' | 'danger' =
      percentage >= 100 ? 'danger' : percentage >= 75 ? 'warning' : 'normal';

    return {
      subject,
      totalUsed,
      remaining,
      percentage,
      status,
      byType,
      recordCount: list.length,
    };
  });
}

export function computeAbsenceBreakdown(records: AbsenceRecord[]): {
  total: number;
  byType: Record<AbsenceType, number>;
} {
  const hundredths: Record<AbsenceType, number> = {
    absent: 0,
    sick: 0,
    leave: 0,
    late: 0,
  };
  let totalHundredths = 0;

  for (const r of records) {
    const amt = Math.round(toNumber(r.amount) * 100);
    totalHundredths += amt;
    if (r.type in hundredths) {
      hundredths[r.type] += amt;
    }
  }

  return {
    total: totalHundredths / 100,
    byType: {
      absent: hundredths.absent / 100,
      sick: hundredths.sick / 100,
      leave: hundredths.leave / 100,
      late: hundredths.late / 100,
    },
  };
}

export function sortUrgentSubjects(summaries: SubjectSummary[]): SubjectSummary[] {
  return [...summaries].sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    return b.totalUsed - a.totalUsed;
  });
}

/* ======================== Notes ======================== */

export function normalizeChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `item-${idx}`,
      text: typeof item.text === 'string' ? item.text : '',
      done: Boolean(item.done),
    }));
}

export function getChecklistProgress(checklist: ChecklistItem[]): {
  done: number;
  total: number;
} {
  const total = checklist.length;
  const done = checklist.filter((i) => i.done).length;
  return { done, total };
}

export type NoteViewMode = 'active' | 'archive' | 'trash';

export function filterNotes(
  notes: Note[],
  options: {
    view: NoteViewMode;
    categoryFilter: string; // 'all' | 'uncategorized' | category UUID
    search: string;
  },
): Note[] {
  const q = options.search.trim().toLowerCase();

  return notes
    .filter((note) => {
      if (options.view === 'trash') {
        if (!note.deleted_at) return false;
      } else if (options.view === 'archive') {
        if (note.deleted_at || !note.is_archived) return false;
      } else {
        if (note.deleted_at || note.is_archived) return false;
      }

      if (options.view !== 'trash') {
        if (options.categoryFilter === 'uncategorized' && note.category_id !== null) {
          return false;
        }
        if (
          options.categoryFilter !== 'all' &&
          options.categoryFilter !== 'uncategorized' &&
          note.category_id !== options.categoryFilter
        ) {
          return false;
        }
      }

      if (q) {
        const titleHit = note.title.toLowerCase().includes(q);
        const contentHit = note.content.toLowerCase().includes(q);
        const checklistHit = normalizeChecklist(note.checklist).some((item) =>
          item.text.toLowerCase().includes(q),
        );
        if (!titleHit && !contentHit && !checklistHit) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (options.view === 'active' && a.is_pinned !== b.is_pinned) {
        return a.is_pinned ? -1 : 1;
      }
      return b.updated_at.localeCompare(a.updated_at);
    });
}

export function computeNoteHubStats(
  notes: Note[],
  today: string,
): { pinnedCount: number; dueCount: number; overdueCount: number } {
  const active = notes.filter((n) => !n.deleted_at && !n.is_archived);
  const pinnedCount = active.filter((n) => n.is_pinned).length;
  let dueCount = 0;
  let overdueCount = 0;
  for (const n of active) {
    const status = getDueDateStatus(n.due_date, today);
    if (status === 'overdue') {
      dueCount += 1;
      overdueCount += 1;
    } else if (status === 'today' || status === 'upcoming') {
      dueCount += 1;
    }
  }
  return { pinnedCount, dueCount, overdueCount };
}

/* ======================== Finance ======================== */

/**
 * Computes live balance for each wallet in satang across ALL transactions:
 * initial_balance + income(to wallet) - expense(from wallet) - transfer(out) + transfer(in)
 */
export function computeWalletBalances(
  wallets: Wallet[],
  allTransactions: Transaction[],
): Map<string, number> {
  const satangMap = new Map<string, number>();
  for (const w of wallets) {
    satangMap.set(w.id, toSatang(w.initial_balance));
  }

  for (const tx of allTransactions) {
    const amt = toSatang(tx.amount);
    if (tx.type === 'income') {
      if (satangMap.has(tx.wallet_id)) {
        satangMap.set(tx.wallet_id, (satangMap.get(tx.wallet_id) ?? 0) + amt);
      }
    } else if (tx.type === 'expense') {
      if (satangMap.has(tx.wallet_id)) {
        satangMap.set(tx.wallet_id, (satangMap.get(tx.wallet_id) ?? 0) - amt);
      }
    } else if (tx.type === 'transfer') {
      if (satangMap.has(tx.wallet_id)) {
        satangMap.set(tx.wallet_id, (satangMap.get(tx.wallet_id) ?? 0) - amt);
      }
      if (tx.to_wallet_id && satangMap.has(tx.to_wallet_id)) {
        satangMap.set(tx.to_wallet_id, (satangMap.get(tx.to_wallet_id) ?? 0) + amt);
      }
    }
  }

  const bahtMap = new Map<string, number>();
  for (const [id, satang] of satangMap.entries()) {
    bahtMap.set(id, fromSatang(satang));
  }
  return bahtMap;
}

export function computeTotalNetBalance(
  wallets: Wallet[],
  allTransactions: Transaction[],
): number {
  const balances = computeWalletBalances(wallets, allTransactions);
  let totalSatang = 0;
  for (const val of balances.values()) {
    totalSatang += toSatang(val);
  }
  return fromSatang(totalSatang);
}

/**
 * Computes monthly income, expense, and net strictly EXCLUDING transfer transactions.
 */
export function computeMonthlySummary(
  transactions: Transaction[],
  monthKey: string,
): { income: number; expense: number; net: number; transferCount: number } {
  let incomeSatang = 0;
  let expenseSatang = 0;
  let transferCount = 0;

  for (const tx of transactions) {
    if (!tx.transaction_date.startsWith(monthKey)) continue;
    const amt = toSatang(tx.amount);
    if (tx.type === 'income') {
      incomeSatang += amt;
    } else if (tx.type === 'expense') {
      expenseSatang += amt;
    } else if (tx.type === 'transfer') {
      transferCount += 1;
    }
  }

  return {
    income: fromSatang(incomeSatang),
    expense: fromSatang(expenseSatang),
    net: fromSatang(incomeSatang - expenseSatang),
    transferCount,
  };
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  name: string;
  color: string;
  icon: string;
  amount: number;
  percentage: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: FinanceCategory[],
  monthKey: string,
  type: 'income' | 'expense',
): { total: number; items: CategoryBreakdownItem[] } {
  const catMap = new Map<string, FinanceCategory>();
  for (const c of categories) {
    catMap.set(c.id, c);
  }

  const totals = new Map<string, number>();
  let totalSatang = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    if (!tx.transaction_date.startsWith(monthKey)) continue;
    const amt = toSatang(tx.amount);
    totalSatang += amt;
    const key = tx.category_id && catMap.has(tx.category_id) ? tx.category_id : '__none__';
    totals.set(key, (totals.get(key) ?? 0) + amt);
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [key, satang] of totals.entries()) {
    const cat = key === '__none__' ? null : catMap.get(key) ?? null;
    items.push({
      categoryId: cat ? cat.id : null,
      name: cat ? cat.name : 'ไม่มีหมวดหมู่',
      color: cat ? cat.color : '#94A3B8',
      icon: cat ? cat.icon : 'tag',
      amount: fromSatang(satang),
      percentage: totalSatang > 0 ? Math.round((satang / totalSatang) * 1000) / 10 : 0,
    });
  }

  items.sort((a, b) => b.amount - a.amount);

  return {
    total: fromSatang(totalSatang),
    items,
  };
}

export interface CombinedCashflowSummary {
  income: number;
  expense: number;
  net: number;
  totalFlow: number;
  incomeShare: number;
  expenseShare: number;
  transferCount: number;
  incomeBreakdown: { total: number; items: CategoryBreakdownItem[] };
  expenseBreakdown: { total: number; items: CategoryBreakdownItem[] };
}

/**
 * Computes combined monthly income vs. expense summary (excluding transfers)
 * along with share percentages and per-type category breakdowns.
 */
export function computeCombinedCashflowSummary(
  transactions: Transaction[],
  categories: FinanceCategory[],
  monthKey: string,
): CombinedCashflowSummary {
  const monthly = computeMonthlySummary(transactions, monthKey);
  const incomeSatang = toSatang(monthly.income);
  const expenseSatang = toSatang(monthly.expense);
  const totalFlowSatang = incomeSatang + expenseSatang;

  let incomeShare = 0;
  let expenseShare = 0;
  if (totalFlowSatang > 0) {
    incomeShare = Math.round((incomeSatang / totalFlowSatang) * 1000) / 10;
    expenseShare =
      incomeSatang === 0
        ? 100
        : expenseSatang === 0
          ? 0
          : Math.round((100 - incomeShare) * 10) / 10;
  }

  return {
    income: monthly.income,
    expense: monthly.expense,
    net: monthly.net,
    totalFlow: fromSatang(totalFlowSatang),
    incomeShare,
    expenseShare,
    transferCount: monthly.transferCount,
    incomeBreakdown: computeCategoryBreakdown(transactions, categories, monthKey, 'income'),
    expenseBreakdown: computeCategoryBreakdown(transactions, categories, monthKey, 'expense'),
  };
}
