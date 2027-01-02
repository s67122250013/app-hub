import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  FolderCog,
  Plus,
  Search,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  formatThaiDate,
  formatThaiMonth,
  getBangkokCurrentMonth,
  shiftMonth,
} from '../../lib/date';
import { formatCurrency, toNumber } from '../../lib/format';
import {
  computeCategoryBreakdown,
  computeCombinedCashflowSummary,
  computeMonthlySummary,
  computeTotalNetBalance,
  computeWalletBalances,
} from '../../lib/calculations';
import { DynamicIcon } from '../../lib/icons';
import type {
  FinanceCategory,
  FinanceCategoryType,
  Transaction,
  TransactionType,
  Wallet,
} from '../../types/database';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, LoadingSkeleton } from '../../components/ui/FeedbackStates';
import { useToast } from '../../components/ui/Toast';
import {
  FinanceCategoryManagerSheet,
  TransactionSheet,
  WalletManagerSheet,
} from './FinanceSheets';
import { SortableWalletStrip } from './SortableWalletStrip';

function isMissingSortOrderError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === '42703' || Boolean(err.message && /sort_order/i.test(err.message));
}

export function FinancePage({ userId }: { userId: string }) {
  const { showToast } = useToast();
  const [monthKey, setMonthKey] = useState(getBangkokCurrentMonth());
  const [chartType, setChartType] = useState<'all' | 'expense' | 'income'>('all');
  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [supportsWalletSortOrder, setSupportsWalletSortOrder] = useState(true);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterWallet, setFilterWallet] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Sheets & dialogs
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    kind: 'transaction' | 'wallet' | 'category';
    id: string;
    title: string;
    description: string;
  }>({ open: false, kind: 'transaction', id: '', title: '', description: '' });
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [wRes, cRes, tRes] = await Promise.all([
        supabase
          .from('wallets')
          .select('id,user_id,name,initial_balance,icon,color,sort_order,created_at,updated_at')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('finance_categories')
          .select('id,user_id,name,type,icon,color,sort_order,created_at')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('transactions')
          .select(
            'id,user_id,type,amount,wallet_id,to_wallet_id,category_id,note,transaction_date,created_at,updated_at',
          )
          .order('transaction_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      let walletsRows = wRes.data as Array<Record<string, unknown>> | null;
      let walletsErr = wRes.error;
      if (isMissingSortOrderError(walletsErr)) {
        setSupportsWalletSortOrder(false);
        const fallbackRes = await supabase
          .from('wallets')
          .select('id,user_id,name,initial_balance,icon,color,created_at,updated_at')
          .order('created_at', { ascending: true });
        walletsErr = fallbackRes.error;
        walletsRows = (fallbackRes.data ?? []).map((w, idx) => ({
          ...w,
          sort_order: idx,
        }));
      } else if (!walletsErr) {
        setSupportsWalletSortOrder(true);
      }

      if (walletsErr || cRes.error || tRes.error) {
        setErrorMsg((walletsErr || cRes.error || tRes.error)?.message ?? 'โหลดข้อมูลการเงินไม่สำเร็จ');
        return;
      }

      setWallets(
        (walletsRows ?? []).map((w, idx) => ({
          ...w,
          sort_order: typeof w.sort_order === 'number' ? w.sort_order : idx,
          initial_balance: toNumber(w.initial_balance),
        })) as Wallet[],
      );
      setCategories((cRes.data ?? []) as FinanceCategory[]);
      setTransactions(
        (tRes.data ?? []).map((t) => ({
          ...t,
          amount: toNumber(t.amount),
        })) as Transaction[],
      );
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Live all-time wallet balances
  const walletBalances = useMemo(
    () => computeWalletBalances(wallets, transactions),
    [wallets, transactions],
  );
  const totalNetBalance = useMemo(
    () => computeTotalNetBalance(wallets, transactions),
    [wallets, transactions],
  );

  // Selected month summary (strictly excluding transfers from income/expense)
  const monthlySummary = useMemo(
    () => computeMonthlySummary(transactions, monthKey),
    [transactions, monthKey],
  );

  const breakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        transactions,
        categories,
        monthKey,
        chartType === 'income' ? 'income' : 'expense',
      ),
    [transactions, categories, monthKey, chartType],
  );

  const combinedSummary = useMemo(
    () => computeCombinedCashflowSummary(transactions, categories, monthKey),
    [transactions, categories, monthKey],
  );

  const combinedChartData = useMemo(() => {
    const items: { key: string; name: string; amount: number; color: string }[] = [];
    if (combinedSummary.income > 0) {
      items.push({
        key: 'income',
        name: 'รายรับ',
        amount: combinedSummary.income,
        color: '#15803D',
      });
    }
    if (combinedSummary.expense > 0) {
      items.push({
        key: 'expense',
        name: 'รายจ่าย',
        amount: combinedSummary.expense,
        color: '#B91C1C',
      });
    }
    return items;
  }, [combinedSummary.income, combinedSummary.expense]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (!tx.transaction_date.startsWith(monthKey)) return false;
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (
        filterWallet !== 'all' &&
        tx.wallet_id !== filterWallet &&
        tx.to_wallet_id !== filterWallet
      ) {
        return false;
      }
      if (filterCategory !== 'all') {
        if (filterCategory === 'uncategorized') {
          if (tx.category_id !== null || tx.type === 'transfer') return false;
        } else if (tx.category_id !== filterCategory) {
          return false;
        }
      }
      if (q) {
        const noteHit = tx.note.toLowerCase().includes(q);
        const catName = tx.category_id ? categoryMap.get(tx.category_id)?.name ?? '' : 'ไม่มีหมวดหมู่';
        const walletName = walletMap.get(tx.wallet_id)?.name ?? '';
        const toWalletName = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id)?.name ?? '' : '';
        if (
          !noteHit &&
          !catName.toLowerCase().includes(q) &&
          !walletName.toLowerCase().includes(q) &&
          !toWalletName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, monthKey, filterType, filterWallet, filterCategory, search, categoryMap, walletMap]);

  const handleOpenNewTx = () => {
    if (wallets.length === 0) {
      showToast('กรุณาสร้างกระเป๋าเงินก่อนบันทึกรายการ', 'info');
      setWalletSheetOpen(true);
      return;
    }
    setEditingTx(null);
    setTxSheetOpen(true);
  };

  const handleSaveTransaction = async (payload: {
    type: TransactionType;
    amount: number;
    wallet_id: string;
    to_wallet_id: string | null;
    category_id: string | null;
    note: string;
    transaction_date: string;
  }) => {
    if (!supabase) return;
    setSaving(true);
    try {
      const normalized = {
        ...payload,
        to_wallet_id: payload.type === 'transfer' ? payload.to_wallet_id : null,
        category_id: payload.type === 'transfer' ? null : payload.category_id,
      };
      if (editingTx) {
        const { error } = await supabase
          .from('transactions')
          .update({ ...normalized, updated_at: new Date().toISOString() })
          .eq('id', editingTx.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('แก้ไขรายการแล้ว');
      } else {
        const { error } = await supabase.from('transactions').insert({
          user_id: userId,
          ...normalized,
        });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('บันทึกรายการแล้ว');
      }
      setTxSheetOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateWallet = async (payload: {
    name: string;
    initial_balance: number;
    icon: string;
    color: string;
  }) => {
    if (!supabase) return;
    const nextOrder = wallets.length > 0 ? Math.max(...wallets.map((w) => w.sort_order)) + 1 : 0;
    const insertPayload = supportsWalletSortOrder
      ? { user_id: userId, ...payload, sort_order: nextOrder }
      : { user_id: userId, ...payload };
    const { error } = await supabase.from('wallets').insert(insertPayload);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('เพิ่มกระเป๋าเงินแล้ว');
    await loadData();
  };

  const handleReorderWallets = async (reordered: Wallet[]) => {
    const prev = wallets;
    setWallets(reordered);

    if (!supabase || !supportsWalletSortOrder) {
      showToast('จัดลำดับแล้ว (เพิ่มคอลัมน์ sort_order ใน Supabase เพื่อซิงก์ข้ามอุปกรณ์)', 'info');
      return;
    }

    const updates = await Promise.all(
      reordered.map((w) =>
        supabase!.from('wallets').update({ sort_order: w.sort_order }).eq('id', w.id),
      ),
    );
    const firstError = updates.find((u) => u.error)?.error;
    if (firstError) {
      if (isMissingSortOrderError(firstError)) {
        setSupportsWalletSortOrder(false);
        showToast('ไม่พบคอลัมน์ sort_order ในฐานข้อมูล — คงลำดับไว้ชั่วคราวในหน้านี้', 'info');
      } else {
        setWallets(prev);
        showToast('บันทึกลำดับกระเป๋าเงินไม่สำเร็จ', 'error');
      }
      return;
    }
    showToast('บันทึกลำดับกระเป๋าเงินแล้ว');
  };

  const handleUpdateWallet = async (
    id: string,
    payload: { name: string; initial_balance: number; icon: string; color: string },
  ) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('wallets')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('แก้ไขกระเป๋าเงินแล้ว');
    await loadData();
  };

  const handleCreateCategory = async (payload: {
    name: string;
    type: FinanceCategoryType;
    icon: string;
    color: string;
  }) => {
    if (!supabase) return;
    const nextOrder =
      categories.length > 0 ? Math.max(...categories.map((c) => c.sort_order)) + 1 : 0;
    const { error } = await supabase.from('finance_categories').insert({
      user_id: userId,
      ...payload,
      sort_order: nextOrder,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('เพิ่มหมวดหมู่แล้ว');
    await loadData();
  };

  const handleUpdateCategory = async (
    id: string,
    payload: { name: string; type: FinanceCategoryType; icon: string; color: string },
  ) => {
    if (!supabase) return;
    const { error } = await supabase.from('finance_categories').update(payload).eq('id', id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('แก้ไขหมวดหมู่แล้ว');
    await loadData();
  };

  const handleConfirmDelete = async () => {
    if (!supabase) return;
    setDeleting(true);
    try {
      if (confirmState.kind === 'transaction') {
        const { error } = await supabase.from('transactions').delete().eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        setTxSheetOpen(false);
        showToast('ลบรายการแล้ว');
      } else if (confirmState.kind === 'wallet') {
        const { error } = await supabase.from('wallets').delete().eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        if (filterWallet === confirmState.id) setFilterWallet('all');
        showToast('ลบกระเป๋าเงินและรายการที่เกี่ยวข้องแล้ว');
      } else {
        const { error } = await supabase
          .from('finance_categories')
          .delete()
          .eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        if (filterCategory === confirmState.id) setFilterCategory('all');
        showToast('ลบหมวดหมู่แล้ว');
      }
      setConfirmState((prev) => ({ ...prev, open: false }));
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-8 pb-28 md:pb-12">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[#18181B]">รายรับ–รายจ่าย</h1>
          <p className="mt-0.5 text-xs md:text-sm text-[#64748B] tabular-nums">
            รวมทุกกระเป๋า {formatCurrency(totalNetBalance)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setWalletSheetOpen(true)}
            aria-label="จัดการกระเป๋าเงิน"
            className="min-h-[42px] px-3 rounded-xl border border-[#E6E6E1] bg-white hover:bg-[#F6F6F4] text-sm font-medium text-[#18181B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <WalletIcon className="w-4 h-4 text-[#0F766E]" />
            <span className="hidden sm:inline">กระเป๋า</span>
          </button>
          <button
            type="button"
            onClick={() => setCategorySheetOpen(true)}
            aria-label="จัดการหมวดหมู่การเงิน"
            className="min-h-[42px] px-3 rounded-xl border border-[#E6E6E1] bg-white hover:bg-[#F6F6F4] text-sm font-medium text-[#18181B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FolderCog className="w-4 h-4 text-[#64748B]" />
            <span className="hidden sm:inline">หมวดหมู่</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNewTx}
            className="min-h-[42px] px-3.5 md:px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>บันทึก</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="mt-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="mt-5">
          <LoadingSkeleton rows={3} />
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Monthly Summary Card with Month Switcher */}
          <section className="bg-white border border-[#E6E6E1] rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E6E6E1]">
              <button
                type="button"
                aria-label="เดือนก่อนหน้า"
                onClick={() => setMonthKey((m) => shiftMonth(m, -1))}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6E6E1] text-[#18181B] hover:bg-[#F6F6F4]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-center">
                <p className="text-base font-semibold text-[#18181B] tabular-nums">
                  {formatThaiMonth(monthKey, true)}
                </p>
                {monthlySummary.transferCount > 0 && (
                  <p className="text-xs text-[#64748B] tabular-nums">
                    ไม่รวมรายการโอนเงิน {monthlySummary.transferCount} รายการ
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="เดือนถัดไป"
                onClick={() => setMonthKey((m) => shiftMonth(m, 1))}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6E6E1] text-[#18181B] hover:bg-[#F6F6F4]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4">
              <div>
                <p className="text-xs text-[#64748B]">รายรับ</p>
                <p className="mt-1 text-base sm:text-xl font-semibold text-[#15803D] tabular-nums break-words">
                  {formatCurrency(monthlySummary.income, { compact: true })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">รายจ่าย</p>
                <p className="mt-1 text-base sm:text-xl font-semibold text-[#B91C1C] tabular-nums break-words">
                  {formatCurrency(monthlySummary.expense, { compact: true })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">คงเหลือสุทธิ</p>
                <p
                  className={`mt-1 text-base sm:text-xl font-semibold tabular-nums break-words ${
                    monthlySummary.net < 0 ? 'text-[#B91C1C]' : 'text-[#18181B]'
                  }`}
                >
                  {formatCurrency(monthlySummary.net, { compact: true, showSign: monthlySummary.net > 0 })}
                </p>
              </div>
            </div>
          </section>

          {/* Horizontal wallets strip */}
          {wallets.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2 className="text-sm font-semibold text-[#18181B]">กระเป๋าเงิน (ยอดคงเหลือปัจจุบัน)</h2>
                <button
                  type="button"
                  onClick={() => setWalletSheetOpen(true)}
                  className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0"
                >
                  จัดการ
                </button>
              </div>
              <SortableWalletStrip
                wallets={wallets}
                balances={walletBalances}
                activeWalletFilter={filterWallet}
                onSelectWallet={(walletId) =>
                  setFilterWallet((prev) => (prev === walletId ? 'all' : walletId))
                }
                onReorder={(reordered) => void handleReorderWallets(reordered)}
              />
            </section>
          )}

          {/* Category breakdown chart */}
          <section className="bg-white border border-[#E6E6E1] rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-sm font-semibold text-[#18181B]">สัดส่วนตามหมวดหมู่</h2>
              <div
                role="tablist"
                aria-label="มุมมองสัดส่วนตามหมวดหมู่"
                className="flex items-center gap-1 p-1 rounded-xl bg-[#F6F6F4]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartType === 'all'}
                  onClick={() => setChartType('all')}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chartType === 'all'
                      ? 'bg-white text-[#18181B] border border-[#E6E6E1]'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  รวม
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartType === 'expense'}
                  onClick={() => setChartType('expense')}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chartType === 'expense'
                      ? 'bg-white text-[#B91C1C] border border-[#E6E6E1]'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  รายจ่าย
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartType === 'income'}
                  onClick={() => setChartType('income')}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chartType === 'income'
                      ? 'bg-white text-[#15803D] border border-[#E6E6E1]'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  รายรับ
                </button>
              </div>
            </div>

            {chartType === 'all' ? (
              combinedSummary.totalFlow === 0 ? (
                <p className="py-10 text-center text-sm text-[#94A3B8]">
                  ยังไม่มีข้อมูลรายรับ-รายจ่ายในเดือนนี้
                </p>
              ) : (
                <div className="mt-4 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div className="relative h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={combinedChartData}
                            dataKey="amount"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={58}
                            outerRadius={84}
                            paddingAngle={combinedChartData.length > 1 ? 2 : 0}
                          >
                            {combinedChartData.map((item) => (
                              <Cell key={item.key} fill={item.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: unknown) => [formatCurrency(val), 'จำนวนเงิน']}
                            contentStyle={{
                              borderRadius: '12px',
                              border: '1px solid #E6E6E1',
                              fontSize: '12px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-10">
                        <span className="text-[11px] text-[#64748B]">คงเหลือสุทธิ</span>
                        <span
                          className={`text-sm sm:text-base font-semibold tabular-nums leading-tight mt-0.5 ${
                            combinedSummary.net > 0
                              ? 'text-[#15803D]'
                              : combinedSummary.net < 0
                                ? 'text-[#B91C1C]'
                                : 'text-[#18181B]'
                          }`}
                        >
                          {formatCurrency(combinedSummary.net, {
                            compact: true,
                            showSign: combinedSummary.net > 0,
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#15803D]"
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#18181B]">รายรับ</span>
                          </div>
                          <span className="tabular-nums text-[#15803D] font-semibold whitespace-nowrap shrink-0">
                            {formatCurrency(combinedSummary.income, { compact: true })}{' '}
                            <span className="text-xs font-medium text-[#64748B]">
                              ({combinedSummary.incomeShare}%)
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-[#EFEFEA] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#15803D] transition-all"
                            style={{ width: `${Math.min(100, combinedSummary.incomeShare)}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#B91C1C]"
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#18181B]">รายจ่าย</span>
                          </div>
                          <span className="tabular-nums text-[#B91C1C] font-semibold whitespace-nowrap shrink-0">
                            {formatCurrency(combinedSummary.expense, { compact: true })}{' '}
                            <span className="text-xs font-medium text-[#64748B]">
                              ({combinedSummary.expenseShare}%)
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-[#EFEFEA] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#B91C1C] transition-all"
                            style={{ width: `${Math.min(100, combinedSummary.expenseShare)}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#E6E6E1] flex items-center justify-between gap-2 text-sm">
                        <span className="text-[#64748B]">คงเหลือสุทธิ</span>
                        <span
                          className={`font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                            combinedSummary.net > 0
                              ? 'text-[#15803D]'
                              : combinedSummary.net < 0
                                ? 'text-[#B91C1C]'
                                : 'text-[#18181B]'
                          }`}
                        >
                          {formatCurrency(combinedSummary.net, {
                            compact: true,
                            showSign: combinedSummary.net > 0,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Compact top categories grouped by income & expense */}
                  <div className="pt-4 border-t border-[#E6E6E1] grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-xs font-semibold text-[#15803D] mb-2">หมวดหมู่รายรับ</h3>
                      {combinedSummary.incomeBreakdown.items.length === 0 ? (
                        <p className="text-xs text-[#94A3B8]">ไม่มีรายรับในเดือนนี้</p>
                      ) : (
                        <div className="space-y-1.5">
                          {combinedSummary.incomeBreakdown.items.slice(0, 5).map((item) => (
                            <div
                              key={item.categoryId ?? 'none'}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: item.color }}
                                  aria-hidden="true"
                                />
                                <span className="text-[#18181B] truncate">{item.name}</span>
                              </div>
                              <span className="tabular-nums text-[#18181B] font-medium whitespace-nowrap shrink-0">
                                {formatCurrency(item.amount, { compact: true })}{' '}
                                <span className="text-[#64748B]">({item.percentage}%)</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold text-[#B91C1C] mb-2">หมวดหมู่รายจ่าย</h3>
                      {combinedSummary.expenseBreakdown.items.length === 0 ? (
                        <p className="text-xs text-[#94A3B8]">ไม่มีรายจ่ายในเดือนนี้</p>
                      ) : (
                        <div className="space-y-1.5">
                          {combinedSummary.expenseBreakdown.items.slice(0, 5).map((item) => (
                            <div
                              key={item.categoryId ?? 'none'}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: item.color }}
                                  aria-hidden="true"
                                />
                                <span className="text-[#18181B] truncate">{item.name}</span>
                              </div>
                              <span className="tabular-nums text-[#18181B] font-medium whitespace-nowrap shrink-0">
                                {formatCurrency(item.amount, { compact: true })}{' '}
                                <span className="text-[#64748B]">({item.percentage}%)</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            ) : breakdown.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#94A3B8]">
                ยังไม่มีข้อมูล{chartType === 'expense' ? 'รายจ่าย' : 'รายรับ'}ในเดือนนี้
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdown.items}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={2}
                      >
                        {breakdown.items.map((item) => (
                          <Cell key={item.categoryId ?? 'none'} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown) => [formatCurrency(val), 'จำนวนเงิน']}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E6E6E1',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-3">
                  {breakdown.items.map((item) => (
                    <div key={item.categoryId ?? 'none'}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#18181B] truncate">{item.name}</span>
                        </div>
                        <span className="tabular-nums text-[#18181B] font-medium whitespace-nowrap shrink-0">
                          {formatCurrency(item.amount, { compact: true })}{' '}
                          <span className="text-xs text-[#64748B]">({item.percentage}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-[#EFEFEA] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, item.percentage)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Search & Filters + Transaction List */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[#18181B]">
              รายการประจำเดือน {formatThaiMonth(monthKey)}
            </h2>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาหมายเหตุ หมวดหมู่ หรือกระเป๋า..."
                  className="w-full min-h-[42px] pl-10 pr-9 rounded-xl bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="ล้างคำค้นหา"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                <select
                  aria-label="กรองตามประเภท"
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as 'all' | TransactionType)}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] shrink-0"
                >
                  <option value="all">ทุกประเภท</option>
                  <option value="expense">รายจ่าย</option>
                  <option value="income">รายรับ</option>
                  <option value="transfer">โอนเงิน</option>
                </select>

                <select
                  aria-label="กรองตามกระเป๋า"
                  value={filterWallet}
                  onChange={(e) => setFilterWallet(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] shrink-0"
                >
                  <option value="all">ทุกกระเป๋า</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="กรองตามหมวดหมู่"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] shrink-0"
                >
                  <option value="all">ทุกหมวดหมู่</option>
                  <option value="uncategorized">ไม่มีหมวดหมู่</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <EmptyState
                icon={<WalletIcon className="w-6 h-6" />}
                title="ไม่พบรายการในเดือนนี้"
                description="เพิ่มรายการรายรับ รายจ่าย หรือโอนเงินระหว่างกระเป๋าของคุณ"
                actionLabel="บันทึกรายการ"
                onAction={handleOpenNewTx}
              />
            ) : (
              <div className="bg-white border border-[#E6E6E1] rounded-2xl divide-y divide-[#E6E6E1]">
                {filteredTransactions.map((tx) => {
                  const sourceWallet = walletMap.get(tx.wallet_id);
                  const destWallet = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) : null;
                  const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
                  const isTransfer = tx.type === 'transfer';

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setEditingTx(tx);
                        setTxSheetOpen(true);
                      }}
                      className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-[#F6F6F4]/70 transition-colors"
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: isTransfer
                            ? '#F1F5F9'
                            : cat
                              ? cat.color
                              : '#94A3B8',
                          color: isTransfer ? '#475569' : '#FFFFFF',
                        }}
                      >
                        {isTransfer ? (
                          <ArrowLeftRight className="w-4 h-4" />
                        ) : (
                          <DynamicIcon name={cat?.icon ?? 'tag'} className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#18181B] truncate">
                          {isTransfer
                            ? `${sourceWallet?.name ?? 'กระเป๋า'} → ${destWallet?.name ?? 'กระเป๋า'}`
                            : tx.note || (cat ? cat.name : 'ไม่มีหมวดหมู่')}
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748B] tabular-nums truncate">
                          {isTransfer ? (
                            <>
                              <span>โอนเงิน</span>
                              <span aria-hidden="true"> · </span>
                              <span>{formatThaiDate(tx.transaction_date)}</span>
                              {tx.note ? (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>{tx.note}</span>
                                </>
                              ) : null}
                            </>
                          ) : (
                            <>
                              <span>{cat ? cat.name : 'ไม่มีหมวดหมู่'}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{sourceWallet?.name ?? 'กระเป๋า'}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{formatThaiDate(tx.transaction_date)}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <span
                        className={`text-sm sm:text-base font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                          tx.type === 'income'
                            ? 'text-[#15803D]'
                            : tx.type === 'expense'
                              ? 'text-[#B91C1C]'
                              : 'text-[#475569]'
                        }`}
                      >
                        {tx.type === 'income' && '+'}
                        {tx.type === 'expense' && '-'}
                        {formatCurrency(tx.amount, { compact: true })}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <TransactionSheet
        open={txSheetOpen}
        onClose={() => setTxSheetOpen(false)}
        wallets={wallets}
        categories={categories}
        editingTx={editingTx}
        saving={saving}
        onSave={handleSaveTransaction}
        onDelete={(tx) =>
          setConfirmState({
            open: true,
            kind: 'transaction',
            id: tx.id,
            title: 'ลบรายการนี้ใช่ไหม?',
            description: `รายการจำนวน ${formatCurrency(tx.amount)} วันที่ ${formatThaiDate(tx.transaction_date)} จะถูกลบออกถาวร`,
          })
        }
      />

      <WalletManagerSheet
        open={walletSheetOpen}
        onClose={() => setWalletSheetOpen(false)}
        wallets={wallets}
        balances={walletBalances}
        onCreate={handleCreateWallet}
        onUpdate={handleUpdateWallet}
        onReorder={(reordered) => void handleReorderWallets(reordered)}
        onDelete={(w) =>
          setConfirmState({
            open: true,
            kind: 'wallet',
            id: w.id,
            title: `ลบกระเป๋า "${w.name}"?`,
            description:
              'คำเตือน: การลบกระเป๋าเงินนี้จะลบรายการรายรับ รายจ่าย และโอนเงินทั้งหมดที่เชื่อมโยงกับกระเป๋านี้ด้วย',
          })
        }
      />

      <FinanceCategoryManagerSheet
        open={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        categories={categories}
        onCreate={handleCreateCategory}
        onUpdate={handleUpdateCategory}
        onDelete={(cat) =>
          setConfirmState({
            open: true,
            kind: 'category',
            id: cat.id,
            title: `ลบหมวดหมู่ "${cat.name}"?`,
            description: 'รายการเก่าที่ใช้หมวดหมู่นี้จะไม่ถูกลบ แต่จะแสดงเป็น "ไม่มีหมวดหมู่"',
          })
        }
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel="ลบ"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
