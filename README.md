# App Hub

ศูนย์รวมระบบ **เวลาเรียน**, **จดบันทึก**, และ **รายรับ–รายจ่ายส่วนตัว** (Mobile-first PWA ภาษาไทย) ที่เชื่อมต่อโดยตรงกับฐานข้อมูล **Supabase (PostgreSQL)**

## การตั้งค่า Environment Variables

คัดลอกไฟล์ `.env.example` เป็น `.env` แล้วใส่ค่าจาก Supabase Dashboard → **Project Settings → API**

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY"
```

> ใช้เฉพาะ `anon public` หรือ `publishable` key เท่านั้น ห้ามใส่ `service_role` หรือ secret key ในฝั่ง Frontend

## โครงสร้างตารางที่รองรับ (7 ตาราง)

1. `public.subjects`
2. `public.absence_records`
3. `public.note_categories`
4. `public.notes`
5. `public.wallets`
6. `public.finance_categories`
7. `public.transactions`

แอปไม่ใช้ข้อมูลจำลอง และไม่สร้างข้อมูลเริ่มต้นซ้ำในฝั่ง Frontend (อาศัย trigger `on_auth_user_created` บนฐานข้อมูล)

## PWA & Hosting

- `public/manifest.webmanifest` และ `public/sw.js` ตั้งค่าให้เปิดแบบ `standalone` เต็มหน้าจอ และ **ไม่แคช** คำขอ Supabase API (`/auth/`, `/rest/`, `*.supabase.co`, JSON) โดยเด็ดขาด
- `public/icon-192.png`, `public/icon-512.png`, และ `public/favicon.svg` ถูกสร้างเตรียมไว้เรียบร้อยแล้วใน `public/`
- `public/_redirects` รองรับการรีเฟรชหน้า SPA บน Netlify (`/* /index.html 200`)
