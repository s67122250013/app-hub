import React from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Pin,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatThaiDateTime, getDueDateLabel, getDueDateStatus } from '../../lib/date';
import { getChecklistProgress, normalizeChecklist } from '../../lib/calculations';
import { NOTE_CARD_COLORS, type Note, type NoteCategory } from '../../types/database';

interface NoteCardProps {
  note: Note;
  category: NoteCategory | null;
  today: string;
  isTrashView: boolean;
  onOpen: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onToggleArchive: (note: Note) => void;
  onToggleChecklistItem: (note: Note, itemId: string) => void;
  onMoveToTrash: (note: Note) => void;
  onRestore: (note: Note) => void;
  onDeletePermanent: (note: Note) => void;
}

export function NoteCard({
  note,
  category,
  today,
  isTrashView,
  onOpen,
  onTogglePin,
  onToggleArchive,
  onToggleChecklistItem,
  onMoveToTrash,
  onRestore,
  onDeletePermanent,
}: NoteCardProps) {
  const colorMeta = NOTE_CARD_COLORS[note.card_color] ?? NOTE_CARD_COLORS.default;
  const checklist = normalizeChecklist(note.checklist);
  const progress = getChecklistProgress(checklist);
  const dueStatus = getDueDateStatus(note.due_date, today);
  const dueLabel = getDueDateLabel(note.due_date, today);

  return (
    <article
      className="border rounded-2xl p-4 flex flex-col transition-colors"
      style={{
        backgroundColor: colorMeta.bg,
        borderColor: colorMeta.border,
      }}
    >
      {/* Top quiet metadata row */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => !isTrashView && onOpen(note)}
          className={`flex-1 min-w-0 text-left ${isTrashView ? 'cursor-default' : 'cursor-pointer'}`}
        >
          <h3 className="text-base font-semibold text-[#18181B] leading-snug break-words">
            {note.title || (checklist.length > 0 ? 'รายการเช็กลิสต์' : 'โน้ตไม่มีหัวข้อ')}
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
            <span>{category ? category.name : 'ไม่มีหมวดหมู่'}</span>
            {dueStatus !== 'none' && (
              <>
                <span aria-hidden="true"> · </span>
                <span
                  className={
                    dueStatus === 'overdue'
                      ? 'text-[#B91C1C] font-medium'
                      : dueStatus === 'today'
                        ? 'text-[#C2410C] font-medium'
                        : 'text-[#2563EB] font-medium'
                  }
                >
                  {dueLabel}
                </span>
              </>
            )}
          </p>
        </button>

        {!isTrashView && (
          <button
            type="button"
            onClick={() => onTogglePin(note)}
            aria-label={note.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุดโน้ต'}
            className={`min-h-[34px] min-w-[34px] -mr-1.5 -mt-1 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
              note.is_pinned
                ? 'text-[#C2410C] bg-white/70'
                : 'text-[#94A3B8] hover:text-[#18181B] hover:bg-black/5'
            }`}
          >
            <Pin className="w-4 h-4" fill={note.is_pinned ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Content preview */}
      {note.content && (
        <button
          type="button"
          onClick={() => !isTrashView && onOpen(note)}
          className={`mt-2.5 text-left text-sm text-[#3F3F46] leading-relaxed whitespace-pre-wrap line-clamp-4 break-words ${
            isTrashView ? 'cursor-default' : 'cursor-pointer'
          }`}
        >
          {note.content}
        </button>
      )}

      {/* Interactive Checklist preview */}
      {checklist.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {checklist.slice(0, 5).map((item) => (
            <div key={item.id} className="flex items-start gap-2">
              <button
                type="button"
                disabled={isTrashView}
                onClick={() => onToggleChecklistItem(note, item.id)}
                aria-label={`${item.done ? 'ยกเลิก' : 'ทำเครื่องหมาย'} ${item.text}`}
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors disabled:opacity-60 ${
                  item.done
                    ? 'bg-[#15803D] border-[#15803D] text-white'
                    : 'bg-white/90 border-[#CBD5E1] hover:border-[#2563EB]'
                }`}
              >
                {item.done && <Check className="w-3 h-3" strokeWidth={2.5} />}
              </button>
              <span
                className={`text-sm leading-snug break-words flex-1 min-w-0 ${
                  item.done ? 'line-through text-[#94A3B8]' : 'text-[#18181B]'
                }`}
              >
                {item.text}
              </span>
            </div>
          ))}
          {checklist.length > 5 && (
            <p className="text-xs text-[#64748B] pl-7 tabular-nums">
              และอีก {checklist.length - 5} รายการ
            </p>
          )}
        </div>
      )}

      {/* Footer metadata & quick actions */}
      <div className="mt-4 pt-2.5 border-t border-black/8 flex items-center justify-between gap-2 text-xs text-[#64748B]">
        <span className="tabular-nums truncate">
          {progress.total > 0 ? `${progress.done}/${progress.total} · ` : ''}
          {formatThaiDateTime(note.updated_at)}
        </span>

        {isTrashView ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onRestore(note)}
              className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#E6E6E1] text-[#18181B] font-medium inline-flex items-center gap-1 hover:bg-[#F6F6F4]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>กู้คืน</span>
            </button>
            <button
              type="button"
              onClick={() => onDeletePermanent(note)}
              className="min-h-[32px] px-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-medium inline-flex items-center gap-1 hover:bg-[#FEE2E2]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ลบถาวร</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleArchive(note)}
              aria-label={note.is_archived ? 'นำออกจากที่เก็บถาวร' : 'ย้ายไปที่เก็บถาวร'}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-black/5 hover:text-[#18181B]"
            >
              {note.is_archived ? (
                <ArchiveRestore className="w-3.5 h-3.5" />
              ) : (
                <Archive className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onMoveToTrash(note)}
              aria-label="ย้ายลงถังขยะ"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
