function parseWeekdays(weekdaysJson) {
  if (!weekdaysJson) {
    return [];
  }
  try {
    const parsed = JSON.parse(weekdaysJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRecurrenceRuleRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    reminderId: row.reminder_id,
    mode: row.mode,
    frequency: row.frequency,
    intervalValue: row.interval_value,
    intervalUnit: row.interval_unit ?? null,
    weekdays: parseWeekdays(row.weekdays_json),
    dayOfMonth: row.day_of_month ?? null,
    timeOfDay: row.time_of_day ?? null,
    timezoneId: row.timezone_id,
    startDateUtc: row.start_date_utc,
    endDateUtc: row.end_date_utc ?? null,
    maxOccurrences: row.max_occurrences ?? null,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function getRecurrenceRuleForReminder(db, reminderId) {
  const row = await db.getFirstAsync(
    'SELECT * FROM recurrence_rules WHERE reminder_id = ? LIMIT 1;',
    [reminderId]
  );
  return mapRecurrenceRuleRow(row);
}

export async function upsertRecurrenceRule(db, rule) {
  const existing = await getRecurrenceRuleForReminder(db, rule.reminderId);
  const weekdaysJson =
    Array.isArray(rule.weekdays) && rule.weekdays.length > 0
      ? JSON.stringify(rule.weekdays)
      : null;

  if (existing) {
    await db.runAsync(
      `UPDATE recurrence_rules
       SET
         mode = ?,
         frequency = ?,
         interval_value = ?,
         interval_unit = ?,
         weekdays_json = ?,
         day_of_month = ?,
         time_of_day = ?,
         timezone_id = ?,
         start_date_utc = ?,
         end_date_utc = ?,
         max_occurrences = ?,
         updated_at_utc = ?
       WHERE reminder_id = ?;`,
      [
        rule.mode,
        rule.frequency,
        rule.intervalValue,
        rule.intervalUnit ?? null,
        weekdaysJson,
        rule.dayOfMonth ?? null,
        rule.timeOfDay ?? null,
        rule.timezoneId,
        rule.startDateUtc,
        rule.endDateUtc ?? null,
        rule.maxOccurrences ?? null,
        rule.updatedAtUtc,
        rule.reminderId,
      ]
    );
    return getRecurrenceRuleForReminder(db, rule.reminderId);
  }

  await db.runAsync(
    `INSERT INTO recurrence_rules (
       id,
       reminder_id,
       mode,
       frequency,
       interval_value,
       interval_unit,
       weekdays_json,
       day_of_month,
       time_of_day,
       timezone_id,
       start_date_utc,
       end_date_utc,
       max_occurrences,
       created_at_utc,
       updated_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      rule.id,
      rule.reminderId,
      rule.mode,
      rule.frequency,
      rule.intervalValue,
      rule.intervalUnit ?? null,
      weekdaysJson,
      rule.dayOfMonth ?? null,
      rule.timeOfDay ?? null,
      rule.timezoneId,
      rule.startDateUtc,
      rule.endDateUtc ?? null,
      rule.maxOccurrences ?? null,
      rule.createdAtUtc,
      rule.updatedAtUtc,
    ]
  );

  return getRecurrenceRuleForReminder(db, rule.reminderId);
}

export async function deleteRecurrenceRuleForReminder(db, reminderId) {
  await db.runAsync('DELETE FROM recurrence_rules WHERE reminder_id = ?;', [
    reminderId,
  ]);
}
