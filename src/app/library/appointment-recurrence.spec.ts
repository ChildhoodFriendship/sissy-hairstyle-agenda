import { appointmentRecurrenceDates, appointmentRecurrenceNextDate } from './appointment-recurrence';

describe('appointmentRecurrenceDates', () => {
  it('includes the first date and repeats on the same weekday through the end date', () => {
    expect(appointmentRecurrenceDates('2026-11-06', 2, '2026-12-18')).toEqual([
      '2026-11-06', '2026-11-20', '2026-12-04', '2026-12-18',
    ]);
  });

  it('returns the first repeat date for the selected weekly interval', () => {
    expect(appointmentRecurrenceNextDate('2026-11-06', 3)).toBe('2026-11-27');
  });

  it('rejects invalid dates, unsupported intervals, and an end date before the first repeat', () => {
    expect(appointmentRecurrenceDates('', 1, '2026-12-01')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-02-29', 1, '2026-04-01')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-02-30', 1, '2026-03-30')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-12-01', 0, '2027-01-01')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-12-01', 5, '2027-01-01')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-12-01', 2.5, '2027-01-01')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-12-15', 1, '2026-12-01')).toEqual([]);
    expect(appointmentRecurrenceDates('2026-11-06', 2, '2026-11-13')).toEqual([]);
    expect(appointmentRecurrenceNextDate('2026-11-06', 0)).toBeNull();
  });
});
