export type AppointmentRecurrenceIntervalWeeks = 1 | 2 | 3 | 4;

export function appointmentRecurrenceNextDate(
  startDate: string,
  intervalWeeks: number,
): string | null {
  const start = parseIsoDate(startDate);
  if (!start || !isSupportedInterval(intervalWeeks)) return null;
  start.setUTCDate(start.getUTCDate() + intervalWeeks * 7);
  return start.getUTCFullYear() > 9999 ? null : formatIsoDate(start);
}

/** Includes the initial appointment and every repeat through the selected end date. */
export function appointmentRecurrenceDates(
  startDate: string,
  intervalWeeks: number,
  untilDate: string,
): string[] {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(untilDate);
  const nextDate = appointmentRecurrenceNextDate(startDate, intervalWeeks);
  if (!start || !end || !nextDate || untilDate < nextDate) return [];

  const dates: string[] = [];
  const current = new Date(start);
  while (current <= end) {
    dates.push(formatIsoDate(current));
    current.setUTCDate(current.getUTCDate() + intervalWeeks * 7);
    if (current.getUTCFullYear() > 9999) break;
  }
  return dates.length > 1 ? dates : [];
}

function isSupportedInterval(value: number): value is AppointmentRecurrenceIntervalWeeks {
  return Number.isInteger(value) && value >= 1 && value <= 4;
}

function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1) return null;

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function formatIsoDate(date: Date): string {
  return `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}
