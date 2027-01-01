import React from 'react';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-label="กำลังโหลดข้อมูล">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="bg-white border border-[#E6E6E1] rounded-2xl p-4 animate-pulse"
        >
          <div className="h-4 w-1/3 bg-[#E6E6E1] rounded-md" />
          <div className="h-3 w-2/3 bg-[#EFEFEA] rounded-md mt-3" />
          <div className="h-3 w-1/2 bg-[#EFEFEA] rounded-md mt-2" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#E6E6E1] rounded-2xl px-6 py-10 text-center flex flex-col items-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F6F6F4] text-[#64748B] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#18181B]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#64748B] max-w-xs leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
