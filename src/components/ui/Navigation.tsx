import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  CalendarClock,
  Home,
  LogOut,
  NotebookPen,
  Wallet,
} from 'lucide-react';
import { PWAInstallButton } from './PWAControls';

const NAV_ITEMS = [
  { to: '/', label: 'หน้าหลัก', icon: Home, end: true },
  { to: '/attendance', label: 'เวลาเรียน', icon: CalendarClock, end: false },
  { to: '/notes', label: 'บันทึก', icon: NotebookPen, end: false },
  { to: '/finance', label: 'การเงิน', icon: Wallet, end: false },
];

export function AppBrandMark() {
  return (
    <div className="w-8 h-8 rounded-[9px] bg-[#18181B] grid grid-cols-2 gap-[3px] p-[6px] shrink-0" aria-hidden="true">
      <div className="rounded-[2px] bg-white" />
      <div className="rounded-[2px] bg-[#2563EB]" />
      <div className="rounded-[2px] bg-[#0F766E]" />
      <div className="rounded-[2px] bg-white/30" />
    </div>
  );
}

export function BottomNav() {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E6E6E1] pb-safe"
    >
      <div className="grid grid-cols-4 h-[62px]">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#18181B]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.2 : 1.75} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function DesktopSidebar({
  displayName,
  onEditDisplayName,
  onRequestSignOut,
}: {
  displayName: string;
  onEditDisplayName: () => void;
  onRequestSignOut: () => void;
}) {
  return (
    <aside className="hidden md:flex md:flex-col md:w-60 lg:w-64 shrink-0 bg-white border-r border-[#E6E6E1] min-h-dvh sticky top-0 h-dvh">
      <div className="px-5 py-6 flex items-center gap-3 border-b border-[#E6E6E1]">
        <AppBrandMark />
        <span className="text-lg font-bold tracking-tight text-[#18181B] whitespace-nowrap shrink-0">
          App Hub
        </span>
      </div>

      <nav aria-label="เมนูหลัก" className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#64748B] hover:bg-[#F6F6F4] hover:text-[#18181B]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-[#E6E6E1] space-y-3">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onEditDisplayName}
          aria-label="แก้ไขชื่อที่แสดง"
          className="w-full text-left px-2 py-1.5 -mx-1 rounded-xl hover:bg-[#F6F6F4] transition-colors"
        >
          <p className="text-xs text-[#94A3B8]">ชื่อที่แสดง</p>
          <p className="text-sm font-medium text-[#18181B] truncate mt-0.5" title={displayName}>
            {displayName}
          </p>
        </button>
        <button
          type="button"
          onClick={onRequestSignOut}
          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6E6E1] hover:bg-[#F6F6F4] text-sm font-medium text-[#64748B] hover:text-[#B91C1C] flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>ออกจากระบบ</span>
        </button>
      </div>
    </aside>
  );
}
