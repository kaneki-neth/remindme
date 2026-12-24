import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppIcon,
  Card,
  EmptyState,
  IconButton,
  SectionHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  buildMonthGrid,
  formatMonthTitle,
  groupRemindersByLocalDate,
  toLocalDateKey,
  WEEKDAY_HEADERS,
} from '../../domain/calendar/monthGrid';
import { PRIORITY_LABELS, REMINDER_STATUSES } from '../../domain/reminders/constants';
import { listReminders } from '../../repositories/reminderRepository';
import { useTheme } from '../../theme';
import { formatHeaderDate, formatTimeOnly } from '../../utils/datetime';

export default function CalendarScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    toLocalDateKey(today)
  );
  const [reminders, setReminders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadReminders = useCallback(async () => {
    setIsLoading(true);
    try {
      const rows = await listReminders(getDatabase(), { status: null });
      setReminders(
        rows.filter((r) => r.status !== REMINDER_STATUSES.ARCHIVED)
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReminders();
    }, [loadReminders])
  );

  const gridCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const grouped = useMemo(
    () => groupRemindersByLocalDate(reminders),
    [reminders]
  );

  const selectedDayItems = grouped[selectedDateKey]?.items ?? [];

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDateKey]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayKey = toLocalDateKey(today);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: spacing.section,
          gap: spacing.lg,
        }}
      >
        <View style={styles.monthHeader}>
          <Text style={typography.displayLg}>
            {formatMonthTitle(viewYear, viewMonth)}
          </Text>
          <View style={styles.navButtons}>
            <IconButton
              icon="chevron_left"
              size={38}
              accessibilityLabel="Previous month"
              onPress={goPrevMonth}
            />
            <IconButton
              icon="chevron_right"
              size={38}
              accessibilityLabel="Next month"
              onPress={goNextMonth}
            />
          </View>
        </View>

        <Card tone="low" style={{ padding: spacing.md }}>
          <View style={styles.weekdayRow}>
            {WEEKDAY_HEADERS.map((day) => (
              <Text
                key={day}
                style={[
                  typography.labelSm,
                  styles.weekdayLabel,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.gridWrap}>
            {gridCells.map((cell) => {
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;
              const dayInfo = grouped[cell.dateKey];
              const hasItems = Boolean(dayInfo?.items?.length);
              const hasOverdue = Boolean(dayInfo?.hasOverdue);

              return (
                <Pressable
                  key={cell.dateKey}
                  onPress={() => setSelectedDateKey(cell.dateKey)}
                  style={[
                    styles.dayCell,
                    {
                      backgroundColor: isSelected
                        ? colors.primary
                        : isToday
                          ? colors.primaryContainer
                          : 'transparent',
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.labelMd,
                      {
                        color: isSelected
                          ? colors.onPrimary
                          : hasOverdue && cell.inCurrentMonth
                            ? colors.error
                            : cell.inCurrentMonth
                              ? colors.onSurface
                              : colors.outline,
                        fontWeight: isSelected || isToday ? '700' : '500',
                      },
                    ]}
                  >
                    {cell.dayNumber}
                  </Text>
                  <View style={styles.dotSlot}>
                    {hasItems ? (
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: isSelected
                              ? colors.onPrimary
                              : hasOverdue
                                ? colors.error
                                : colors.primary,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <View>
          <SectionHeader
            title={formatHeaderDate(selectedDateObj)}
            rightText={`${selectedDayItems.length} ${
              selectedDayItems.length === 1 ? 'reminder' : 'reminders'
            }`}
          />

          {isLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : selectedDayItems.length === 0 ? (
            <EmptyState
              icon="calendar_month"
              title="No reminders scheduled"
              body="Tap below to add a reminder for this date."
              actionLabel="Add reminder"
              onAction={() => router.push('/reminders/new')}
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {selectedDayItems.map((item) => {
                const isCompleted = item.status === REMINDER_STATUSES.COMPLETED;
                return (
                  <Card
                    key={item.id}
                    tone="low"
                    onPress={() => router.push(`/reminders/${item.id}`)}
                    style={styles.agendaRow}
                  >
                    <Text
                      style={[
                        typography.monoSm,
                        {
                          color: colors.primary,
                          fontWeight: '600',
                          width: 48,
                        },
                      ]}
                    >
                      {formatTimeOnly(item.dueAtUtc, { hour12: false })}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          typography.titleMd,
                          isCompleted && {
                            textDecorationLine: 'line-through',
                            color: colors.onSurfaceVariant,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text style={[typography.bodySm, { marginTop: 2 }]}>
                        {[
                          item.categoryName,
                          isCompleted
                            ? 'Completed'
                            : `${PRIORITY_LABELS[item.priority] ?? item.priority} priority`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <AppIcon
                      name="chevron_right"
                      size={20}
                      color={colors.onSurfaceVariant}
                    />
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  navButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayLabel: {
    width: '14.285%',
    textAlign: 'center',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dotSlot: {
    height: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 99,
  },
  agendaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  centered: {
    paddingVertical: 24,
    alignItems: 'center',
  },
});
