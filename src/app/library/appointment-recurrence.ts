const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const ALLOWED_INTERVALS = [1, 2, 3, 4] as const;

export function appointmentRecurrenceDates(startDate: string, intervalWeeks: number, endDate: string): string[] {
  if (!ALLOWED_INTERVALS.includes(intervalWeeks as (typeof ALLOWED_INTERVALS)[number])) return [];
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (start === null || end === null || start > end) return [];

  const step = intervalWeeks * 7 * DAY_MILLISECONDS;
  const dates: string[] = [];
  for (let current = start; current <= end; current += step) {
    dates.push(new Date(current).toISOString().slice(0, 10));
  }
  return dates;
}

function parseDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return null;
  return timestamp;
}
