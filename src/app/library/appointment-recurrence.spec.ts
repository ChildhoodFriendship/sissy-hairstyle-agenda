import { describe, expect, it } from 'vitest';
import { appointmentRecurrenceDates } from './appointment-recurrence';

describe('appointmentRecurrenceDates', () => {
  it('includes the start date and repeats every selected number of weeks through the inclusive expiry date', () => {
    expect(appointmentRecurrenceDates('2026-12-01', 2, '2027-01-12')).toEqual([
      '2026-12-01', '2026-12-15', '2026-12-29', '2027-01-12',
    ]);
  });

  it('keeps a single occurrence when the expiry date is the start date', () => {
    expect(appointmentRecurrenceDates('2026-12-01', 4, '2026-12-01')).toEqual(['2026-12-01']);
  });

  it.each([
    { start: '', interval: 1, end: '2026-12-01' },
    { start: '2026-12-01', interval: 0, end: '2027-01-01' },
    { start: '2026-12-01', interval: 5, end: '2027-01-01' },
    { start: '2026-12-01', interval: 2.5, end: '2027-01-01' },
    { start: '2026-02-30', interval: 1, end: '2026-03-30' },
    { start: '2026-12-15', interval: 1, end: '2026-12-01' },
  ])('returns no occurrences for invalid recurrence input %#', ({ start, interval, end }) => {
    expect(appointmentRecurrenceDates(start, interval, end)).toEqual([]);
  });
});
