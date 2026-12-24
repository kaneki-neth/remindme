import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { AppIcon, Button } from './ui';

export function UpdateBanner() {
  const { colors, typography, radii, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const isCheckingRef = useRef(false);

  const checkAndFetchUpdate = useCallback(async () => {
    if (__DEV__ || !Updates.isEnabled || isCheckingRef.current || updateReady) {
      return;
    }
    isCheckingRef.current = true;
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check?.isAvailable) {
        const fetched = await Updates.fetchUpdateAsync();
        if (fetched?.isNew) {
          setUpdateReady(true);
          setDismissed(false);
        }
      }
    } catch {
      // Offline or update server unreachable — stay silent and local-first.
    } finally {
      isCheckingRef.current = false;
    }
  }, [updateReady]);

  useEffect(() => {
    checkAndFetchUpdate();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkAndFetchUpdate();
      }
    });

    return () => {
      sub.remove();
    };
  }, [checkAndFetchUpdate]);

  const handleRestart = async () => {
    if (isReloading) {
      return;
    }
    setIsReloading(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setIsReloading(false);
    }
  };

  if (!updateReady || dismissed) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 8) + 6,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      <View
        style={[
          styles.banner,
          {
            backgroundColor: colors.primaryContainer,
            borderColor: colors.primary,
            borderRadius: radii.lg,
            padding: spacing.md,
          },
        ]}
      >
        <View style={styles.leftRow}>
          <AppIcon name="sync" size={20} color={colors.onPrimaryContainer} />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                typography.labelLg,
                { color: colors.onPrimaryContainer },
              ]}
            >
              Update ready
            </Text>
            <Text
              style={[
                typography.bodySm,
                { color: colors.onPrimaryContainer },
              ]}
            >
              Restart RemindMe to apply the latest changes.
            </Text>
          </View>
        </View>

        <View style={styles.rightRow}>
          <Button
            label={isReloading ? 'Restarting…' : 'Restart'}
            variant="primary"
            size="sm"
            disabled={isReloading}
            onPress={handleRestart}
          />
          <Pressable
            onPress={() => setDismissed(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss update banner"
            style={styles.closeBtn}
          >
            <AppIcon
              name="close"
              size={18}
              color={colors.onPrimaryContainer}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 100,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 6,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  closeBtn: {
    padding: 4,
  },
});
