import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  LogOut,
  NotebookPen,
  Pencil,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  formatThaiDate,
  formatThaiMonth,
  getBangkokCurrentMonth,
  getBangkokGreeting,
  getBangkokToday,
} from '../../lib/date';
import { formatAmount, formatCurrency, toNumber } from '../../lib/format';
import {
  computeAbsenceBreakdown,
  computeMonthlySummary,
  computeNoteHubStats,
  computeSubjectSummaries,
  computeTotalNetBalance,
} from '../../lib/calculations';
import type {
  AbsenceRecord,
  Note,
  Subject,
  Transaction,
  Wallet as WalletRow,
} from '../../types/database';
import { AppBrandMark } from '../../components/ui/Navigation';
import { PWAInstallButton } from '../../components/ui/PWAControls';
import { LoadingSkeleton } from '../../components/ui/FeedbackStates';

interface HubSummary {
  urgentSubjects: number;
  overSubjects: number;
  totalAbsences: number;
  subjectCount: number;
  pinnedNotes: number;
  dueNotes: number;
  overdueNotes: number;
  netBalance: number;
  monthExpense: number;
  walletCount: number;
}

export function HubHome({
  displayName,
  onEditDisplayName,
  onRequestSignOut,
}: {
  displayName: string;
  onEditDisplayName: () => void;
  onRequestSignOut: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<HubSummary | null>(null);

  const today = getBangkokToday();
  const currentMonth = getBangkokCurrentMonth();

  const loadSummary = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const [subjectsRes, absencesRes, notesRes, walletsRes, txRes] = await Promise.all([
        supabase.from('subjects').select('id,user_id,name,code,max_quota,color,sort_order,created_at,updated_at'),
        supabase.from('absence_records').select('id,user_id,subject_id,type,amount,record_date,note,created_at'),
        supabase
          .from('notes')
          .select('id,user_id,category_id,title,content,checklist,card_color,is_pinned,due_date,is_archived,deleted_at,created_at,updated_at')
          .is('deleted_at', null)
          .eq('is_archived', false),
        supabase.from('wallets').select('id,user_id,name,initial_balance,icon,color,sort_order,created_at,updated_at'),
        supabase.from('transactions').select('id,user_id,type,amount,wallet_id,to_wallet_id,category_id,note,transaction_date,created_at,updated_at'),
      ]);

      const firstError =
        subjectsRes.error ||
        absencesRes.error ||
        notesRes.error ||
        walletsRes.error ||
        txRes.error;

      if (firstError) {
        setErrorMsg(firstError.message);
        setLoading(false);
        return;
      }

      const subjects = (subjectsRes.data ?? []).map((s) => ({
        ...s,
        max_quota: toNumber(s.max_quota),
      })) as Subject[];
      const absences = (absencesRes.data ?? []).map((a) => ({
        ...a,
        amount: toNumber(a.amount),
      })) as AbsenceRecord[];
      const notes = (notesRes.data ?? []) as Note[];
      const wallets = (walletsRes.data ?? []).map((w) => ({
        ...w,
        initial_balance: toNumber(w.initial_balance),
      })) as WalletRow[];
      const transactions = (txRes.data ?? []).map((t) => ({
        ...t,
        amount: toNumber(t.amount),
      })) as Transaction[];

      const subjectSummaries = computeSubjectSummaries(subjects, absences);
      const urgentSubjects = subjectSummaries.filter((s) => s.percentage >= 75).length;
      const overSubjects = subjectSummaries.filter((s) => s.percentage >= 100).length;
      const absenceBreakdown = computeAbsenceBreakdown(absences);
      const noteStats = computeNoteHubStats(notes, today);
      const netBalance = computeTotalNetBalance(wallets, transactions);
      const monthStats = computeMonthlySummary(transactions, currentMonth);

      setSummary({
        urgentSubjects,
        overSubjects,
        totalAbsences: absenceBreakdown.total,
        subjectCount: subjects.length,
        pinnedNotes: noteStats.pinnedCount,
        dueNotes: noteStats.dueCount,
        overdueNotes: noteStats.overdueCount,
        netBalance,
        monthExpense: monthStats.expense,
        walletCount: wallets.length,
      });
    } catch {
      setErrorMsg('ไม่สามารถโหลดข้อมูลภาพรวมได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLoading(false);
    }
  }, [currentMonth, today]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const greeting = getBangkokGreeting();

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-8 pb-28 md:pb-12">
      {/* Mobile compact brand bar */}
      <div className="flex md:hidden items-center justify-between gap-3 pb-4 mb-4 border-b border-[#E6E6E1]">
        <div className="flex items-center gap-2.5 min-w-0">
          <AppBrandMark />
          <span className="text-base font-bold text-[#18181B] truncate">App Hub</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onRequestSignOut}
            aria-label="ออกจากระบบ"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6E6E1] bg-white text-[#64748B] hover:text-[#B91C1C]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Greeting header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-[#64748B] tabular-nums">{formatThaiDate(today)}</p>
          <h1 className="mt-1 text-2xl md:text-3xl font-semibold text-[#18181B] leading-tight">
            {greeting}
          </h1>
          <button
            type="button"
            onClick={onEditDisplayName}
            aria-label="แก้ไขชื่อที่แสดง"
            className="mt-1 inline-flex items-center gap-1.5 max-w-full min-h-[32px] -ml-1.5 px-1.5 rounded-lg text-sm font-medium text-[#64748B] hover:text-[#18181B] hover:bg-[#EBEBE6]/70 transition-colors"
          >
            <span className="truncate">{displayName}</span>
            <Pencil className="w-3.5 h-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => void loadSummary()}
          disabled={loading}
          aria-label="รีเฟรชภาพรวม"
          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#E6E6E1] bg-white text-[#64748B] hover:text-[#18181B] transition-colors shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#B91C1C]"
        >
          {errorMsg}
        </div>
      )}

      {loading && !summary ? (
        <div className="mt-6">
          <LoadingSkeleton rows={3} />
        </div>
      ) : summary ? (
        <>
          {/* Quick glance metrics strip */}
          <div className="mt-6 bg-white border border-[#E6E6E1] rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E6E6E1]">
            <div className="p-4 md:p-5">
              <p className="text-xs text-[#64748B]">ยอดเงินรวมทุกกระเป๋า</p>
              <p
                className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                  summary.netBalance < 0 ? 'text-[#B91C1C]' : 'text-[#18181B]'
                }`}
              >
                {formatCurrency(summary.netBalance)}
              </p>
              <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                รายจ่าย {formatThaiMonth(currentMonth)} · {formatCurrency(summary.monthExpense)}
              </p>
            </div>
            <div className="p-4 md:p-5">
              <p className="text-xs text-[#64748B]">วิชาใกล้/เกินโควตา (≥ 75%)</p>
              <p
                className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                  summary.overSubjects > 0
                    ? 'text-[#B91C1C]'
                    : summary.urgentSubjects > 0
                      ? 'text-[#C2410C]'
                      : 'text-[#18181B]'
                }`}
              >
                {summary.urgentSubjects} วิชา
              </p>
              <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                บันทึกขาด/ลา/ป่วย/สาย รวม {formatAmount(summary.totalAbsences)}
              </p>
            </div>
            <div className="p-4 md:p-5">
              <p className="text-xs text-[#64748B]">โน้ตปักหมุดและกำหนดส่ง</p>
              <p className="mt-1.5 text-2xl font-semibold text-[#18181B] tabular-nums">
                {summary.pinnedNotes} ปักหมุด
              </p>
              <p
                className={`mt-1 text-xs tabular-nums ${
                  summary.overdueNotes > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'
                }`}
              >
                ครบกำหนด {summary.dueNotes} รายการ
                {summary.overdueNotes > 0 ? ` · เลยกำหนด ${summary.overdueNotes}` : ''}
              </p>
            </div>
          </div>

          {/* 3 App Cards */}
          <h2 className="mt-8 mb-3 text-sm font-semibold text-[#64748B]">ระบบทั้งหมด</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              to="/attendance"
              className="group bg-white border border-[#E6E6E1] hover:border-[#2563EB]/50 rounded-2xl p-5 flex flex-col transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#18181B]">เวลาเรียน</h3>
              <p className="mt-1 text-sm text-[#64748B] leading-relaxed">
                ติดตามโควตาการขาด ป่วย ลากิจ และสาย แยกรายวิชา
              </p>
              <div className="mt-4 pt-3.5 border-t border-[#E6E6E1] text-xs text-[#64748B] tabular-nums flex items-center justify-between gap-2">
                <span>{summary.subjectCount} รายวิชา</span>
                <span
                  className={
                    summary.overSubjects > 0
                      ? 'text-[#B91C1C] font-medium'
                      : summary.urgentSubjects > 0
                        ? 'text-[#C2410C] font-medium'
                        : 'text-[#15803D] font-medium'
                  }
                >
                  {summary.overSubjects > 0
                    ? `เกินโควตา ${summary.overSubjects} วิชา`
                    : summary.urgentSubjects > 0
                      ? `ต้องระวัง ${summary.urgentSubjects} วิชา`
                      : 'อยู่ในเกณฑ์ปกติ'}
                </span>
              </div>
            </Link>

            <Link
              to="/notes"
              className="group bg-white border border-[#E6E6E1] hover:border-[#C2410C]/45 rounded-2xl p-5 flex flex-col transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#FDF8EC] text-[#C2410C] flex items-center justify-center shrink-0">
                  <NotebookPen className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#C2410C] group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#18181B]">จดบันทึก</h3>
              <p className="mt-1 text-sm text-[#64748B] leading-relaxed">
                โน้ต เช็กลิสต์ ปักหมุด หมวดหมู่ วันครบกำหนด และถังขยะ
              </p>
              <div className="mt-4 pt-3.5 border-t border-[#E6E6E1] text-xs text-[#64748B] tabular-nums flex items-center justify-between gap-2">
                <span>ปักหมุด {summary.pinnedNotes} โน้ต</span>
                <span className={summary.overdueNotes > 0 ? 'text-[#B91C1C] font-medium' : ''}>
                  มีกำหนดส่ง {summary.dueNotes} โน้ต
                </span>
              </div>
            </Link>

            <Link
              to="/finance"
              className="group bg-white border border-[#E6E6E1] hover:border-[#0F766E]/45 rounded-2xl p-5 flex flex-col transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0F766E] group-hover:translate-x-0.5 transition-all" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#18181B]">รายรับ–รายจ่าย</h3>
              <p className="mt-1 text-sm text-[#64748B] leading-relaxed">
                จัดการหลายกระเป๋า โอนเงินระหว่างบัญชี และดูกราฟรายเดือน
              </p>
              <div className="mt-4 pt-3.5 border-t border-[#E6E6E1] text-xs text-[#64748B] tabular-nums flex items-center justify-between gap-2">
                <span>{summary.walletCount} กระเป๋าเงิน</span>
                <span className="font-medium text-[#18181B]">
                  {formatCurrency(summary.netBalance, { compact: true })}
                </span>
              </div>
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
