export interface AgeResult {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
  totalHours: number;
  totalMinutes: number;
  totalSeconds: number;
  birthDayOfWeek: string;
  nextBirthdayDate: string;
  nextBirthdayWeekday: string;
  nextBirthdayMonths: number;
  nextBirthdayDays: number;
  daysUntilNextBirthday: number;
  isTodayBirthday: boolean;
}

export interface DateDiffResult {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  totalWeeks: number;
  totalMonths: number;
  totalHours: number;
  startDayOfWeek: string;
  endDayOfWeek: string;
}

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDisplayDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  if (!d) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const mon = MONTHS_SHORT[d.getMonth()];
  const yr = d.getFullYear();
  return `${day} ${mon} ${yr}`;
}

export function getLocalTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (year < 1900 || year > 2200) return null;
  const d = new Date(year, month, day);
  if (d.getFullYear() === year && d.getMonth() === month && d.getDate() === day) {
    return d;
  }
  return null;
}

export function formatLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateAge(dobStr: string, targetDateStr = getLocalTodayString()): AgeResult | null {
  const dob = parseLocalDate(dobStr);
  const target = parseLocalDate(targetDateStr);
  if (!dob || !target) return null;
  if (dob > target) return null;

  let years = target.getFullYear() - dob.getFullYear();
  let months = target.getMonth() - dob.getMonth();
  let days = target.getDate() - dob.getDate();

  if (days < 0) {
    months--;
    // Get days in previous month of target
    const prevMonth = new Date(target.getFullYear(), target.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years--;
    months += 12;
  }

  // Exact UTC calendar day difference (immune to DST 23h/25h shifts)
  const utcDob = Date.UTC(dob.getFullYear(), dob.getMonth(), dob.getDate());
  const utcTarget = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const totalDays = Math.max(0, Math.round((utcTarget - utcDob) / (1000 * 60 * 60 * 24)));
  const totalHours = totalDays * 24;
  const totalMinutes = totalHours * 60;
  const totalSeconds = totalMinutes * 60;
  const totalWeeks = Math.floor(totalDays / 7);
  const totalMonths = years * 12 + months;

  const birthDayOfWeek = DAYS_OF_WEEK[dob.getDay()];

  // Next birthday calculation
  const currentYear = target.getFullYear();
  let nextBday = new Date(currentYear, dob.getMonth(), dob.getDate());

  // Handle Feb 29 in non-leap years
  if (dob.getMonth() === 1 && dob.getDate() === 29) {
    const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
    if (!isLeap(currentYear)) {
      nextBday = new Date(currentYear, 1, 28);
    }
  }

  if (nextBday < target) {
    nextBday = new Date(currentYear + 1, dob.getMonth(), dob.getDate());
    if (dob.getMonth() === 1 && dob.getDate() === 29) {
      const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
      if (!isLeap(currentYear + 1)) {
        nextBday = new Date(currentYear + 1, 1, 28);
      }
    }
  }

  const utcNextBday = Date.UTC(nextBday.getFullYear(), nextBday.getMonth(), nextBday.getDate());
  const daysUntilNextBirthday = Math.max(0, Math.round((utcNextBday - utcTarget) / (1000 * 60 * 60 * 24)));
  const isTodayBirthday = dob.getMonth() === target.getMonth() && dob.getDate() === target.getDate();

  let nextBirthdayMonths =
    (nextBday.getFullYear() - target.getFullYear()) * 12 +
    (nextBday.getMonth() - target.getMonth());
  let nextBirthdayDays = nextBday.getDate() - target.getDate();
  if (nextBirthdayDays < 0) {
    nextBirthdayMonths--;
    const prevMonthOfNext = new Date(nextBday.getFullYear(), nextBday.getMonth(), 0);
    nextBirthdayDays += prevMonthOfNext.getDate();
  }

  const nextBirthdayWeekday = DAYS_OF_WEEK[nextBday.getDay()];

  return {
    years,
    months,
    days,
    totalMonths,
    totalWeeks,
    totalDays,
    totalHours,
    totalMinutes,
    totalSeconds,
    birthDayOfWeek,
    nextBirthdayDate: formatLocalDate(nextBday),
    nextBirthdayWeekday,
    nextBirthdayMonths: isTodayBirthday ? 0 : nextBirthdayMonths,
    nextBirthdayDays: isTodayBirthday ? 0 : nextBirthdayDays,
    daysUntilNextBirthday: isTodayBirthday ? 0 : daysUntilNextBirthday,
    isTodayBirthday,
  };
}

export function calculateDateDifference(startDateStr: string, endDateStr: string): DateDiffResult | null {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  if (!start || !end) return null;
  if (start > end) return null;

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months--;
    const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years--;
    months += 12;
  }

  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const totalDays = Math.max(0, Math.round((utcEnd - utcStart) / (1000 * 60 * 60 * 24)));
  const totalHours = totalDays * 24;
  const totalWeeks = Math.floor(totalDays / 7);
  const totalMonths = years * 12 + months;

  return {
    years,
    months,
    days,
    totalDays,
    totalWeeks,
    totalMonths,
    totalHours,
    startDayOfWeek: DAYS_OF_WEEK[start.getDay()],
    endDayOfWeek: DAYS_OF_WEEK[end.getDay()],
  };
}

export function modifyDate(
  baseDateStr: string,
  amount: number,
  unit: 'days' | 'weeks' | 'months' | 'years',
  operation: 'add' | 'subtract'
): string | null {
  const d = parseLocalDate(baseDateStr);
  if (!d || !Number.isFinite(amount)) return null;

  const multiplier = operation === 'add' ? 1 : -1;
  const val = Math.trunc(amount) * multiplier;

  const res = new Date(d.getTime());
  if (unit === 'days') {
    res.setDate(res.getDate() + val);
  } else if (unit === 'weeks') {
    res.setDate(res.getDate() + val * 7);
  } else if (unit === 'months' || unit === 'years') {
    const targetDay = res.getDate();
    const monthShift = unit === 'months' ? val : val * 12;
    const clampedBase = new Date(res.getFullYear(), res.getMonth() + monthShift, 1);
    const maxDay = new Date(
      clampedBase.getFullYear(),
      clampedBase.getMonth() + 1,
      0
    ).getDate();
    res.setFullYear(
      clampedBase.getFullYear(),
      clampedBase.getMonth(),
      Math.min(targetDay, maxDay)
    );
  }

  return formatLocalDate(res);
}
