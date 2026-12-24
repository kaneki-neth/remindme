import {
  buildMonthGrid,
  groupRemindersByLocalDate,
  toLocalDateKey,
} from '../../src/domain/calendar/monthGrid';

describe('calendar monthGrid helpers', () => {
  test('toLocalDateKey formats local Date into YYYY-MM-DD', () => {
    const d = new Date(2026, 11, 20, 15, 30, 0);
    expect(toLocalDateKey(d)).toBe('2026-12-20');
    expect(toLocalDateKey('invalid')).toBeNull();
  });

  test('buildMonthGrid returns 35 or 42 Sunday-first cells covering the entire month', () => {
    // December 2026 starts on Tuesday (2) and has 31 days -> 35 cells
    const dec2026 = buildMonthGrid(2026, 11);
    expect(dec2026).toHaveLength(35);
    expect(dec2026[0].dateKey).toBe('2026-11-29');
    expect(dec2026[0].inCurrentMonth).toBe(false);
    expect(dec2026[2].dateKey).toBe('2026-12-01');
    expect(dec2026[2].inCurrentMonth).toBe(true);
    expect(dec2026[32].dateKey).toBe('2026-12-31');
    expect(dec2026[32].inCurrentMonth).toBe(true);
  });

  test('buildMonthGrid expands to 42 cells when a month spans 6 weeks', () => {
    // August 2026 starts on Saturday (6) and has 31 days -> 37 -> 42 cells
    const aug2026 = buildMonthGrid(2026, 7);
    expect(aug2026).toHaveLength(42);
    expect(aug2026.filter((c) => c.inCurrentMonth)).toHaveLength(31);
  });

  test('groupRemindersByLocalDate groups, sorts chronologically, and flags overdue days', () => {
    const now = new Date(2026, 11, 20, 12, 0, 0);
    const overdue = new Date(2026, 11, 19, 10, 0, 0).toISOString();
    const todayLate = new Date(2026, 11, 20, 17, 0, 0).toISOString();
    const todayEarly = new Date(2026, 11, 20, 15, 30, 0).toISOString();

    const grouped = groupRemindersByLocalDate(
      [
        { id: '1', title: 'Late', status: 'active', dueAtUtc: todayLate },
        { id: '2', title: 'Early', status: 'active', dueAtUtc: todayEarly },
        { id: '3', title: 'Past', status: 'active', dueAtUtc: overdue },
        { id: '4', title: 'No date', status: 'active', dueAtUtc: null },
      ],
      { now }
    );

    expect(grouped['2026-12-19'].hasOverdue).toBe(true);
    expect(grouped['2026-12-19'].items.map((r) => r.id)).toEqual(['3']);
    expect(grouped['2026-12-20'].hasOverdue).toBe(false);
    expect(grouped['2026-12-20'].items.map((r) => r.id)).toEqual(['2', '1']);
  });
});
