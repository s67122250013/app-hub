import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getBangkokToday } from '../../lib/date';
import { parsePositiveDecimal } from '../../lib/format';
import {
  ABSENCE_TYPE_META,
  SWATCH_COLORS,
  type AbsenceRecord,
  type AbsenceType,
  type Subject,
} from '../../types/database';

/* ======================== Subject Form Sheet ======================== */

interface SubjectSheetProps {
  open: boolean;
  onClose: () => void;
  editingSubject: Subject | null;
  saving: boolean;
  onSave: (payload: { name: string; code: string; max_quota: number; color: string }) => Promise<void>;
}

export function SubjectSheet({
  open,
  onClose,
  editingSubject,
  saving,
  onSave,
}: SubjectSheetProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [maxQuota, setMaxQuota] = useState('3');
  const [color, setColor] = useState(SWATCH_COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSubject) {
      setName(editingSubject.name);
      setCode(editingSubject.code);
      setMaxQuota(String(editingSubject.max_quota));
      setColor(editingSubject.color);
    } else {
      setName('');
      setCode('');
      setMaxQuota('3');
      setColor(SWATCH_COLORS[0]);
    }
    setError(null);
  }, [open, editingSubject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('กรุณากรอกชื่อวิชา');
      return;
    }
    const parsedQuota = parsePositiveDecimal(maxQuota);
    if (parsedQuota === null) {
      setError('โควตาสูงสุดต้องเป็นตัวเลขมากกว่า 0');
      return;
    }
    setError(null);
    await onSave({
      name: trimmedName,
      code: code.trim(),
      max_quota: parsedQuota,
      color,
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingSubject ? 'แก้ไขรายวิชา' : 'เพิ่มรายวิชาใหม่'}
      subtitle="กำหนดชื่อวิชาและโควตาการขาด/ลา/ป่วย/สายสูงสุด"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[44px] px-4 rounded-xl border border-[#E6E6E1] text-sm font-medium text-[#18181B] hover:bg-[#F6F6F4] disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            form="subject-form"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-medium text-white disabled:opacity-50"
          >
            {saving ? 'กำลังบันทึก...' : editingSubject ? 'บันทึกการแก้ไข' : 'เพิ่มรายวิชา'}
          </button>
        </div>
      }
    >
      <form id="subject-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="subject-name" className="block text-sm font-medium text-[#18181B] mb-1.5">
            ชื่อรายวิชา *
          </label>
          <input
            id="subject-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="เช่น การเขียนโปรแกรมเว็บ"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="subject-code" className="block text-sm font-medium text-[#18181B] mb-1.5">
              รหัสวิชา
            </label>
            <input
              id="subject-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="เช่น CS101"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
          <div>
            <label htmlFor="subject-quota" className="block text-sm font-medium text-[#18181B] mb-1.5">
              โควตาสูงสุด (ครั้ง) *
            </label>
            <input
              id="subject-quota"
              type="text"
              inputMode="decimal"
              value={maxQuota}
              onChange={(e) => setMaxQuota(e.target.value)}
              placeholder="เช่น 3"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm tabular-nums text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-[#18181B] mb-2">สีประจำวิชา</span>
          <div className="flex flex-wrap gap-2.5">
            {SWATCH_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`เลือกสี ${swatch}`}
                onClick={() => setColor(swatch)}
                className={`w-9 h-9 rounded-xl transition-transform ${
                  color === swatch ? 'ring-2 ring-offset-2 ring-[#18181B] scale-105' : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-[#B91C1C]">
            {error}
          </p>
        )}
      </form>
    </BottomSheet>
  );
}

/* ======================== Absence Record Form Sheet ======================== */

interface AbsenceRecordSheetProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  defaultSubjectId: string | null;
  editingRecord: AbsenceRecord | null;
  saving: boolean;
  onSave: (payload: {
    subject_id: string;
    type: AbsenceType;
    amount: number;
    record_date: string;
    note: string;
  }) => Promise<void>;
}

const ABSENCE_TYPES: AbsenceType[] = ['absent', 'sick', 'leave', 'late'];

export function AbsenceRecordSheet({
  open,
  onClose,
  subjects,
  defaultSubjectId,
  editingRecord,
  saving,
  onSave,
}: AbsenceRecordSheetProps) {
  const [subjectId, setSubjectId] = useState('');
  const [type, setType] = useState<AbsenceType>('absent');
  const [amount, setAmount] = useState('1');
  const [recordDate, setRecordDate] = useState(getBangkokToday());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingRecord) {
      setSubjectId(editingRecord.subject_id);
      setType(editingRecord.type);
      setAmount(String(editingRecord.amount));
      setRecordDate(editingRecord.record_date.slice(0, 10));
      setNote(editingRecord.note);
    } else {
      setSubjectId(defaultSubjectId ?? subjects[0]?.id ?? '');
      setType('absent');
      setAmount('1');
      setRecordDate(getBangkokToday());
      setNote('');
    }
    setError(null);
  }, [open, editingRecord, defaultSubjectId, subjects]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      setError('กรุณาเลือกรายวิชา');
      return;
    }
    const parsedAmount = parsePositiveDecimal(amount);
    if (parsedAmount === null) {
      setError('จำนวนครั้งต้องเป็นตัวเลขมากกว่า 0');
      return;
    }
    if (!recordDate) {
      setError('กรุณาเลือกวันที่');
      return;
    }
    setError(null);
    await onSave({
      subject_id: subjectId,
      type,
      amount: parsedAmount,
      record_date: recordDate,
      note: note.trim(),
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingRecord ? 'แก้ไขประวัติการขาดเรียน' : 'บันทึกเวลาเรียน'}
      subtitle="เลือกประเภทการขาด/ป่วย/ลากิจ/สาย (เวลาประเทศไทย)"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[44px] px-4 rounded-xl border border-[#E6E6E1] text-sm font-medium text-[#18181B] hover:bg-[#F6F6F4] disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            form="absence-record-form"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-medium text-white disabled:opacity-50"
          >
            {saving ? 'กำลังบันทึก...' : editingRecord ? 'บันทึกการแก้ไข' : 'บันทึก'}
          </button>
        </div>
      }
    >
      <form id="absence-record-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="rec-subject" className="block text-sm font-medium text-[#18181B] mb-1.5">
            รายวิชา *
          </label>
          <select
            id="rec-subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code ? `${s.code} · ${s.name}` : s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-sm font-medium text-[#18181B] mb-2">ประเภท</span>
          <div className="grid grid-cols-4 gap-2">
            {ABSENCE_TYPES.map((t) => {
              const meta = ABSENCE_TYPE_META[t];
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-white border-[#E6E6E1] text-[#64748B] hover:text-[#18181B]'
                  }`}
                  style={active ? { backgroundColor: meta.color } : undefined}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="rec-amount" className="block text-sm font-medium text-[#18181B] mb-1.5">
              จำนวน (ครั้ง) *
            </label>
            <input
              id="rec-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm tabular-nums text-[#18181B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
            <div className="flex gap-1.5 mt-2">
              {['0.5', '1', '2'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(preset)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-xs font-medium tabular-nums border transition-colors ${
                    amount === preset
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#F6F6F4] text-[#64748B] border-[#E6E6E1] hover:text-[#18181B]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="rec-date" className="block text-sm font-medium text-[#18181B] mb-1.5">
              วันที่ *
            </label>
            <input
              id="rec-date"
              type="date"
              value={recordDate}
              onChange={(e) => setRecordDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E6E6E1] text-sm tabular-nums text-[#18181B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rec-note" className="block text-sm font-medium text-[#18181B] mb-1.5">
            หมายเหตุ (ถ้ามี)
          </label>
          <textarea
            id="rec-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น มีใบรับรองแพทย์ / รถติด"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 resize-none"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-[#B91C1C]">
            {error}
          </p>
        )}
      </form>
    </BottomSheet>
  );
}
