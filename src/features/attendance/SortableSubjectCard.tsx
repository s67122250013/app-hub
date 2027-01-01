import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus } from 'lucide-react';
import { formatAmount } from '../../lib/format';
import type { SubjectSummary } from '../../lib/calculations';

interface SortableSubjectCardProps {
  summary: SubjectSummary;
  onQuickRecord: (subjectId: string) => void;
  onOpenDetail: (subjectId: string) => void;
}

export function SortableSubjectCard({
  summary,
  onQuickRecord,
  onOpenDetail,
}: SortableSubjectCardProps) {
  const { subject, totalUsed, remaining, percentage, status } = summary;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: subject.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  const progressColor =
    status === 'danger' ? '#B91C1C' : status === 'warning' ? '#C2410C' : subject.color;

  const statusText =
    status === 'danger' ? 'เกินโควตา' : status === 'warning' ? 'ใกล้เต็ม' : 'ปกติ';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-white border rounded-2xl p-4 transition-colors ${
        isDragging ? 'border-[#2563EB] opacity-95' : 'border-[#E6E6E1]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`ลากเพื่อจัดลำดับ ${subject.name}`}
          className="mt-0.5 min-h-[36px] min-w-[28px] -ml-1 flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#18181B] hover:bg-[#F6F6F4] cursor-grab active:cursor-grabbing touch-none shrink-0"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail(subject.id)}
          className="flex-1 min-w-0 text-left"
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: subject.color }}
              aria-hidden="true"
            />
            <h3 className="text-base font-semibold text-[#18181B] truncate">{subject.name}</h3>
          </div>
          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
            {subject.code ? `${subject.code} · ` : ''}
            ใช้ไป {formatAmount(totalUsed)} / {formatAmount(subject.max_quota)} ครั้ง
            {' · '}
            {remaining >= 0 ? `เหลือ ${formatAmount(remaining)}` : `เกิน ${formatAmount(Math.abs(remaining))}`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onQuickRecord(subject.id)}
          className="min-h-[38px] px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>บันทึก</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => onOpenDetail(subject.id)}
        className="w-full mt-3.5 text-left block"
        aria-label={`ดูรายละเอียดวิชา ${subject.name}`}
      >
        <div className="h-2 rounded-full bg-[#EFEFEA] overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, percentage)}%`,
              backgroundColor: progressColor,
            }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs tabular-nums">
          <span
            className={
              status === 'danger'
                ? 'text-[#B91C1C] font-medium'
                : status === 'warning'
                  ? 'text-[#C2410C] font-medium'
                  : 'text-[#64748B]'
            }
          >
            {statusText}
          </span>
          <span className="font-medium text-[#18181B]">{percentage.toFixed(1)}%</span>
        </div>
      </button>
    </div>
  );
}
