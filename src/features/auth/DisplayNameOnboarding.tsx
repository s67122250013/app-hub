import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { LogOut } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { DISPLAY_NAME_MAX_LENGTH, validateDisplayName } from '../../lib/profile';
import { AppBrandMark } from '../../components/ui/Navigation';

interface DisplayNameOnboardingProps {
  user: User;
  onComplete: (updatedUser: User) => void;
  onRequestSignOut: () => void;
}

export function DisplayNameOnboarding({
  user,
  onComplete,
  onRequestSignOut,
}: DisplayNameOnboardingProps) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const charCount = [...name.trim()].length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    const { value, error } = validateDisplayName(name);
    if (error) {
      setErrorMsg(error);
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      const { data, error: updateError } = await supabase.auth.updateUser({
        data: { display_name: value },
      });
      if (updateError) {
        setErrorMsg(updateError.message || 'ไม่สามารถบันทึกชื่อได้ กรุณาลองใหม่อีกครั้ง');
        return;
      }
      if (data.user) {
        onComplete(data.user);
      } else {
        onComplete({
          ...user,
          user_metadata: {
            ...user.user_metadata,
            display_name: value,
          },
        });
      }
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F6F4] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2.5 mb-7">
          <AppBrandMark />
          <span className="text-lg font-bold tracking-tight text-[#18181B]">App Hub</span>
        </div>

        <div className="bg-white border border-[#E6E6E1] rounded-2xl p-6">
          <h1 className="text-xl font-semibold text-[#18181B] leading-snug">
            ยินดีต้อนรับสู่ App Hub
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">
            ตั้งชื่อที่ต้องการให้เราเรียกคุณบนหน้าหลัก (เปลี่ยนภายหลังได้)
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="onboarding-display-name"
                  className="block text-sm font-medium text-[#18181B]"
                >
                  ชื่อที่แสดง
                </label>
                <span
                  className={`text-xs tabular-nums ${
                    charCount > DISPLAY_NAME_MAX_LENGTH ? 'text-[#B91C1C]' : 'text-[#94A3B8]'
                  }`}
                >
                  {charCount}/{DISPLAY_NAME_MAX_LENGTH}
                </span>
              </div>
              <input
                id="onboarding-display-name"
                type="text"
                autoFocus
                autoComplete="nickname"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="เช่น ต้น, มิว, สมชาย"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
              {errorMsg && (
                <p role="alert" className="mt-2 text-sm text-[#B91C1C]">
                  {errorMsg}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกและเริ่มใช้งาน'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-[#E6E6E1] flex justify-center">
            <button
              type="button"
              onClick={onRequestSignOut}
              disabled={saving}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#64748B] hover:text-[#B91C1C] transition-colors disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
