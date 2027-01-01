const BANGKOK_TZ = 'Asia/Bangkok';

const bangkokDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BANGKOK_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

/** Returns YYYY-MM-DD in Asia/Bangkok (UTC+7). Never uses toISOString(). */
export function getBangkokToday(now: Date = new Date()): string {
  return bangkokDateFormatter.format(now);
}

/** Returns current YYYY-MM in Asia/Bangkok (UTC+7). */
export function getBangkokCurrentMonth(now: Date = new Date()): string {
  return getBangkokToday(now).slice(0, 7);
}

/** Formats YYYY-MM-DD into a crisp Thai short date like "1 ม.ค. 2570". */
export function formatThaiDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = THAI_MONTHS_SHORT[monthIdx] ?? '';
  return `${day} ${monthName} ${year + 543}`;
}

/** Formats YYYY-MM-DD into compact "1 ม.ค." without year. */
export function formatThaiDateCompact(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return dateStr;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = THAI_MONTHS_SHORT[monthIdx] ?? '';
  return `${day} ${monthName}`;
}

/** Formats ISO timestamp into Thai date & Bangkok time, e.g., "1 ม.ค. 2570 · 18:19". */
export function formatThaiDateTime(isoStr: string | null | undefined): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  const datePart = formatThaiDate(getBangkokToday(d));
  const timePart = new Intl.DateTimeFormat('th-TH', {
    timeZone: BANGKOK_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return `${datePart} · ${timePart}`;
}

/** Formats YYYY-MM into Thai month + B.E. year, e.g. "ม.ค. 2570" or full month name. */
export function formatThaiMonth(monthKey: string, full = false): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const label = full ? THAI_MONTHS_FULL[monthIdx] : THAI_MONTHS_SHORT[monthIdx];
  return `${label ?? ''} ${year + 543}`;
}

/** Shifts YYYY-MM by delta months (e.g., -1 for previous, +1 for next). */
export function shiftMonth(monthKey: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return getBangkokCurrentMonth();
  const year = Number(match[1]);
  const month = Number(match[2]) - 1 + delta;
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`;
}

export type DueDateStatus = 'overdue' | 'today' | 'upcoming' | 'none';

/** Computes due-date status relative to Bangkok today. */
export function getDueDateStatus(
  dueDate: string | null | undefined,
  today: string = getBangkokToday(),
): DueDateStatus {
  if (!dueDate) return 'none';
  const normalized = dueDate.slice(0, 10);
  if (normalized < today) return 'overdue';
  if (normalized === today) return 'today';
  return 'upcoming';
}

export function getDueDateLabel(
  dueDate: string | null | undefined,
  today: string = getBangkokToday(),
): string {
  const status = getDueDateStatus(dueDate, today);
  if (status === 'none') return '';
  if (status === 'overdue') return `เลยกำหนด · ${formatThaiDateCompact(dueDate)}`;
  if (status === 'today') return 'วันนี้';
  return formatThaiDateCompact(dueDate);
}

/** Returns Thai day-number greeting. */
export function getBangkokGreeting(now: Date = new Date()): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: BANGKOK_TZ,
    hour: '2-digit',
    hour12: false,
  }).format(now);
  const hour = Number(hourStr);
  if (hour < 12) return 'สวัสดีตอนเช้า';
  if (hour < 17) return 'สวัสดีตอนบ่าย';
  return 'สวัสดีตอนเย็น';
}
