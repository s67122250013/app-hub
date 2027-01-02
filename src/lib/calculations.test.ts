import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAbsenceBreakdown,
  computeCategoryBreakdown,
  computeCombinedCashflowSummary,
  computeMonthlySummary,
  computeNoteHubStats,
  computeSubjectSummaries,
  computeTotalNetBalance,
  computeWalletBalances,
  filterNotes,
  getChecklistProgress,
  sortUrgentSubjects,
} from './calculations';
import type {
  AbsenceRecord,
  FinanceCategory,
  Note,
  Subject,
  Transaction,
  Wallet,
} from '../types/database';

const NOW = '2027-01-01T00:00:00Z';

test('Attendance summaries compute exact decimals, status thresholds, and urgency sorting', () => {
  const subjects: Subject[] = [
    { id: 's1', user_id: 'u1', name: 'Math', code: 'M1', max_quota: 4, color: '#2563EB', sort_order: 0, created_at: NOW, updated_at: NOW },
    { id: 's2', user_id: 'u1', name: 'English', code: 'E1', max_quota: 2, color: '#0F766E', sort_order: 1, created_at: NOW, updated_at: NOW },
  ];
  const records: AbsenceRecord[] = [
    { id: 'r1', user_id: 'u1', subject_id: 's1', type: 'absent', amount: 1, record_date: '2027-01-01', note: '', created_at: NOW },
    { id: 'r2', user_id: 'u1', subject_id: 's1', type: 'late', amount: 0.5, record_date: '2027-01-02', note: '', created_at: NOW },
    { id: 'r3', user_id: 'u1', subject_id: 's2', type: 'sick', amount: 2, record_date: '2027-01-03', note: '', created_at: NOW },
  ];

  const summaries = sortUrgentSubjects(computeSubjectSummaries(subjects, records));
  assert.equal(summaries[0].subject.id, 's2');
  assert.equal(summaries[0].percentage, 100);
  assert.equal(summaries[0].status, 'danger');

  assert.equal(summaries[1].subject.id, 's1');
  assert.equal(summaries[1].totalUsed, 1.5);
  assert.equal(summaries[1].remaining, 2.5);
  assert.equal(summaries[1].status, 'normal');

  const breakdown = computeAbsenceBreakdown(records);
  assert.equal(breakdown.total, 3.5);
  assert.equal(breakdown.byType.absent, 1);
  assert.equal(breakdown.byType.late, 0.5);
  assert.equal(breakdown.byType.sick, 2);
});

test('Notes filtering handles active/archive/trash, pins, uncategorized, and checklist search', () => {
  const notes: Note[] = [
    {
      id: 'n1',
      user_id: 'u1',
      category_id: null,
      title: 'Shopping',
      content: '',
      checklist: [{ id: 'c1', text: 'Buy oat milk', done: true }, { id: 'c2', text: 'Eggs', done: false }],
      card_color: 'default',
      is_pinned: false,
      due_date: '2027-01-02',
      is_archived: false,
      deleted_at: null,
      created_at: NOW,
      updated_at: '2027-01-05T00:00:00Z',
    },
    {
      id: 'n2',
      user_id: 'u1',
      category_id: 'cat1',
      title: 'Exam prep',
      content: 'Review chapter 3',
      checklist: [],
      card_color: 'sand',
      is_pinned: true,
      due_date: '2026-12-30',
      is_archived: false,
      deleted_at: null,
      created_at: NOW,
      updated_at: '2027-01-01T00:00:00Z',
    },
    {
      id: 'n3',
      user_id: 'u1',
      category_id: 'cat1',
      title: 'Old note',
      content: '',
      checklist: [],
      card_color: 'sage',
      is_pinned: false,
      due_date: null,
      is_archived: true,
      deleted_at: null,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: 'n4',
      user_id: 'u1',
      category_id: null,
      title: 'Deleted note',
      content: '',
      checklist: [],
      card_color: 'default',
      is_pinned: false,
      due_date: null,
      is_archived: false,
      deleted_at: NOW,
      created_at: NOW,
      updated_at: NOW,
    },
  ];

  const active = filterNotes(notes, { view: 'active', categoryFilter: 'all', search: '' });
  assert.deepEqual(active.map((n) => n.id), ['n2', 'n1']); // pinned first

  const byChecklistSearch = filterNotes(notes, { view: 'active', categoryFilter: 'all', search: 'oat milk' });
  assert.deepEqual(byChecklistSearch.map((n) => n.id), ['n1']);

  const uncat = filterNotes(notes, { view: 'active', categoryFilter: 'uncategorized', search: '' });
  assert.deepEqual(uncat.map((n) => n.id), ['n1']);

  assert.equal(filterNotes(notes, { view: 'archive', categoryFilter: 'all', search: '' }).length, 1);
  assert.equal(filterNotes(notes, { view: 'trash', categoryFilter: 'all', search: '' }).length, 1);
  assert.deepEqual(getChecklistProgress(notes[0].checklist), { done: 1, total: 2 });

  const hubStats = computeNoteHubStats(notes, '2027-01-01');
  assert.equal(hubStats.pinnedCount, 1);
  assert.equal(hubStats.dueCount, 2);
  assert.equal(hubStats.overdueCount, 1);
});

test('Finance balances include all-time transfers while monthly summary excludes transfers', () => {
  const wallets: Wallet[] = [
    { id: 'w1', user_id: 'u1', name: 'Cash', initial_balance: 1000, icon: 'wallet', color: '#0F766E', sort_order: 0, created_at: NOW, updated_at: NOW },
    { id: 'w2', user_id: 'u1', name: 'Bank', initial_balance: 500, icon: 'landmark', color: '#2563EB', sort_order: 1, created_at: NOW, updated_at: NOW },
  ];
  const categories: FinanceCategory[] = [
    { id: 'c1', user_id: 'u1', name: 'Food', type: 'expense', icon: 'utensils', color: '#B91C1C', sort_order: 0, created_at: NOW },
  ];
  const txs: Transaction[] = [
    { id: 't1', user_id: 'u1', type: 'income', amount: 300.1, wallet_id: 'w1', to_wallet_id: null, category_id: null, note: '', transaction_date: '2027-01-02', created_at: NOW, updated_at: NOW },
    { id: 't2', user_id: 'u1', type: 'expense', amount: 100.2, wallet_id: 'w1', to_wallet_id: null, category_id: 'c1', note: 'Lunch', transaction_date: '2027-01-03', created_at: NOW, updated_at: NOW },
    { id: 't3', user_id: 'u1', type: 'transfer', amount: 400, wallet_id: 'w1', to_wallet_id: 'w2', category_id: null, note: 'Save', transaction_date: '2027-01-04', created_at: NOW, updated_at: NOW },
    { id: 't4', user_id: 'u1', type: 'expense', amount: 50, wallet_id: 'w2', to_wallet_id: null, category_id: null, note: 'Prev month', transaction_date: '2026-12-20', created_at: NOW, updated_at: NOW },
  ];

  const balances = computeWalletBalances(wallets, txs);
  // w1: 1000 + 300.10 - 100.20 - 400 = 799.90
  assert.equal(balances.get('w1'), 799.9);
  // w2: 500 + 400 - 50 = 850.00
  assert.equal(balances.get('w2'), 850);
  assert.equal(computeTotalNetBalance(wallets, txs), 1649.9);

  const summary = computeMonthlySummary(txs, '2027-01');
  assert.equal(summary.income, 300.1);
  assert.equal(summary.expense, 100.2);
  assert.equal(summary.net, 199.9);
  assert.equal(summary.transferCount, 1);

  const breakdown = computeCategoryBreakdown(txs, categories, '2026-12', 'expense');
  assert.equal(breakdown.total, 50);
  assert.equal(breakdown.items[0].name, 'ไม่มีหมวดหมู่');
});

test('computeCombinedCashflowSummary computes shares, net, and breakdowns across edge cases', () => {
  const categories: FinanceCategory[] = [
    { id: 'c1', user_id: 'u1', name: 'Food', type: 'expense', icon: 'utensils', color: '#B91C1C', sort_order: 0, created_at: NOW },
    { id: 'c2', user_id: 'u1', name: 'Salary', type: 'income', icon: 'briefcase', color: '#15803D', sort_order: 0, created_at: NOW },
  ];
  const txs: Transaction[] = [
    { id: 't1', user_id: 'u1', type: 'income', amount: 1500, wallet_id: 'w1', to_wallet_id: null, category_id: 'c2', note: '', transaction_date: '2027-01-02', created_at: NOW, updated_at: NOW },
    { id: 't2', user_id: 'u1', type: 'expense', amount: 500, wallet_id: 'w1', to_wallet_id: null, category_id: 'c1', note: '', transaction_date: '2027-01-03', created_at: NOW, updated_at: NOW },
    { id: 't3', user_id: 'u1', type: 'transfer', amount: 2000, wallet_id: 'w1', to_wallet_id: 'w2', category_id: null, note: '', transaction_date: '2027-01-04', created_at: NOW, updated_at: NOW },
    { id: 't4', user_id: 'u1', type: 'income', amount: 800, wallet_id: 'w1', to_wallet_id: null, category_id: 'c2', note: '', transaction_date: '2027-02-01', created_at: NOW, updated_at: NOW },
    { id: 't5', user_id: 'u1', type: 'expense', amount: 250, wallet_id: 'w1', to_wallet_id: null, category_id: 'c1', note: '', transaction_date: '2027-03-01', created_at: NOW, updated_at: NOW },
  ];

  // Normal month (both income & expense, transfer excluded)
  const jan = computeCombinedCashflowSummary(txs, categories, '2027-01');
  assert.equal(jan.income, 1500);
  assert.equal(jan.expense, 500);
  assert.equal(jan.net, 1000);
  assert.equal(jan.totalFlow, 2000);
  assert.equal(jan.incomeShare, 75);
  assert.equal(jan.expenseShare, 25);
  assert.equal(jan.transferCount, 1);
  assert.equal(jan.incomeBreakdown.items[0].name, 'Salary');
  assert.equal(jan.expenseBreakdown.items[0].name, 'Food');

  // Income-only month
  const feb = computeCombinedCashflowSummary(txs, categories, '2027-02');
  assert.equal(feb.incomeShare, 100);
  assert.equal(feb.expenseShare, 0);
  assert.equal(feb.net, 800);
  assert.equal(feb.expenseBreakdown.items.length, 0);

  // Expense-only month
  const mar = computeCombinedCashflowSummary(txs, categories, '2027-03');
  assert.equal(mar.incomeShare, 0);
  assert.equal(mar.expenseShare, 100);
  assert.equal(mar.net, -250);
  assert.equal(mar.incomeBreakdown.items.length, 0);

  // Zero-data month
  const empty = computeCombinedCashflowSummary(txs, categories, '2027-04');
  assert.equal(empty.totalFlow, 0);
  assert.equal(empty.incomeShare, 0);
  assert.equal(empty.expenseShare, 0);
  assert.equal(empty.net, 0);
});
