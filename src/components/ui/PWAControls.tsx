import React, { useState } from 'react';
import { Download, Share, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../lib/usePWAInstall';
import { BottomSheet } from './BottomSheet';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center justify-center gap-2 rounded-xl border border-[#E6E6E1] bg-white hover:bg-[#F6F6F4] text-[#18181B] font-medium transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] w-full px-4 text-sm'
        }`}
      >
        <Download className="w-4 h-4 text-[#2563EB] shrink-0" />
        <span>ติดตั้งแอป</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center justify-center gap-2 rounded-xl border border-[#E6E6E1] bg-white hover:bg-[#F6F6F4] text-[#18181B] font-medium transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] w-full px-4 text-sm'
          }`}
        >
          <Share className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span>ติดตั้งบน iOS</span>
        </button>

        <BottomSheet
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="ติดตั้ง App Hub บนหน้าจอโฮม"
          subtitle="สำหรับ iPhone และ iPad (Safari)"
          footer={
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#18181B] text-white text-sm font-medium"
            >
              เข้าใจแล้ว
            </button>
          }
        >
          <ol className="space-y-3 text-sm text-[#18181B] leading-relaxed">
            <li className="flex gap-3">
              <span className="tabular-nums font-semibold text-[#2563EB] shrink-0">1.</span>
              <span>แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบด้านล่างของ Safari</span>
            </li>
            <li className="flex gap-3">
              <span className="tabular-nums font-semibold text-[#2563EB] shrink-0">2.</span>
              <span>เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></span>
            </li>
            <li className="flex gap-3">
              <span className="tabular-nums font-semibold text-[#2563EB] shrink-0">3.</span>
              <span>แตะ <strong>เพิ่ม (Add)</strong> เพื่อเปิดใช้งานแบบเต็มหน้าจอไม่มีแถบ URL</span>
            </li>
          </ol>
        </BottomSheet>
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#C2410C] text-white px-4 py-2 text-xs font-medium whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>ไม่มีการเชื่อมต่ออินเทอร์เน็ต — กรุณาตรวจสอบสัญญาณ</span>
    </div>
  );
}
