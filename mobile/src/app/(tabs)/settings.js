import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DATABASE_NAME, getDatabase } from '../../database/client';
import { getMeta, setMeta } from '../../repositories/appMetaRepository';
import { colors, radii, spacing, typography } from '../../theme';
import { generateUuid } from '../../utils/uuid';

const SMOKE_TEST_KEY = 'foundation_smoke_test';

export default function SettingsScreen() {
  const [record, setRecord] = useState(null);
  const [schemaVersion, setSchemaVersion] = useState(null);
  const [error, setError] = useState(null);

  const loadStorageStatus = useCallback(async () => {
    setError(null);
    try {
      const db = getDatabase();
      const versionRow = await db.getFirstAsync(
        'SELECT MAX(version) AS currentVersion FROM schema_migrations;'
      );
      const existingRecord = await getMeta(db, SMOKE_TEST_KEY);

      setSchemaVersion(versionRow?.currentVersion ?? 0);
      setRecord(existingRecord);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read SQLite state.');
    }
  }, []);

  useEffect(() => {
    loadStorageStatus();
  }, [loadStorageStatus]);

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

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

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
    marginBottom: spacing.md,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    marginBottom: spacing.md,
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
    fontSize: 15,
  },
});
