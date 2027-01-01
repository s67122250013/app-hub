import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import {
  DISPLAY_NAME_MAX_LENGTH,
  getDisplayName,
  validateDisplayName,
} from '../../lib/profile';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { useToast } from '../../components/ui/Toast';

interface EditDisplayNameSheetProps {
  open: boolean;
  onClose: () => void;
  user: User;
  onUpdated: (updatedUser: User) => void;
}

export function EditDisplayNameSheet({
  open,
  onClose,
  user,
  onUpdated,
}: EditDisplayNameSheetProps) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(getDisplayName(user));
    setErrorMsg(null);
  }, [open, user]);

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
        onUpdated(data.user);
      } else {
        onUpdated({
          ...user,
          user_metadata: {
            ...user.user_metadata,
            display_name: value,
          },
        });
      }
      showToast('บันทึกชื่อเรียบร้อย');
      onClose();
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="แก้ไขชื่อที่แสดง"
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
            form="edit-display-name-form"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-medium text-white disabled:opacity-50"
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึก'}
          </button>
        </div>
      }
    >
      <form id="edit-display-name-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="edit-display-name-input"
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
            id="edit-display-name-input"
            type="text"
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

        {user.email && (
          <div className="pt-3 border-t border-[#E6E6E1]">
            <p className="text-xs text-[#94A3B8]">อีเมลบัญชี</p>
            <p className="mt-0.5 text-sm text-[#64748B] truncate">{user.email}</p>
          </div>
        )}
      </form>
    </BottomSheet>
  );
}
