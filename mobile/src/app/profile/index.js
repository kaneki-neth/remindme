import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  ScreenHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  clearLocalProfile,
  formatGreetingWithName,
  getLocalProfile,
  getProfileInitials,
  saveLocalProfile,
} from '../../features/profile/localProfile';
import { useTheme } from '../../theme';
import { getDeviceTimezoneId } from '../../utils/datetime';

export default function ProfileScreen() {
  const { colors, typography, radii, spacing } = useTheme();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [errors, setErrors] = useState({});
  const [savedNotice, setSavedNotice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setErrors({});
    try {
      const profile = await getLocalProfile(getDatabase());
      if (profile && profile.displayName) {
        setDisplayName(profile.displayName);
        setEmail(profile.email ?? '');
        setHasExistingProfile(true);
      } else {
        setDisplayName('');
        setEmail('');
        setHasExistingProfile(false);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const handleSave = async () => {
    Keyboard.dismiss();
    setErrors({});
    setSavedNotice(null);
    setIsSaving(true);
    try {
      await saveLocalProfile(getDatabase(), { displayName, email });
      setHasExistingProfile(true);
      setSavedNotice('Profile saved locally.');
    } catch (err) {
      if (err?.errors) {
        setErrors(err.errors);
      } else {
        setErrors({
          form: err instanceof Error ? err.message : 'Unable to save profile.',
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = () => {
    Alert.alert(
      'Clear local profile?',
      'Your name and optional email will be removed from this device. Your reminders and tasks will not be affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearLocalProfile(getDatabase());
            setDisplayName('');
            setEmail('');
            setHasExistingProfile(false);
            setSavedNotice('Local profile cleared.');
          },
        },
      ]
    );
  };

  const initials = getProfileInitials(displayName);
  const greetingPreview = formatGreetingWithName(new Date(), displayName);
  const timezoneId = getDeviceTimezoneId();

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Profile"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
        rightElement={
          <Button
            label={isSaving ? 'Saving…' : 'Save'}
            variant="primary"
            size="sm"
            disabled={isSaving}
            onPress={handleSave}
          />
        }
      />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.lg,
            paddingBottom: spacing.section,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <Card tone="primary" bordered={false} style={styles.previewCard}>
            <View
              style={[
                styles.avatar,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radii.pill,
                },
              ]}
            >
              {initials ? (
                <Text
                  style={[
                    typography.headlineMd,
                    { color: colors.onPrimary },
                  ]}
                >
                  {initials}
                </Text>
              ) : (
                <AppIcon name="person" size={26} color={colors.onPrimary} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  typography.labelMd,
                  { color: colors.onPrimaryContainer },
                ]}
              >
                Dashboard greeting preview
              </Text>
              <Text
                style={[
                  typography.headlineMd,
                  { color: colors.onPrimaryContainer, marginTop: 2 },
                ]}
                numberOfLines={1}
              >
                {greetingPreview}
              </Text>
            </View>
          </Card>

          {errors.form ? (
            <Card tone="error" bordered={false}>
              <Text
                style={[typography.bodySm, { color: colors.onErrorContainer }]}
              >
                {errors.form}
              </Text>
            </Card>
          ) : null}

          {savedNotice ? (
            <Card tone="success" bordered={false}>
              <Text
                style={[
                  typography.bodySm,
                  { color: colors.onSuccessContainer },
                ]}
              >
                {savedNotice}
              </Text>
            </Card>
          ) : null}

          <Card tone="low" style={{ gap: spacing.md }}>
            <View style={{ gap: 6 }}>
              <Text style={typography.labelMd}>Your name *</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="e.g. Maya"
                placeholderTextColor={colors.onSurfaceVariant}
                maxLength={60}
                autoCapitalize="words"
                style={[
                  typography.bodyLg,
                  styles.input,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: errors.displayName
                      ? colors.error
                      : colors.outlineVariant,
                    color: colors.onSurface,
                    borderRadius: radii.md,
                  },
                ]}
              />
              {errors.displayName ? (
                <Text style={[typography.bodySm, { color: colors.error }]}>
                  {errors.displayName}
                </Text>
              ) : (
                <Text style={typography.bodySm}>
                  Shown in your Home dashboard greeting.
                </Text>
              )}
            </View>

            <View style={{ gap: 6 }}>
              <Text style={typography.labelMd}>Email (optional)</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                placeholderTextColor={colors.onSurfaceVariant}
                maxLength={120}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  typography.bodyLg,
                  styles.input,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: errors.email
                      ? colors.error
                      : colors.outlineVariant,
                    color: colors.onSurface,
                    borderRadius: radii.md,
                  },
                ]}
              />
              {errors.email ? (
                <Text style={[typography.bodySm, { color: colors.error }]}>
                  {errors.email}
                </Text>
              ) : (
                <Text style={typography.bodySm}>
                  Saved on this device only. Cloud backup & sync coming soon.
                </Text>
              )}
            </View>
          </Card>

          <Card tone="low" style={{ gap: spacing.md }}>
            <View style={styles.rowBetween}>
              <Text style={typography.titleMd}>Device & storage</Text>
              <Badge label="On device" tone="secondary" />
            </View>

            <View style={styles.infoRow}>
              <AppIcon
                name="schedule"
                size={18}
                color={colors.onSurfaceVariant}
              />
              <View style={{ flex: 1 }}>
                <Text style={typography.labelMd}>Timezone</Text>
                <Text style={[typography.monoSm, { marginTop: 2 }]}>
                  {timezoneId}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.divider,
                { backgroundColor: colors.outlineVariant },
              ]}
            />

            <View style={styles.infoRow}>
              <AppIcon
                name="lock"
                size={18}
                color={colors.onSurfaceVariant}
              />
              <View style={{ flex: 1 }}>
                <Text style={typography.labelMd}>Private storage</Text>
                <Text style={[typography.bodySm, { marginTop: 2 }]}>
                  Your profile and reminders stay on this device. No sign-in
                  required.
                </Text>
              </View>
            </View>
          </Card>

          {hasExistingProfile ? (
            <Button
              label="Clear local profile"
              icon="delete"
              variant="danger"
              fullWidth
              onPress={handleClear}
            />
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
});
