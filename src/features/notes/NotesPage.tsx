import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderCog, NotebookPen, Plus, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getBangkokToday } from '../../lib/date';
import {
  filterNotes,
  normalizeChecklist,
  type NoteViewMode,
} from '../../lib/calculations';
import type {
  ChecklistItem,
  Note,
  NoteCardColor,
  NoteCategory,
} from '../../types/database';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, LoadingSkeleton } from '../../components/ui/FeedbackStates';
import { useToast } from '../../components/ui/Toast';
import { NoteCard } from './NoteCard';
import { NoteCategoryManagerSheet, NoteEditorSheet } from './NoteSheets';

export function NotesPage({ userId }: { userId: string }) {
  const { showToast } = useToast();
  const [view, setView] = useState<NoteViewMode>('active');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [categories, setCategories] = useState<NoteCategory[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    kind: 'permanent_note' | 'category';
    id: string;
    title: string;
    description: string;
  }>({ open: false, kind: 'permanent_note', id: '', title: '', description: '' });
  const [deleting, setDeleting] = useState(false);

  const today = getBangkokToday();

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [notesRes, catRes] = await Promise.all([
        supabase
          .from('notes')
          .select(
            'id,user_id,category_id,title,content,checklist,card_color,is_pinned,due_date,is_archived,deleted_at,created_at,updated_at',
          )
          .order('is_pinned', { ascending: false })
          .order('updated_at', { ascending: false }),
        supabase
          .from('note_categories')
          .select('id,user_id,name,color,sort_order,created_at')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ]);

      if (notesRes.error || catRes.error) {
        setErrorMsg((notesRes.error || catRes.error)?.message ?? 'โหลดข้อมูลโน้ตไม่สำเร็จ');
        return;
      }

      setNotes(
        (notesRes.data ?? []).map((n) => ({
          ...n,
          checklist: normalizeChecklist(n.checklist),
        })) as Note[],
      );
      setCategories((catRes.data ?? []) as NoteCategory[]);
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categoryMap = useMemo(() => {
    const m = new Map<string, NoteCategory>();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  const counts = useMemo(() => {
    let active = 0;
    let archive = 0;
    let trash = 0;
    for (const n of notes) {
      if (n.deleted_at) trash += 1;
      else if (n.is_archived) archive += 1;
      else active += 1;
    }
    return { active, archive, trash };
  }, [notes]);

  const visibleNotes = useMemo(
    () => filterNotes(notes, { view, categoryFilter, search }),
    [notes, view, categoryFilter, search],
  );

  const pinnedNotes = useMemo(
    () => (view === 'active' ? visibleNotes.filter((n) => n.is_pinned) : []),
    [view, visibleNotes],
  );
  const unpinnedNotes = useMemo(
    () => (view === 'active' ? visibleNotes.filter((n) => !n.is_pinned) : visibleNotes),
    [view, visibleNotes],
  );

  const handleSaveNote = async (payload: {
    title: string;
    content: string;
    category_id: string | null;
    checklist: ChecklistItem[];
    card_color: NoteCardColor;
    is_pinned: boolean;
    due_date: string | null;
    is_archived: boolean;
  }) => {
    if (!supabase) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      if (editingNote) {
        const { error } = await supabase
          .from('notes')
          .update({ ...payload, updated_at: nowIso })
          .eq('id', editingNote.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('บันทึกโน้ตแล้ว');
      } else {
        const { error } = await supabase.from('notes').insert({
          user_id: userId,
          ...payload,
        });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('สร้างโน้ตแล้ว');
      }
      setEditorOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note: Note) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('notes')
      .update({ is_pinned: !note.is_pinned })
      .eq('id', note.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setNotes((prev) =>
      prev.map((n) => (n.id === note.id ? { ...n, is_pinned: !note.is_pinned } : n)),
    );
  };

  const handleToggleArchive = async (note: Note) => {
    if (!supabase) return;
    const nextArchived = !note.is_archived;
    const { error } = await supabase
      .from('notes')
      .update({ is_archived: nextArchived, is_pinned: nextArchived ? false : note.is_pinned })
      .eq('id', note.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(nextArchived ? 'ย้ายไปที่เก็บถาวรแล้ว' : 'นำกลับไปยังโน้ตแล้ว');
    await loadData();
  };

  const handleToggleChecklistItem = async (note: Note, itemId: string) => {
    if (!supabase) return;
    const updatedChecklist = normalizeChecklist(note.checklist).map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item,
    );
    const nowIso = new Date().toISOString();
    setNotes((prev) =>
      prev.map((n) =>
        n.id === note.id ? { ...n, checklist: updatedChecklist, updated_at: nowIso } : n,
      ),
    );
    const { error } = await supabase
      .from('notes')
      .update({ checklist: updatedChecklist, updated_at: nowIso })
      .eq('id', note.id);
    if (error) {
      showToast(error.message, 'error');
      await loadData();
    }
  };

  const handleMoveToTrash = async (note: Note) => {
    if (!supabase) return;
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('notes')
      .update({ deleted_at: nowIso, is_pinned: false })
      .eq('id', note.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setEditorOpen(false);
    showToast('ย้ายลงถังขยะแล้ว');
    await loadData();
  };

  const handleRestore = async (note: Note) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('notes')
      .update({ deleted_at: null })
      .eq('id', note.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('กู้คืนโน้ตแล้ว');
    await loadData();
  };

  const handleCreateCategory = async (name: string, color: string) => {
    if (!supabase) return;
    const nextOrder =
      categories.length > 0 ? Math.max(...categories.map((c) => c.sort_order)) + 1 : 0;
    const { error } = await supabase.from('note_categories').insert({
      user_id: userId,
      name,
      color,
      sort_order: nextOrder,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('เพิ่มหมวดหมู่แล้ว');
    await loadData();
  };

  const handleUpdateCategory = async (id: string, name: string, color: string) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('note_categories')
      .update({ name, color })
      .eq('id', id);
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
      if (confirmState.kind === 'permanent_note') {
        const { error } = await supabase.from('notes').delete().eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        showToast('ลบโน้ตถาวรแล้ว');
      } else {
        const { error } = await supabase
          .from('note_categories')
          .delete()
          .eq('id', confirmState.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        if (categoryFilter === confirmState.id) setCategoryFilter('all');
        showToast('ลบหมวดหมู่แล้ว (โน้ตที่เคยใช้จะแสดงเป็นไม่มีหมวดหมู่)');
      }
      setConfirmState((prev) => ({ ...prev, open: false }));
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const renderGrid = (items: Note[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-start">
      {items.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          category={note.category_id ? categoryMap.get(note.category_id) ?? null : null}
          today={today}
          isTrashView={view === 'trash'}
          onOpen={(n) => {
            setEditingNote(n);
            setEditorOpen(true);
          }}
          onTogglePin={(n) => void handleTogglePin(n)}
          onToggleArchive={(n) => void handleToggleArchive(n)}
          onToggleChecklistItem={(n, id) => void handleToggleChecklistItem(n, id)}
          onMoveToTrash={(n) => void handleMoveToTrash(n)}
          onRestore={(n) => void handleRestore(n)}
          onDeletePermanent={(n) =>
            setConfirmState({
              open: true,
              kind: 'permanent_note',
              id: n.id,
              title: 'ลบโน้ตนี้ถาวรใช่ไหม?',
              description: 'โน้ตที่ลบถาวรแล้วจะไม่สามารถกู้คืนได้',
            })
          }
        />
      ))}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-8 pb-28 md:pb-12">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[#18181B]">จดบันทึก</h1>
          <p className="mt-0.5 text-xs md:text-sm text-[#64748B] tabular-nums">
            {counts.active} โน้ต · {counts.archive} ที่เก็บถาวร · {counts.trash} ถังขยะ
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCategorySheetOpen(true)}
            aria-label="จัดการหมวดหมู่โน้ต"
            className="min-h-[42px] px-3 rounded-xl border border-[#E6E6E1] bg-white hover:bg-[#F6F6F4] text-sm font-medium text-[#18181B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FolderCog className="w-4 h-4 text-[#64748B]" />
            <span className="hidden sm:inline">หมวดหมู่</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setEditorOpen(true);
            }}
            className="min-h-[42px] px-3.5 md:px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>โน้ตใหม่</span>
          </button>
        </div>
      </div>

      {/* View tabs */}
      <div
        role="tablist"
        aria-label="มุมมองโน้ต"
        className="mt-4 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EBEBE6] max-w-md"
      >
        {(
          [
            { id: 'active', label: `โน้ต (${counts.active})` },
            { id: 'archive', label: `ที่เก็บ (${counts.archive})` },
            { id: 'trash', label: `ถังขยะ (${counts.trash})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={view === item.id}
            onClick={() => setView(item.id)}
            className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-medium transition-colors tabular-nums whitespace-nowrap shrink-0 ${
              view === item.id
                ? 'bg-white text-[#18181B]'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Search bar */}
      <div className="mt-4 relative">
        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาหัวข้อ เนื้อหา หรือรายการเช็กลิสต์..."
          className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="ล้างคำค้นหา"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#18181B]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category filter buttons */}
      {view !== 'trash' && (
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-[#18181B] text-white border-[#18181B]'
                : 'bg-white text-[#64748B] border-[#E6E6E1] hover:text-[#18181B]'
            }`}
          >
            ทั้งหมด
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-[#18181B] text-white border-[#18181B]'
                  : 'bg-white text-[#64748B] border-[#E6E6E1] hover:text-[#18181B]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: categoryFilter === cat.id ? '#FFFFFF' : cat.color }}
                aria-hidden="true"
              />
              <span>{cat.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCategoryFilter('uncategorized')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'uncategorized'
                ? 'bg-[#18181B] text-white border-[#18181B]'
                : 'bg-white text-[#64748B] border-[#E6E6E1] hover:text-[#18181B]'
            }`}
          >
            ไม่มีหมวดหมู่
          </button>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="mt-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="mt-5">
          <LoadingSkeleton rows={3} />
        </div>
      ) : visibleNotes.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={view === 'trash' ? <Trash2 className="w-6 h-6" /> : <NotebookPen className="w-6 h-6" />}
            title={
              view === 'trash'
                ? 'ถังขยะว่างเปล่า'
                : view === 'archive'
                  ? 'ยังไม่มีโน้ตในที่เก็บถาวร'
                  : search || categoryFilter !== 'all'
                    ? 'ไม่พบโน้ตที่ค้นหา'
                    : 'ยังไม่มีโน้ต'
            }
            description={
              view === 'trash'
                ? 'โน้ตที่ลบชั่วคราวจะอยู่ที่นี่เพื่อให้คุณกู้คืนหรือลบถาวร'
                : view === 'archive'
                  ? 'โน้ตที่เก็บถาวรจะไม่แสดงในหน้ารวมโน้ตหลัก'
                  : 'สร้างโน้ตใหม่พร้อมเช็กลิสต์ หมวดหมู่ และวันครบกำหนด'
            }
            actionLabel={view === 'active' ? 'สร้างโน้ตแรก' : undefined}
            onAction={
              view === 'active'
                ? () => {
                    setEditingNote(null);
                    setEditorOpen(true);
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {view === 'active' && pinnedNotes.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-[#64748B] mb-2.5">ปักหมุด</h2>
              {renderGrid(pinnedNotes)}
            </section>
          )}
          {unpinnedNotes.length > 0 && (
            <section>
              {view === 'active' && pinnedNotes.length > 0 && (
                <h2 className="text-xs font-semibold text-[#64748B] mb-2.5">โน้ตทั้งหมด</h2>
              )}
              {renderGrid(unpinnedNotes)}
            </section>
          )}
        </div>
      )}

      <NoteEditorSheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        editingNote={editingNote}
        categories={categories}
        saving={saving}
        onSave={handleSaveNote}
        onSoftDelete={(n) => void handleMoveToTrash(n)}
      />

      <NoteCategoryManagerSheet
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
            description: 'โน้ตในหมวดหมู่นี้จะไม่ถูกลบ แต่จะแสดงเป็น "ไม่มีหมวดหมู่"',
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
