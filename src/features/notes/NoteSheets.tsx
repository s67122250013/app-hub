import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Pencil,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { createLocalId } from '../../lib/format';
import { normalizeChecklist } from '../../lib/calculations';
import { formatThaiDateTime } from '../../lib/date';
import {
  NOTE_CARD_COLORS,
  SWATCH_COLORS,
  type ChecklistItem,
  type Note,
  type NoteCardColor,
  type NoteCategory,
} from '../../types/database';

const CARD_COLOR_KEYS: NoteCardColor[] = [
  'default',
  'sand',
  'sage',
  'sky',
  'lavender',
  'rose',
  'amber',
];

/* ======================== Note Editor Sheet ======================== */

interface NoteEditorSheetProps {
  open: boolean;
  onClose: () => void;
  editingNote: Note | null;
  categories: NoteCategory[];
  saving: boolean;
  onSave: (payload: {
    title: string;
    content: string;
    category_id: string | null;
    checklist: ChecklistItem[];
    card_color: NoteCardColor;
    is_pinned: boolean;
    due_date: string | null;
    is_archived: boolean;
  }) => Promise<void>;
  onSoftDelete?: (note: Note) => void;
}

export function NoteEditorSheet({
  open,
  onClose,
  editingNote,
  categories,
  saving,
  onSave,
  onSoftDelete,
}: NoteEditorSheetProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newCheckText, setNewCheckText] = useState('');
  const [cardColor, setCardColor] = useState<NoteCardColor>('default');
  const [isPinned, setIsPinned] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [isArchived, setIsArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingNote) {
      setTitle(editingNote.title);
      setContent(editingNote.content);
      setCategoryId(editingNote.category_id ?? '');
      setChecklist(normalizeChecklist(editingNote.checklist));
      setCardColor(editingNote.card_color in NOTE_CARD_COLORS ? editingNote.card_color : 'default');
      setIsPinned(editingNote.is_pinned);
      setDueDate(editingNote.due_date ? editingNote.due_date.slice(0, 10) : '');
      setIsArchived(editingNote.is_archived);
    } else {
      setTitle('');
      setContent('');
      setCategoryId('');
      setChecklist([]);
      setCardColor('default');
      setIsPinned(false);
      setDueDate('');
      setIsArchived(false);
    }
    setNewCheckText('');
    setError(null);
  }, [open, editingNote]);

  const addChecklistItem = () => {
    const trimmed = newCheckText.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { id: createLocalId(), text: trimmed, done: false }]);
    setNewCheckText('');
  };

  const toggleItem = (id: string) => {
    setChecklist((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  };

  const updateItemText = (id: string, text: string) => {
    setChecklist((prev) => prev.map((i) => (i.id === id ? { ...i, text } : i)));
  };

  const removeItem = (id: string) => {
    setChecklist((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    // Auto-commit pending checklist input if typed
    const finalChecklist = newCheckText.trim()
      ? [...checklist, { id: createLocalId(), text: newCheckText.trim(), done: false }]
      : checklist;

    if (!trimmedTitle && !trimmedContent && finalChecklist.length === 0) {
      setError('กรุณากรอกหัวข้อ เนื้อหา หรือรายการเช็กลิสต์อย่างน้อยหนึ่งอย่าง');
      return;
    }
    setError(null);
    await onSave({
      title: trimmedTitle,
      content: trimmedContent,
      category_id: categoryId || null,
      checklist: finalChecklist.filter((i) => i.text.trim().length > 0),
      card_color: cardColor,
      is_pinned: isPinned,
      due_date: dueDate || null,
      is_archived: isArchived,
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingNote ? 'แก้ไขโน้ต' : 'สร้างโน้ตใหม่'}
      subtitle={editingNote ? `อัปเดตล่าสุด ${formatThaiDateTime(editingNote.updated_at)}` : undefined}
      maxWidthClass="md:max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {editingNote && onSoftDelete && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onSoftDelete(editingNote)}
                aria-label="ย้ายโน้ตลงถังขยะ"
                className="min-h-[42px] px-3 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-sm font-medium inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">ถังขยะ</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPinned((p) => !p)}
              className={`min-h-[42px] px-3 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                isPinned
                  ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                  : 'bg-white border-[#E6E6E1] text-[#64748B] hover:text-[#18181B]'
              }`}
              aria-pressed={isPinned}
            >
              <Pin className="w-4 h-4" />
              <span className="hidden sm:inline">{isPinned ? 'ปักหมุดแล้ว' : 'ปักหมุด'}</span>
            </button>
            {editingNote && (
              <button
                type="button"
                onClick={() => setIsArchived((a) => !a)}
                className={`min-h-[42px] px-3 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                  isArchived
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#2563EB]'
                    : 'bg-white border-[#E6E6E1] text-[#64748B] hover:text-[#18181B]'
                }`}
                aria-label={isArchived ? 'นำออกจากที่เก็บถาวร' : 'ย้ายไปที่เก็บถาวร'}
              >
                {isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </button>
            )}
          </div>
          <button
            type="submit"
            form="note-editor-form"
            disabled={saving}
            className="min-h-[42px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกโน้ต'}
          </button>
        </div>
      }
    >
      <form id="note-editor-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="note-title" className="sr-only">
            หัวข้อโน้ต
          </label>
          <input
            id="note-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="หัวข้อโน้ต"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-base font-medium text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        <div>
          <label htmlFor="note-content" className="sr-only">
            เนื้อหา
          </label>
          <textarea
            id="note-content"
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="เขียนรายละเอียดหรือไอเดียของคุณ..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] leading-relaxed focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 resize-y"
          />
        </div>

        {/* Checklist editor */}
        <div className="rounded-xl border border-[#E6E6E1] bg-[#F6F6F4]/50 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">
              เช็กลิสต์ (To-do)
              {checklist.length > 0 && (
                <span className="ml-1.5 tabular-nums text-[#18181B]">
                  {checklist.filter((i) => i.done).length}/{checklist.length}
                </span>
              )}
            </span>
          </div>

          {checklist.length > 0 && (
            <div className="space-y-2">
              {checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    aria-label={item.done ? 'ยกเลิกเครื่องหมายเสร็จแล้ว' : 'ทำเครื่องหมายเสร็จแล้ว'}
                    className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      item.done
                        ? 'bg-[#15803D] border-[#15803D] text-white'
                        : 'bg-white border-[#CBD5E1]'
                    }`}
                  >
                    {item.done && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                  </button>
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) => updateItemText(item.id, e.target.value)}
                    aria-label="ข้อความเช็กลิสต์"
                    className={`flex-1 min-w-0 min-h-[36px] px-2.5 rounded-lg border border-transparent hover:border-[#E6E6E1] focus:border-[#2563EB] focus:bg-white bg-transparent text-sm focus:outline-none ${
                      item.done ? 'line-through text-[#94A3B8]' : 'text-[#18181B]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`ลบรายการ ${item.text}`}
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#B91C1C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newCheckText}
              onChange={(e) => setNewCheckText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addChecklistItem();
                }
              }}
              placeholder="เพิ่มรายการเช็กลิสต์..."
              className="flex-1 min-w-0 min-h-[38px] px-3 rounded-lg bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              onClick={addChecklistItem}
              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6E6E1] hover:bg-[#F6F6F4] text-sm font-medium text-[#18181B] inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่ม</span>
            </button>
          </div>
        </div>

        {/* Category & Due date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="note-category" className="block text-sm font-medium text-[#18181B] mb-1.5">
              หมวดหมู่
            </label>
            <select
              id="note-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">ไม่มีหมวดหมู่</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="note-due" className="block text-sm font-medium text-[#18181B] mb-1.5">
              วันครบกำหนด (ถ้ามี)
            </label>
            <div className="flex gap-1.5">
              <input
                id="note-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-[#E6E6E1] text-sm tabular-nums text-[#18181B] focus:outline-none focus:border-[#2563EB]"
              />
              {dueDate && (
                <button
                  type="button"
                  onClick={() => setDueDate('')}
                  aria-label="ล้างวันครบกำหนด"
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6E6E1] text-[#64748B] hover:text-[#18181B]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Card color */}
        <div>
          <span className="block text-sm font-medium text-[#18181B] mb-2">สีการ์ดโน้ต</span>
          <div className="flex flex-wrap gap-2">
            {CARD_COLOR_KEYS.map((key) => {
              const meta = NOTE_CARD_COLORS[key];
              const active = cardColor === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCardColor(key)}
                  aria-label={`สีการ์ด ${meta.label}`}
                  title={meta.label}
                  className={`w-9 h-9 rounded-xl border transition-transform flex items-center justify-center ${
                    active ? 'ring-2 ring-offset-1 ring-[#18181B] scale-105' : ''
                  }`}
                  style={{ backgroundColor: meta.swatch, borderColor: meta.border }}
                >
                  {active && <Check className="w-4 h-4 text-[#18181B]" />}
                </button>
              );
            })}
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

/* ======================== Note Category Manager Sheet ======================== */

interface NoteCategoryManagerProps {
  open: boolean;
  onClose: () => void;
  categories: NoteCategory[];
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (id: string, name: string, color: string) => Promise<void>;
  onDelete: (category: NoteCategory) => void;
}

export function NoteCategoryManagerSheet({
  open,
  onClose,
  categories,
  onCreate,
  onUpdate,
  onDelete,
}: NoteCategoryManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(SWATCH_COLORS[5]);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setColor(SWATCH_COLORS[5]);
  };

  useEffect(() => {
    if (!open) resetForm();
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      if (editingId) {
        await onUpdate(editingId, trimmed, color);
      } else {
        await onCreate(trimmed, color);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="จัดการหมวดหมู่โน้ต"
      subtitle="เพิ่ม แก้ไข หรือลบหมวดหมู่ได้ตามต้องการ"
    >
      <form onSubmit={handleSubmit} className="space-y-3 pb-4 border-b border-[#E6E6E1]">
        <div className="flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ชื่อหมวดหมู่ เช่น งานเรียน, ไอเดีย"
            className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {editingId ? 'บันทึก' : 'เพิ่ม'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCH_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={`เลือกสี ${swatch}`}
              onClick={() => setColor(swatch)}
              className={`w-7 h-7 rounded-lg ${
                color === swatch ? 'ring-2 ring-offset-1 ring-[#18181B]' : 'opacity-80'
              }`}
              style={{ backgroundColor: swatch }}
            />
          ))}
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="ml-auto text-xs font-medium text-[#64748B] hover:text-[#18181B]"
            >
              ยกเลิกแก้ไข
            </button>
          )}
        </div>
      </form>

      <div className="mt-4 space-y-2">
        {categories.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#94A3B8]">ยังไม่มีหมวดหมู่โน้ต</p>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[#E6E6E1] bg-white"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-[#18181B] truncate">{cat.name}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`แก้ไขหมวดหมู่ ${cat.name}`}
                  onClick={() => {
                    setEditingId(cat.id);
                    setName(cat.name);
                    setColor(cat.color);
                  }}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F6F6F4]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`ลบหมวดหมู่ ${cat.name}`}
                  onClick={() => onDelete(cat)}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </BottomSheet>
  );
}
