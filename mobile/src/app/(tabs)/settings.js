import { useCallback, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { DATABASE_NAME, getDatabase } from '../../database/client';
import { collectNotificationDiagnostics } from '../../features/notifications/diagnostics';
import { runReliabilityCheckAndReconcile } from '../../features/notifications/reliability';
import {
  getNotificationShowDetailsPreference,
  setNotificationShowDetailsPreference,
} from '../../features/notifications/scheduler';
import { getMeta, setMeta } from '../../repositories/appMetaRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { colors, radii, spacing, typography } from '../../theme';
import { formatDueDateTime } from '../../utils/datetime';
import { generateUuid } from '../../utils/uuid';

const SMOKE_TEST_KEY = 'foundation_smoke_test';

const PERMISSION_LABELS = {
  granted: 'Granted',
  denied: 'Denied',
  undetermined: 'Not requested',
};

export default function SettingsScreen() {
  const [record, setRecord] = useState(null);
  const [schemaVersion, setSchemaVersion] = useState(null);
  const [permission, setPermission] = useState({
    status: 'undetermined',
    granted: false,
    canAskAgain: true,
  });
  const [showDetails, setShowDetails] = useState(false);
  const [diagnostics, setDiagnostics] = useState(null);
  const [reconcileSummary, setReconcileSummary] = useState(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    setError(null);
    try {
      const db = getDatabase();
      const [versionRow, existingRecord, showDetailsPref, diag] =
        await Promise.all([
          db.getFirstAsync(
            'SELECT MAX(version) AS currentVersion FROM schema_migrations;'
          ),
          getMeta(db, SMOKE_TEST_KEY),
          getNotificationShowDetailsPreference(db),
          collectNotificationDiagnostics(db),
        ]);

      setSchemaVersion(versionRow?.currentVersion ?? 0);
      setRecord(existingRecord);
      setShowDetails(showDetailsPref);
      setDiagnostics(diag);
      setPermission(diag.permission);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const handleRequestPermission = async () => {
    setError(null);
    try {
      const nextStatus = await expoNotificationAdapter.requestPermission();
      setPermission(nextStatus);
      if (nextStatus.granted) {
        const result = await runReliabilityCheckAndReconcile(getDatabase());
        setReconcileSummary(result.reconcileSummary);
      }
      const nextDiag = await collectNotificationDiagnostics(getDatabase());
      setDiagnostics(nextDiag);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to request notification permission.'
      );
    }
  };

  const handleReconcileNow = async () => {
    setError(null);
    setIsReconciling(true);
    try {
      const db = getDatabase();
      const result = await runReliabilityCheckAndReconcile(db);
      setReconcileSummary(result.reconcileSummary);
      const nextDiag = await collectNotificationDiagnostics(db);
      setDiagnostics(nextDiag);
      setPermission(nextDiag.permission);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reconcile notifications.'
      );
    } finally {
      setIsReconciling(false);
    }
  };

  const handleOpenSystemSettings = async () => {
    try {
      await Linking.openSettings();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to open system settings.'
      );
    }
  };

  const handleToggleShowDetails = async (nextValue) => {
    setError(null);
    try {
      const db = getDatabase();
      await setNotificationShowDetailsPreference(db, nextValue);
      setShowDetails(nextValue);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update notification privacy setting.'
      );
    }
  };

  const handleWriteTestRecord = async () => {
    setError(null);
    try {
      const db = getDatabase();
      const testId = generateUuid();
      await setMeta(db, SMOKE_TEST_KEY, testId);
      const persisted = await getMeta(db, SMOKE_TEST_KEY);
      setRecord(persisted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to write SQLite test record.');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Notifications</Text>
        <Text style={styles.metaLine}>
          Permission: {PERMISSION_LABELS[permission.status] ?? permission.status}
        </Text>

        {!permission.granted ? (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              {permission.status === 'denied'
                ? 'Notifications are currently denied. Enable notifications for RemindMe in your device Settings to receive local reminders.'
                : 'Allow notification permission so scheduled reminders can alert you.'}
            </Text>
            {permission.canAskAgain ? (
              <Pressable style={styles.button} onPress={handleRequestPermission}>
                <Text style={styles.buttonText}>Allow Notifications</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <Text style={styles.caption}>
            Local notifications are enabled. Note that OS Focus/Do Not Disturb and
            battery optimization settings may still affect delivery timing.
          </Text>
        )}

        <View style={styles.divider} />

        <View style={styles.toggleRow}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleLabel}>
              Show reminder details on notifications
            </Text>
            <Text style={styles.caption}>
              Off by default for lock-screen privacy. When off, notifications show
              generic text ("RemindMe · You have a reminder."). Applies to newly
              scheduled or updated reminders.
            </Text>
          </View>
          <Switch value={showDetails} onValueChange={handleToggleShowDetails} />
        </View>

        <View style={styles.divider} />

        <Text style={styles.toggleLabel}>Notification Health & Diagnostics</Text>
        <Text style={styles.caption}>
          Checks active reminders against OS-pending alerts within the 7-day
          rolling window (capped at {diagnostics?.globalCap ?? 48} alerts for
          platform limits). Android and iOS may still delay or suppress alerts
          under Focus/DND, Doze, battery optimization, or after a reboot until
          the app is reopened.
        </Text>

        {diagnostics ? (
          <View style={styles.diagBox}>
            <Text style={styles.diagLine}>
              Timezone: {diagnostics.currentTimezoneId}
              {diagnostics.timezoneDrift ? ' (changed — reconcile recommended)' : ''}
            </Text>
            <Text style={styles.diagLine}>
              Active reminders: {diagnostics.activeReminderCount} · Tracked alerts:{' '}
              {diagnostics.dbTrackedScheduledCount} · OS pending:{' '}
              {diagnostics.osPendingCount}
            </Text>
            <Text style={styles.diagLine}>
              Last reconciled:{' '}
              {diagnostics.lastReconciledAtUtc
                ? formatDueDateTime(diagnostics.lastReconciledAtUtc)
                : 'Not yet run'}
            </Text>
            {diagnostics.hasDrift ? (
              <Text style={styles.driftWarning}>
                Schedule drift detected ({diagnostics.missingFromOsCount} missing from OS,{' '}
                {diagnostics.untrackedInOsCount} untracked in OS). Tap Reconcile Now.
              </Text>
            ) : (
              <Text style={styles.healthyText}>
                Local schedule matches OS pending queue.
              </Text>
            )}
          </View>
        ) : null}

        <View style={styles.buttonRow}>
          <Pressable
            style={styles.button}
            onPress={handleReconcileNow}
            disabled={isReconciling}
          >
            <Text style={styles.buttonText}>
              {isReconciling ? 'Reconciling…' : 'Reconcile Now'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.secondaryButton}
            onPress={handleOpenSystemSettings}
          >
            <Text style={styles.secondaryButtonText}>System Settings</Text>
          </Pressable>
        </View>

        {reconcileSummary ? (
          <View style={styles.recordBox}>
            <Text style={styles.recordLabel}>Last reconciliation</Text>
            <Text style={styles.caption}>
              Scheduled: {reconcileSummary.scheduledCount} · Kept:{' '}
              {reconcileSummary.keptCount} · Cancelled:{' '}
              {reconcileSummary.cancelledCount}
              {reconcileSummary.skippedByCapCount > 0
                ? ` · Deferred by cap: ${reconcileSummary.skippedByCapCount}`
                : ''}
            </Text>
          </View>
        ) : null}

        {diagnostics?.recentFailures?.length > 0 ? (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>Recent scheduling failures:</Text>
            {diagnostics.recentFailures.map((ev) => (
              <Text key={ev.id} style={styles.warningText}>
                • {ev.details ?? 'Scheduling failed'} ({formatDueDateTime(ev.occurredAtUtc)})
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Storage Mode</Text>
        <Text style={styles.cardBody}>
          RemindMe is running in local-only mode. Your reminders and settings are
          stored on this device and are not automatically backed up to the cloud.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>SQLite Storage Check</Text>
        <Text style={styles.metaLine}>Database: {DATABASE_NAME}</Text>
        <Text style={styles.metaLine}>
          Schema version: {schemaVersion === null ? 'Loading…' : schemaVersion}
        </Text>

        {record ? (
          <View style={styles.recordBox}>
            <Text style={styles.recordLabel}>Persisted test record</Text>
            <Text style={styles.recordValue}>{record.value}</Text>
            <Text style={styles.caption}>Updated (UTC): {record.updatedAtUtc}</Text>
          </View>
        ) : (
          <Text style={styles.caption}>
            No test record saved yet. Tap below to write one and restart the app
            to verify persistence.
          </Text>
        )}

        <Pressable style={styles.button} onPress={handleWriteTestRecord}>
          <Text style={styles.buttonText}>Write Test Record</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  cardTitle: {
    ...typography.heading,
    marginBottom: spacing.sm,
  },
  cardBody: {
    ...typography.body,
  },
  metaLine: {
    ...typography.body,
    marginBottom: spacing.xs,
  },
  warningBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.sm,
    padding: spacing.md,
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  warningText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#92400E',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  toggleCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  recordBox: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  recordLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
    marginBottom: spacing.xs,
  },
  recordValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  caption: {
    ...typography.caption,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
  },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 14,
  },
  diagBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  diagLine: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  driftWarning: {
    fontSize: 13,
    fontWeight: '600',
    color: '#92400E',
    marginTop: spacing.xs,
  },
  healthyText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success,
    marginTop: spacing.xs,
  },
});
