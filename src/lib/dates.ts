import { APP_CONFIG } from '@/config/app';
import type { Language } from '@/types/database';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/**
 * Converts a Date or ISO timestamp into Asia/Dhaka wall-clock components safely,
 * independent of the user's device timezone.
 */
export function getDhakaParts(input: Date | string = new Date()): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  weekday: number; // 0=Sun ... 6=Sat
  dateKey: string; // YYYY-MM-DD in Asia/Dhaka
} {
  const date = typeof input === 'string' ? new Date(input) : input;
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const weekday = shifted.getUTCDay();
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hour, minute, weekday, dateKey };
}

/**
 * Returns a Date representing 00:00:00 in Asia/Dhaka for the given YYYY-MM-DD.
 */
export function dhakaDateToUtcStart(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0) - DHAKA_OFFSET_MS);
}

/**
 * Returns the Sat-Fri Bangladesh week containing `now + weekOffset * 7 days`.
 */
export function getBangladeshWeekRange(weekOffset = 0, now = new Date()): {
  start: Date;
  end: Date;
  days: Array<{ dateKey: string; labelEn: string; labelBn: string; shortDate: string }>;
  weekLabelEn: string;
  weekLabelBn: string;
} {
  const shiftedNow = new Date(now.getTime() + weekOffset * 7 * 86400000);
  const p = getDhakaParts(shiftedNow);
  // Distance back to Saturday (6): Sat->0, Sun->1, Mon->2, ..., Fri->6
  const daysSinceSat = (p.weekday + 1) % 7;
  const startUtc = new Date(
    dhakaDateToUtcStart(p.year, p.month, p.day).getTime() - daysSinceSat * 86400000
  );
  const endUtc = new Date(startUtc.getTime() + 7 * 86400000 - 1);

  const labelsEn = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const labelsBn = ['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র'];

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startUtc.getTime() + i * 86400000);
    const dp = getDhakaParts(d);
    return {
      dateKey: dp.dateKey,
      labelEn: labelsEn[i],
      labelBn: labelsBn[i],
      shortDate: `${dp.day}/${dp.month}`,
    };
  });

  const startParts = getDhakaParts(startUtc);
  const endParts = getDhakaParts(endUtc);
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsBn = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

  const weekLabelEn =
    weekOffset === 0
      ? `This week · ${startParts.day} ${monthsEn[startParts.month - 1]} – ${endParts.day} ${monthsEn[endParts.month - 1]}`
      : `${startParts.day} ${monthsEn[startParts.month - 1]} – ${endParts.day} ${monthsEn[endParts.month - 1]}`;
  const weekLabelBn =
    weekOffset === 0
      ? `এই সপ্তাহ · ${startParts.day} ${monthsBn[startParts.month - 1]} – ${endParts.day} ${monthsBn[endParts.month - 1]}`
      : `${startParts.day} ${monthsBn[startParts.month - 1]} – ${endParts.day} ${monthsBn[endParts.month - 1]}`;

  return { start: startUtc, end: endUtc, days, weekLabelEn, weekLabelBn };
}

/**
 * Returns the calendar month in Asia/Dhaka offset by `monthOffset` (0 = current month).
 */
export function getDhakaMonthRange(monthOffset = 0, now = new Date()): {
  start: Date;
  end: Date;
  labelEn: string;
  labelBn: string;
  daysInMonth: number;
} {
  const p = getDhakaParts(now);
  const targetDate = new Date(Date.UTC(p.year, p.month - 1 + monthOffset, 1));
  const y = targetDate.getUTCFullYear();
  const m = targetDate.getUTCMonth() + 1;
  const start = dhakaDateToUtcStart(y, m, 1);
  const nextMonthStart = dhakaDateToUtcStart(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1);
  const end = new Date(nextMonthStart.getTime() - 1);
  const daysInMonth = Math.round((nextMonthStart.getTime() - start.getTime()) / 86400000);

  const monthsEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthsBn = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];

  return {
    start,
    end,
    labelEn: `${monthsEn[m - 1]} ${y}`,
    labelBn: `${monthsBn[m - 1]} ${y}`,
    daysInMonth,
  };
}

export function getGreeting(lang: Language, now = new Date()): string {
  const { hour } = getDhakaParts(now);
  if (lang === 'bn') {
    if (hour >= 5 && hour < 12) return 'আসসালামু আলাইকুম · শুভ সকাল';
    if (hour >= 12 && hour < 17) return 'আসসালামু আলাইকুম · শুভ দুপুর';
    if (hour >= 17 && hour < 21) return 'আসসালামু আলাইকুম · শুভ সন্ধ্যা';
    return 'আসসালামু আলাইকুম';
  }
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

const SHORT_DT_FMT_EN = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_CONFIG.timezone,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const SHORT_DT_FMT_BN = new Intl.DateTimeFormat('bn-BD', {
  timeZone: APP_CONFIG.timezone,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

let cachedDayCheckAt = 0;
let cachedTodayKey = '';
let cachedYesterdayKey = '';

function getCachedDayKeys(): { todayKey: string; yesterdayKey: string } {
  const nowMs = Date.now();
  if (nowMs - cachedDayCheckAt > 30000 || !cachedTodayKey) {
    cachedTodayKey = getDhakaParts(new Date(nowMs)).dateKey;
    cachedYesterdayKey = getDhakaParts(new Date(nowMs - 86400000)).dateKey;
    cachedDayCheckAt = nowMs;
  }
  return { todayKey: cachedTodayKey, yesterdayKey: cachedYesterdayKey };
}

export function formatShortDateTime(iso: string, lang: Language): string {
  const d = new Date(iso);
  const { todayKey, yesterdayKey } = getCachedDayKeys();
  const targetParts = getDhakaParts(d);
  const hh = String(targetParts.hour).padStart(2, '0');
  const mm = String(targetParts.minute).padStart(2, '0');

  if (targetParts.dateKey === todayKey) {
    return lang === 'bn' ? `আজ · ${hh}:${mm}` : `Today · ${hh}:${mm}`;
  }

  if (targetParts.dateKey === yesterdayKey) {
    return lang === 'bn' ? `গতকাল · ${hh}:${mm}` : `Yesterday · ${hh}:${mm}`;
  }

  return (lang === 'bn' ? SHORT_DT_FMT_BN : SHORT_DT_FMT_EN).format(d);
}

export function toDhakaDateInputValue(date: Date = new Date()): string {
  return getDhakaParts(date).dateKey;
}

export function dhakaDateInputToIso(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date().toISOString();
  const nowP = getDhakaParts();
  if (dateStr === nowP.dateKey) return new Date().toISOString();
  // Store at 12:00 PM Asia/Dhaka for backdated entries so date is unambiguous
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0) - DHAKA_OFFSET_MS).toISOString();
}
