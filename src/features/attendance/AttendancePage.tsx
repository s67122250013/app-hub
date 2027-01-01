import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatThaiDate } from '../../lib/date';
import { formatAmount, toNumber } from '../../lib/format';
import {
  computeAbsenceBreakdown,
  computeSubjectSummaries,
  sortUrgentSubjects,
} from '../../lib/calculations';
import {
  ABSENCE_TYPE_META,
  type AbsenceRecord,
  type AbsenceType,
  type Subject,
} from '../../types/database';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, LoadingSkeleton } from '../../components/ui/FeedbackStates';
import { useToast } from '../../components/ui/Toast';
import { AbsenceRecordSheet, SubjectSheet } from './AttendanceSheets';
import { SortableSubjectCard } from './SortableSubjectCard';

type AttendanceTab = 'dashboard' | 'history' | 'subjects';

export function AttendancePage({ userId }: { userId: string }) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<AttendanceTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [records, setRecords] = useState<AbsenceRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters for history
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  // Sheets & modals
  const [subjectSheetOpen, setSubjectSheetOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [recordSheetOpen, setRecordSheetOpen] = useState(false);
  const [defaultRecordSubjectId, setDefaultRecordSubjectId] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<AbsenceRecord | null>(null);
  const [detailSubjectId, setDetailSubjectId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    kind: 'subject' | 'record';
    id: string;
    title: string;
    description: string;
  }>({ open: false, kind: 'record', id: '', title: '', description: '' });
  const [deleting, setDeleting] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [sRes, rRes] = await Promise.all([
        supabase
          .from('subjects')
          .select('id,user_id,name,code,max_quota,color,sort_order,created_at,updated_at')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('absence_records')
          .select('id,user_id,subject_id,type,amount,record_date,note,created_at')
          .order('record_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (sRes.error || rRes.error) {
        setErrorMsg((sRes.error || rRes.error)?.message ?? 'โหลดข้อมูลไม่สำเร็จ');
        return;
      }

      setSubjects(
        (sRes.data ?? []).map((s) => ({
          ...s,
          max_quota: toNumber(s.max_quota),
        })) as Subject[],
      );
      setRecords(
        (rRes.data ?? []).map((r) => ({
          ...r,
          amount: toNumber(r.amount),
        })) as AbsenceRecord[],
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

  const subjectMap = useMemo(() => {
    const m = new Map<string, Subject>();
    for (const s of subjects) m.set(s.id, s);
    return m;
  }, [subjects]);

  const summaries = useMemo(() => computeSubjectSummaries(subjects, records), [subjects, records]);
  const summaryMap = useMemo(() => {
    const m = new Map(summaries.map((s) => [s.subject.id, s]));
    return m;
  }, [summaries]);

  const urgentSummaries = useMemo(() => sortUrgentSubjects(summaries), [summaries]);
  const breakdown = useMemo(() => computeAbsenceBreakdown(records), [records]);

  const chartData = useMemo(
    () =>
      (['absent', 'sick', 'leave', 'late'] as AbsenceType[]).map((t) => ({
        key: t,
        name: ABSENCE_TYPE_META[t].label,
        value: breakdown.byType[t],
        color: ABSENCE_TYPE_META[t].color,
      })),
    [breakdown],
  );

  const urgentCount = summaries.filter((s) => s.percentage >= 75).length;
  const overCount = summaries.filter((s) => s.percentage >= 100).length;

  const filteredHistory = useMemo(
    () =>
      records.filter((r) => {
        if (filterSubject !== 'all' && r.subject_id !== filterSubject) return false;
        if (filterType !== 'all' && r.type !== filterType) return false;
        return true;
      }),
    [records, filterSubject, filterType],
  );

  const detailSubject = detailSubjectId ? subjectMap.get(detailSubjectId) ?? null : null;
  const detailSummary = detailSubjectId ? summaryMap.get(detailSubjectId) ?? null : null;
  const detailRecords = useMemo(
    () => (detailSubjectId ? records.filter((r) => r.subject_id === detailSubjectId) : []),
    [detailSubjectId, records],
  );

  const openQuickRecord = (subjectId?: string) => {
    if (subjects.length === 0) {
      showToast('กรุณาเพิ่มรายวิชาก่อนบันทึกเวลาเรียน', 'info');
      setEditingSubject(null);
      setSubjectSheetOpen(true);
      return;
    }
    setEditingRecord(null);
    setDefaultRecordSubjectId(subjectId ?? subjects[0].id);
    setRecordSheetOpen(true);
  };

  const handleSaveSubject = async (payload: {
    name: string;
    code: string;
    max_quota: number;
    color: string;
  }) => {
    if (!supabase) return;
    setSaving(true);
    try {
      if (editingSubject) {
        const { error } = await supabase
          .from('subjects')
          .update(payload)
          .eq('id', editingSubject.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('แก้ไขรายวิชาแล้ว');
      } else {
        const nextOrder =
          subjects.length > 0 ? Math.max(...subjects.map((s) => s.sort_order)) + 1 : 0;
        const { error } = await supabase.from('subjects').insert({
          user_id: userId,
          ...payload,
          sort_order: nextOrder,
        });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('เพิ่มรายวิชาแล้ว');
      }
      setSubjectSheetOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRecord = async (payload: {
    subject_id: string;
    type: AbsenceType;
    amount: number;
    record_date: string;
    note: string;
  }) => {
    if (!supabase) return;
    setSaving(true);
    try {
      if (editingRecord) {
        const { error } = await supabase
          .from('absence_records')
          .update(payload)
          .eq('id', editingRecord.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('แก้ไขรายการแล้ว');
      } else {
        const { error } = await supabase.from('absence_records').insert({
          user_id: userId,
          ...payload,
        });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('บันทึกเวลาเรียนแล้ว');
      }
      setRecordSheetOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!supabase) return;
    setDeleting(true);
    try {
      if (confirmState.kind === 'subject') {
        const { error } = await supabase.from('subjects').delete().eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        if (detailSubjectId === confirmState.id) setDetailSubjectId(null);
        showToast('ลบรายวิชาแล้ว');
      } else {
        const { error } = await supabase
          .from('absence_records')
          .delete()
          .eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('ลบรายการแล้ว');
      }
      setConfirmState((prev) => ({ ...prev, open: false }));
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !supabase) return;

    const oldIndex = subjects.findIndex((s) => s.id === active.id);
    const newIndex = subjects.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(subjects, oldIndex, newIndex).map((s, idx) => ({
      ...s,
      sort_order: idx,
    }));
    const prev = subjects;
    setSubjects(reordered);

    const updates = await Promise.all(
      reordered.map((s) =>
        supabase!.from('subjects').update({ sort_order: s.sort_order }).eq('id', s.id),
      ),
    );
    if (updates.some((u) => u.error)) {
      setSubjects(prev);
      showToast('บันทึกลำดับรายวิชาไม่สำเร็จ', 'error');
    } else {
      showToast('บันทึกลำดับรายวิชาแล้ว');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-8 pb-28 md:pb-12">
      {/* Compact header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[#18181B]">เวลาเรียน</h1>
          <p className="mt-0.5 text-xs md:text-sm text-[#64748B] tabular-nums">
            {subjects.length} รายวิชา · รวม {formatAmount(breakdown.total)} ครั้ง
            {overCount > 0 ? ` · เกินโควตา ${overCount}` : urgentCount > 0 ? ` · ใกล้เต็ม ${urgentCount}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (tab === 'subjects') {
              setEditingSubject(null);
              setSubjectSheetOpen(true);
            } else {
              openQuickRecord();
            }
          }}
          className="min-h-[42px] px-3.5 md:px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{tab === 'subjects' ? 'เพิ่มวิชา' : 'บันทึก'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="มุมมองระบบเวลาเรียน"
        className="mt-4 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EBEBE6] max-w-md"
      >
        {(
          [
            { id: 'dashboard', label: 'ภาพรวม' },
            { id: 'history', label: 'ประวัติ' },
            { id: 'subjects', label: 'รายวิชา' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[38px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-white text-[#18181B]'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            {item.label}
          </button>
        ))}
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
      ) : tab === 'dashboard' ? (
        <div className="mt-5 space-y-5">
          {/* Urgent Subjects first above the fold */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-[#18181B]">รายวิชาเรียงตามโควตาที่ใช้</h2>
              <button
                type="button"
                onClick={() => setTab('subjects')}
                className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
              >
                จัดการรายวิชา
              </button>
            </div>
            {urgentSummaries.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="w-6 h-6" />}
                title="ยังไม่มีรายวิชา"
                description="เพิ่มรายวิชาพร้อมโควตาการขาด/ลา/ป่วย/สาย เพื่อเริ่มติดตามเวลาเรียน"
                actionLabel="เพิ่มรายวิชาแรก"
                onAction={() => {
                  setEditingSubject(null);
                  setSubjectSheetOpen(true);
                }}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {urgentSummaries.slice(0, 6).map((item) => {
                  const color =
                    item.status === 'danger'
                      ? '#B91C1C'
                      : item.status === 'warning'
                        ? '#C2410C'
                        : item.subject.color;
                  return (
                    <div
                      key={item.subject.id}
                      className="bg-white border border-[#E6E6E1] rounded-2xl p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailSubjectId(item.subject.id)}
                          className="min-w-0 text-left flex-1"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.subject.color }}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-semibold text-[#18181B] truncate">
                              {item.subject.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                            {formatAmount(item.totalUsed)} / {formatAmount(item.subject.max_quota)} ครั้ง
                            {' · '}
                            {item.status === 'danger'
                              ? 'เกินโควตา'
                              : item.status === 'warning'
                                ? 'ใกล้เต็มโควตา'
                                : `เหลือ ${formatAmount(item.remaining)} ครั้ง`}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => openQuickRecord(item.subject.id)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-medium hover:bg-[#DBEAFE] whitespace-nowrap shrink-0"
                        >
                          + บันทึก
                        </button>
                      </div>
                      <div className="mt-3 h-2 rounded-full bg-[#EFEFEA] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, item.percentage)}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-end text-xs font-medium tabular-nums">
                        <span
                          className={
                            item.status === 'danger'
                              ? 'text-[#B91C1C]'
                              : item.status === 'warning'
                                ? 'text-[#C2410C]'
                                : 'text-[#64748B]'
                          }
                        >
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Breakdown chart & counts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E6E6E1] rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-[#18181B]">สรุปแยกตามประเภท</h2>
              <div className="grid grid-cols-4 gap-2 mt-4 mb-4">
                {chartData.map((item) => (
                  <div key={item.key} className="text-center py-2 rounded-xl bg-[#F6F6F4]">
                    <p className="text-xs text-[#64748B]">{item.name}</p>
                    <p
                      className="mt-1 text-lg font-semibold tabular-nums"
                      style={{ color: item.color }}
                    >
                      {formatAmount(item.value)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val: unknown) => [`${formatAmount(val)} ครั้ง`, 'จำนวน']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E6E6E1',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={44}>
                      {chartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent history */}
            <div className="bg-white border border-[#E6E6E1] rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold text-[#18181B]">ประวัติล่าสุด</h2>
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
                >
                  ดูทั้งหมด
                </button>
              </div>
              {records.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#94A3B8]">
                  ยังไม่มีประวัติการขาด ลา ป่วย หรือสาย
                </p>
              ) : (
                <div className="divide-y divide-[#E6E6E1]">
                  {records.slice(0, 5).map((r) => {
                    const subj = subjectMap.get(r.subject_id);
                    const meta = ABSENCE_TYPE_META[r.type];
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setEditingRecord(r);
                          setDefaultRecordSubjectId(r.subject_id);
                          setRecordSheetOpen(true);
                        }}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F6F6F4]/60 -mx-2 px-2 rounded-xl transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#18181B] truncate">
                            {subj?.name ?? 'รายวิชา'}
                          </p>
                          <p className="text-xs text-[#64748B] tabular-nums truncate">
                            {meta.label} · {formatThaiDate(r.record_date)}
                            {r.note ? ` · ${r.note}` : ''}
                          </p>
                        </div>
                        <span
                          className="text-sm font-semibold tabular-nums shrink-0"
                          style={{ color: meta.color }}
                        >
                          {formatAmount(r.amount)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : tab === 'history' ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="กรองตามรายวิชา"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="all">ทุกวิชา</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="กรองตามประเภท"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="all">ทุกประเภท</option>
              {(['absent', 'sick', 'leave', 'late'] as AbsenceType[]).map((t) => (
                <option key={t} value={t}>
                  {ABSENCE_TYPE_META[t].label}
                </option>
              ))}
            </select>
          </div>

          {filteredHistory.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="w-6 h-6" />}
              title="ไม่พบประวัติที่ตรงเงื่อนไข"
              description="ลองเปลี่ยนตัวกรอง หรือกดบันทึกเวลาเรียนรายการใหม่"
              actionLabel="บันทึกเวลาเรียน"
              onAction={() => openQuickRecord()}
            />
          ) : (
            <div className="bg-white border border-[#E6E6E1] rounded-2xl divide-y divide-[#E6E6E1]">
              {filteredHistory.map((r) => {
                const subj = subjectMap.get(r.subject_id);
                const meta = ABSENCE_TYPE_META[r.type];
                return (
                  <div
                    key={r.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#18181B] truncate">
                        {subj?.name ?? 'รายวิชา'}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                        <span style={{ color: meta.color }} className="font-medium">
                          {meta.label}
                        </span>
                        {' · '}
                        {formatAmount(r.amount)} ครั้ง · {formatThaiDate(r.record_date)}
                      </p>
                      {r.note && (
                        <p className="mt-1 text-xs text-[#64748B] break-words">{r.note}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`แก้ไขรายการวันที่ ${formatThaiDate(r.record_date)}`}
                        onClick={() => {
                          setEditingRecord(r);
                          setDefaultRecordSubjectId(r.subject_id);
                          setRecordSheetOpen(true);
                        }}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#18181B] hover:bg-[#F6F6F4]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`ลบรายการวันที่ ${formatThaiDate(r.record_date)}`}
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            kind: 'record',
                            id: r.id,
                            title: 'ลบประวัตินี้ใช่ไหม?',
                            description: `รายการ${meta.label} ${formatAmount(r.amount)} ครั้ง วันที่ ${formatThaiDate(r.record_date)} จะถูกลบออกถาวร`,
                          })
                        }
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {subjects.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="w-6 h-6" />}
              title="ยังไม่มีรายวิชา"
              description="เพิ่มรายวิชาแรกของคุณเพื่อเริ่มใช้งานระบบบันทึกเวลาเรียน"
              actionLabel="เพิ่มรายวิชา"
              onAction={() => {
                setEditingSubject(null);
                setSubjectSheetOpen(true);
              }}
            />
          ) : (
            <>
              <p className="text-xs text-[#64748B]">
                กดค้างที่ไอคอนจุดด้านซ้ายเพื่อจัดลำดับรายวิชา แตะการ์ดเพื่อดูรายละเอียด
              </p>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={(e) => void handleDragEnd(e)}
              >
                <SortableContext
                  items={subjects.map((s) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-3">
                    {subjects.map((subj) => {
                      const summary = summaryMap.get(subj.id);
                      if (!summary) return null;
                      return (
                        <SortableSubjectCard
                          key={subj.id}
                          summary={summary}
                          onQuickRecord={(id) => openQuickRecord(id)}
                          onOpenDetail={(id) => setDetailSubjectId(id)}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            </>
          )}
        </div>
      )}

      {/* Subject Detail Sheet */}
      <BottomSheet
        open={Boolean(detailSubject && detailSummary)}
        onClose={() => setDetailSubjectId(null)}
        title={detailSubject?.name ?? ''}
        subtitle={
          detailSubject && detailSummary
            ? `${detailSubject.code ? `${detailSubject.code} · ` : ''}ใช้ไป ${formatAmount(detailSummary.totalUsed)} / ${formatAmount(detailSubject.max_quota)} ครั้ง (${detailSummary.percentage.toFixed(1)}%)`
            : undefined
        }
        footer={
          detailSubject ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubject(detailSubject);
                    setSubjectSheetOpen(true);
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm font-medium text-[#18181B] hover:bg-[#F6F6F4] inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-4 h-4" />
                  <span>แก้ไข</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      kind: 'subject',
                      id: detailSubject.id,
                      title: `ลบวิชา "${detailSubject.name}"?`,
                      description:
                        'การลบรายวิชาจะลบประวัติการขาด ลา ป่วย สาย ทั้งหมดที่ผูกกับวิชานี้ด้วย',
                    })
                  }
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#FECACA] text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>ลบ</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => openQuickRecord(detailSubject.id)}
                className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>บันทึก</span>
              </button>
            </div>
          ) : undefined
        }
      >
        {detailSummary && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2">
              {(['absent', 'sick', 'leave', 'late'] as AbsenceType[]).map((t) => (
                <div key={t} className="rounded-xl bg-[#F6F6F4] p-2.5 text-center">
                  <p className="text-xs text-[#64748B]">{ABSENCE_TYPE_META[t].label}</p>
                  <p
                    className="mt-0.5 text-base font-semibold tabular-nums"
                    style={{ color: ABSENCE_TYPE_META[t].color }}
                  >
                    {formatAmount(detailSummary.byType[t])}
                  </p>
                </div>
              ))}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#18181B] mb-2">ประวัติของวิชานี้</h3>
              {detailRecords.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#94A3B8]">ยังไม่มีบันทึกในวิชานี้</p>
              ) : (
                <div className="divide-y divide-[#E6E6E1] border border-[#E6E6E1] rounded-xl overflow-hidden">
                  {detailRecords.map((r) => {
                    const meta = ABSENCE_TYPE_META[r.type];
                    return (
                      <div key={r.id} className="px-3.5 py-3 flex items-center justify-between gap-2 bg-white">
                        <div className="min-w-0">
                          <p className="text-sm text-[#18181B] tabular-nums">
                            <span className="font-medium" style={{ color: meta.color }}>
                              {meta.label}
                            </span>
                            {' · '}
                            {formatAmount(r.amount)} ครั้ง · {formatThaiDate(r.record_date)}
                          </p>
                          {r.note && (
                            <p className="text-xs text-[#64748B] mt-0.5 break-words">{r.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="แก้ไขรายการ"
                            onClick={() => {
                              setEditingRecord(r);
                              setDefaultRecordSubjectId(r.subject_id);
                              setRecordSheetOpen(true);
                            }}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F6F6F4]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="ลบรายการ"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                kind: 'record',
                                id: r.id,
                                title: 'ลบประวัตินี้ใช่ไหม?',
                                description: `รายการ${meta.label} ${formatAmount(r.amount)} ครั้ง วันที่ ${formatThaiDate(r.record_date)}`,
                              })
                            }
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      <SubjectSheet
        open={subjectSheetOpen}
        onClose={() => setSubjectSheetOpen(false)}
        editingSubject={editingSubject}
        saving={saving}
        onSave={handleSaveSubject}
      />

      <AbsenceRecordSheet
        open={recordSheetOpen}
        onClose={() => setRecordSheetOpen(false)}
        subjects={subjects}
        defaultSubjectId={defaultRecordSubjectId}
        editingRecord={editingRecord}
        saving={saving}
        onSave={handleSaveRecord}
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
