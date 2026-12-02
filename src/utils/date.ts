export function toDayKey(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatHeaderDate(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatWeekLabel(date: Date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date);
}

export function formatDayNumber(date: Date) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric" }).format(date);
}

export function addDays(date: Date, offset: number) {
  const out = new Date(date);
  out.setDate(out.getDate() + offset);
  return out;
}

export function startOfWeek(date: Date) {
  const out = new Date(date);
  out.setHours(0, 0, 0, 0);
  out.setDate(out.getDate() - out.getDay());
  return out;
}

export function isSameLocalDate(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function parseDateValue(value: unknown): Date | null {
  if (!value) return null;
  if (typeof (value as { toDate?: () => Date }).toDate === "function") {
    const d = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Parses a "YYYY-MM-DD" day key as a local calendar date (midnight local time).
 * Avoids `new Date("YYYY-MM-DD")`, which parses as UTC and can shift to the previous day.
 */
export function parseDayKeyLocal(dayKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, monthIndex, day);
  if (date.getFullYear() !== year || date.getMonth() !== monthIndex || date.getDate() !== day) {
    return null;
  }
  return date;
}

/** Formats a "YYYY-MM-DD" day key like "Wed, Dec 2" in the device locale. */
export function formatDayKeyShort(dayKey: string, locale?: string): string | null {
  const date = parseDayKeyLocal(dayKey);
  if (!date) return null;
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatPlannedToastMessage(
  result: { dateKey: string; alreadyPlanned: boolean },
  locale?: string,
): string {
  const label = formatDayKeyShort(result.dateKey, locale);
  if (!label) return result.alreadyPlanned ? "Already planned." : "Planned.";
  return result.alreadyPlanned ? `Already planned for ${label}.` : `Planned for ${label}.`;
}
