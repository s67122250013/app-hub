import type { User } from '@supabase/supabase-js';

export const DISPLAY_NAME_MAX_LENGTH = 40;

/** Reads and trims display_name strictly from Supabase Auth user_metadata. */
export function getDisplayName(user: Pick<User, 'user_metadata'> | null | undefined): string {
  const raw = user?.user_metadata?.display_name;
  if (typeof raw !== 'string') return '';
  return raw.trim();
}

/** Validates user-supplied display name (trimmed, required, max 40 chars). */
export function validateDisplayName(raw: string): { value: string; error: string | null } {
  const value = raw.trim();
  if (!value) {
    return { value: '', error: 'กรุณากรอกชื่อที่แสดง' };
  }
  if ([...value].length > DISPLAY_NAME_MAX_LENGTH) {
    return {
      value,
      error: `ชื่อที่แสดงต้องไม่เกิน ${DISPLAY_NAME_MAX_LENGTH} ตัวอักษร`,
    };
  }
  return { value, error: null };
}
