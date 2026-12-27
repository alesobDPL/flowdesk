import { expect, it } from 'vitest';
import { addCalendarDays } from '../src/dates.js';

it.each<[string, number, string]>([
  ['2026-11-22', -7, '2026-11-15'],
  ['2026-12-30', 5, '2027-01-04'],
  ['2028-02-28', 1, '2028-02-29'],
  // Chile moves its clocks forward on this day.
  ['2026-09-06', -1, '2026-09-05'],
  ['2026-11-22', 0, '2026-11-22'],
])('adds calendar days: %s %i -> %s', (date, days, expected) => {
  expect(addCalendarDays(date, days)).toBe(expected);
});
