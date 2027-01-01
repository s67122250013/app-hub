import React, { useState } from 'react';
import { ArrowLeft, CalendarClock, NotebookPen, Wallet } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { AppBrandMark } from '../../components/ui/Navigation';
import { PWAInstallButton } from '../../components/ui/PWAControls';

type AuthMode = 'login' | 'signup' | 'forgot';

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  }
  if (lower.includes('email not confirmed')) {
    return 'กรุณายืนยันอีเมลจากกล่องข้อความก่อนเข้าสู่ระบบ';
  }
  if (lower.includes('user already registered')) {
    return 'อีเมลนี้ถูกลงทะเบียนไว้แล้ว';
  }
  if (lower.includes('password should be at least')) {
    return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
  }
  if (lower.includes('rate limit')) {
    return 'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
  }
  return message;
}

export function AuthView() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('กรุณากรอกอีเมล');
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        if (!password) {
          setErrorMsg('กรุณากรอกรหัสผ่าน');
          setLoading(false);
          return;
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) setErrorMsg(translateAuthError(error.message));
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setErrorMsg('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
          setLoading(false);
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
        } else if (!data.session) {
          setInfoMsg(
            'สมัครสมาชิกสำเร็จ กรุณาตรวจสอบอีเมลของคุณเพื่อกดยืนยันบัญชี แล้วจึงเข้าสู่ระบบ',
          );
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: window.location.origin,
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
        } else {
          setInfoMsg('ส่งลิงก์สำหรับรีเซ็ตรหัสผ่านไปยังอีเมลของคุณแล้ว');
        }
      }
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F6F4] flex flex-col lg:flex-row">
      {/* Desktop calm brand column */}
      <div className="hidden lg:flex lg:w-[44%] bg-white border-r border-[#E6E6E1] p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <AppBrandMark />
          <span className="text-xl font-bold tracking-tight text-[#18181B]">App Hub</span>
        </div>

        <div className="max-w-md">
          <h1 className="text-3xl font-semibold text-[#18181B] leading-tight text-balance">
            จัดการเรื่องสำคัญประจำวัน ในพื้นที่เดียวที่เรียบง่าย
          </h1>
          <p className="mt-4 text-base text-[#64748B] leading-relaxed">
            บัญชีเดียวเข้าถึงครบทั้ง 3 ระบบ ข้อมูลแยกตามผู้ใช้อย่างปลอดภัยบนฐานข้อมูลส่วนตัวของคุณ
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <CalendarClock className="w-[18px] h-[18px]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#18181B]">บันทึกเวลาเรียน</p>
                <p className="text-sm text-[#64748B]">ติดตามโควตาการขาด ลา ป่วย สาย แยกรายวิชา</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#FBF7F0] text-[#C2410C] flex items-center justify-center shrink-0">
                <NotebookPen className="w-[18px] h-[18px]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#18181B]">จดบันทึก</p>
                <p className="text-sm text-[#64748B]">ปักหมุด รายการเช็กลิสต์ วันครบกำหนด ที่เก็บถาวร และถังขยะ</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center shrink-0">
                <Wallet className="w-[18px] h-[18px]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#18181B]">รายรับ–รายจ่าย</p>
                <p className="text-sm text-[#64748B]">บริหารหลายกระเป๋าเงิน โอนเงินระหว่างบัญชี และกราฟสรุปตามหมวดหมู่</p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#94A3B8]">App Hub</p>
      </div>

      {/* Form column */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="flex items-center justify-between gap-3 mb-7 lg:hidden">
            <div className="flex items-center gap-2.5">
              <AppBrandMark />
              <span className="text-lg font-bold tracking-tight text-[#18181B]">App Hub</span>
            </div>
            <PWAInstallButton compact />
          </div>

          <div className="bg-white border border-[#E6E6E1] rounded-2xl p-6">
            {mode !== 'forgot' ? (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F6F4] mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`min-h-[38px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'login'
                      ? 'bg-white text-[#18181B] border border-[#E6E6E1]'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`min-h-[38px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'signup'
                      ? 'bg-white text-[#18181B] border border-[#E6E6E1]'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  สมัครสมาชิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#18181B] mb-5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>กลับไปเข้าสู่ระบบ</span>
              </button>
            )}

            <h2 className="text-xl font-semibold text-[#18181B]">
              {mode === 'login' && 'ยินดีต้อนรับกลับ'}
              {mode === 'signup' && 'สร้างบัญชีใหม่'}
              {mode === 'forgot' && 'ลืมรหัสผ่าน'}
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              {mode === 'login' && 'เข้าสู่ระบบด้วยอีเมลและรหัสผ่านของคุณ'}
              {mode === 'signup' && 'ระบบจะสร้างหมวดหมู่และกระเป๋าเงินเริ่มต้นให้โดยอัตโนมัติ'}
              {mode === 'forgot' && 'กรอกอีเมลที่ใช้สมัครเพื่อรับลิงก์ตั้งรหัสผ่านใหม่'}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-[#18181B] mb-1.5">
                  อีเมล
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="auth-password" className="block text-sm font-medium text-[#18181B]">
                      รหัสผ่าน
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
                      >
                        ลืมรหัสผ่าน?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-confirm" className="block text-sm font-medium text-[#18181B] mb-1.5">
                    ยืนยันรหัสผ่าน
                  </label>
                  <input
                    id="auth-confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านอีกครั้ง"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-sm text-[#B91C1C]"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 text-sm text-[#15803D]"
                >
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors disabled:opacity-60"
              >
                {loading
                  ? 'กำลังดำเนินการ...'
                  : mode === 'login'
                    ? 'เข้าสู่ระบบ'
                    : mode === 'signup'
                      ? 'สมัครสมาชิก'
                      : 'ส่งลิงก์รีเซ็ตรหัสผ่าน'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
