import React, { useState } from 'react';
import { Check, Copy, Database } from 'lucide-react';
import { getMissingEnvVars } from '../../lib/supabase';
import { AppBrandMark } from './Navigation';
import { PWAInstallButton } from './PWAControls';

const ENV_TEMPLATE = `VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY"`;

export function ConfigGuideScreen() {
  const missing = getMissingEnvVars();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ENV_TEMPLATE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F6F4] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl bg-white border border-[#E6E6E1] rounded-2xl p-6 md:p-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AppBrandMark />
            <span className="text-lg font-bold text-[#18181B] tracking-tight">App Hub</span>
          </div>
          <PWAInstallButton compact />
        </div>

        <div className="mt-6 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#18181B] leading-snug">
              ต้องตั้งค่าการเชื่อมต่อ Supabase ก่อนใช้งาน
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">
              แอปนี้เชื่อมต่อกับฐานข้อมูล Supabase (PostgreSQL) โดยตรง ไม่ใช้ข้อมูลจำลอง
              กรุณากำหนดค่าตัวแปรสภาพแวดล้อมให้ครบถ้วนแล้วรีโหลดหน้าอีกครั้ง
            </p>
          </div>
        </div>

        {missing.length > 0 && (
          <div className="mt-5 rounded-xl bg-[#FDF8EC] border border-[#EFE1BE] px-4 py-3">
            <p className="text-xs font-semibold text-[#92400E]">ตัวแปรที่ยังขาด</p>
            <p className="mt-1 text-sm text-[#92400E] tabular-nums break-words">
              {missing.join(' · ')}
            </p>
          </div>
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-[#64748B]">ตัวอย่างไฟล์ .env</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg border border-[#E6E6E1] text-xs font-medium text-[#18181B] hover:bg-[#F6F6F4] transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>
          </div>
          <pre className="rounded-xl bg-[#18181B] text-[#F4F4F5] p-4 text-xs leading-relaxed font-mono whitespace-pre-wrap break-all sm:whitespace-pre sm:break-normal overflow-x-auto">
            {ENV_TEMPLATE}
          </pre>
        </div>

        <ol className="mt-6 space-y-2.5 text-sm text-[#18181B] leading-relaxed">
          <li className="flex gap-2.5">
            <span className="tabular-nums font-semibold text-[#2563EB] shrink-0">1.</span>
            <span>
              เปิดโปรเจกต์ Supabase แล้วไปที่ <strong>Project Settings → API</strong>
            </span>
          </li>
          <li className="flex gap-2.5">
            <span className="tabular-nums font-semibold text-[#2563EB] shrink-0">2.</span>
            <span>
              คัดลอก <strong>Project URL</strong> และ <strong>anon public / publishable key</strong>{' '}
              (ห้ามใช้ service_role หรือ secret key)
            </span>
          </li>
          <li className="flex gap-2.5">
            <span className="tabular-nums font-semibold text-[#2563EB] shrink-0">3.</span>
            <span>
              นำไปตั้งค่าในไฟล์ <code className="px-1.5 py-0.5 rounded bg-[#F6F6F4] text-xs">.env</code>{' '}
              หรือ Environment Variables ของโฮสต์ แล้วรีสตาร์ทหรือ<span className="whitespace-nowrap">ดีพลอยใหม่</span>
            </span>
          </li>
        </ol>

        <div className="mt-6 pt-4 border-t border-[#E6E6E1] text-xs text-[#64748B] leading-relaxed">
          ตรวจสอบว่าตารางทั้ง 7 ตาราง (<code className="text-[#18181B]">subjects</code>,{' '}
          <code className="text-[#18181B]">absence_records</code>,{' '}
          <code className="text-[#18181B]">note_categories</code>,{' '}
          <code className="text-[#18181B]">notes</code>,{' '}
          <code className="text-[#18181B]">wallets</code>,{' '}
          <code className="text-[#18181B]">finance_categories</code>,{' '}
          <code className="text-[#18181B]">transactions</code>) และ RLS ถูกสร้างไว้ในฐานข้อมูลแล้ว
        </div>
      </div>
    </div>
  );
}
