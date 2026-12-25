import Constants from 'expo-constants';
import {
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  isFirstTourStep,
  isLastTourStep,
} from '../domain/onboarding/tourSteps';
import { useTour } from '../features/onboarding/TourProvider';
import { brandColors, useTheme } from '../theme';
import { AppIcon, BrandMark, Button } from './ui';

const SPOTLIGHT_PADDING = 6;
const BACKDROP_COLOR = 'rgba(16, 14, 8, 0.72)';

export function TourOverlay() {
  const tour = useTour();
  const { colors, typography, radii, spacing } = useTheme();
  const { width: screenW, height: windowH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  if (!tour || !tour.isActive || !tour.currentStep || tour.isNavigatingModal) {
    return null;
  }

  const {
    currentStep,
    stepIndex,
    totalSteps,
    targetRect,
    mode,
    nextStep,
    prevStep,
    skipTour,
  } = tour;

  const atStart = isFirstTourStep(stepIndex);
  const atEnd = isLastTourStep(stepIndex, totalSteps);

  // In Android Expo Go (non-edge-to-edge host), measureInWindow reports y
  // relative to below the status bar while <Modal statusBarTranslucent> starts
  // behind it. In standalone/EAS builds (edge-to-edge), both share y = 0.
  const isExpoGo =
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo';
  const statusBarOffset =
    Platform.OS === 'android' && isExpoGo
      ? (StatusBar.currentHeight ?? insets.top ?? 0)
      : 0;
  const fullH = windowH + statusBarOffset;

  let cutout = null;
  if (targetRect) {
    const localX = targetRect.x;
    const localY = targetRect.y + statusBarOffset;
    const x = Math.max(4, localX - SPOTLIGHT_PADDING);
    const y = Math.max(4, localY - SPOTLIGHT_PADDING);
    const right = Math.min(
      screenW - 4,
      localX + targetRect.width + SPOTLIGHT_PADDING
    );
    const bottom = Math.min(
      fullH - 4,
      localY + targetRect.height + SPOTLIGHT_PADDING
    );
    const w = Math.max(0, right - x);
    const h = Math.max(0, bottom - y);
    if (w > 0 && h > 0) {
      cutout = { x, y, width: w, height: h, right, bottom };
    }
  }

  // Place tooltip above cutout if target is in lower half, below if upper half.
  const tooltipPlacement = !cutout
    ? 'center'
    : cutout.y + cutout.height / 2 > fullH * 0.52
      ? 'above'
      : 'below';

  const tooltipPositionStyle = (() => {
    if (tooltipPlacement === 'center') {
      return {
        top: Math.max(insets.top + 48, fullH * 0.24),
      };
    }
    if (tooltipPlacement === 'above') {
      return {
        bottom: Math.max(insets.bottom + 16, fullH - cutout.y + 14),
      };
    }
    return {
      top: Math.min(fullH - insets.bottom - 260, cutout.bottom + 14),
    };
  })();

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={skipTour}
    >
      <View style={styles.root} pointerEvents="box-none">
        {/* 4-panel backdrop around cutout (or full backdrop when centered) */}
        {cutout ? (
          <>
            <View
              style={[
                styles.backdropPanel,
                { top: 0, left: 0, right: 0, height: cutout.y },
              ]}
            />
            <View
              style={[
                styles.backdropPanel,
                {
                  top: cutout.y,
                  left: 0,
                  width: cutout.x,
                  height: cutout.height,
                },
              ]}
            />
            <View
              style={[
                styles.backdropPanel,
                {
                  top: cutout.y,
                  left: cutout.right,
                  right: 0,
                  height: cutout.height,
                },
              ]}
            />
            <View
              style={[
                styles.backdropPanel,
                { top: cutout.bottom, left: 0, right: 0, bottom: 0 },
              ]}
            />

            {/* Glowing highlight frame around the real UI element */}
            <Pressable
              onPress={nextStep}
              accessibilityRole="button"
              accessibilityLabel={`Highlighted: ${currentStep.title}. Tap to continue.`}
              style={[
                styles.spotlightRing,
                {
                  top: cutout.y,
                  left: cutout.x,
                  width: cutout.width,
                  height: cutout.height,
                  borderRadius: radii.md + 2,
                  borderColor: brandColors.butter,
                },
              ]}
            />
          </>
        ) : (
          <View style={[styles.backdropPanel, StyleSheet.absoluteFill]} />
        )}

        {/* Floating Tooltip Card */}
        <View
          style={[
            styles.tooltipCard,
            tooltipPositionStyle,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.primary,
              borderRadius: radii.xl,
              padding: spacing.lg,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              {currentStep.useBrandMark ? (
                <BrandMark size={36} />
              ) : (
                <View
                  style={[
                    styles.stepIconWrap,
                    {
                      backgroundColor: colors.primaryContainer,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <AppIcon
                    name={currentStep.icon ?? 'info'}
                    size={20}
                    color={colors.onPrimaryContainer}
                  />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    typography.labelSm,
                    {
                      color: colors.primary,
                      textTransform: 'uppercase',
                      letterSpacing: 0.6,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {currentStep.eyebrow}
                </Text>
                <Text style={[typography.monoSm, { color: colors.onSurfaceVariant }]}>
                  Step {stepIndex + 1} of {totalSteps}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={skipTour}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Skip tour"
            >
              <Text style={[typography.labelMd, { color: colors.primary }]}>
                Skip
              </Text>
            </Pressable>
          </View>

          <Text style={[typography.headlineMd, { marginTop: spacing.sm }]}>
            {currentStep.title}
          </Text>
          <Text
            style={[
              typography.bodyMd,
              { color: colors.onSurfaceVariant, marginTop: 6 },
            ]}
          >
            {currentStep.body}
          </Text>

          {/* Compact progress bar */}
          <View
            style={[
              styles.progressTrack,
              {
                backgroundColor: colors.surfaceContainerHighest,
                borderRadius: radii.pill,
                marginTop: spacing.md,
              },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radii.pill,
                  width: `${((stepIndex + 1) / totalSteps) * 100}%`,
                },
              ]}
            />
          </View>

          <View style={[styles.footerRow, { marginTop: spacing.md }]}>
            {!atStart ? (
              <Button
                label="Back"
                variant="outlined"
                size="sm"
                onPress={prevStep}
                style={styles.backBtn}
              />
            ) : null}
            <Button
              label={
                atEnd
                  ? mode === 'replay'
                    ? 'Finish tour'
                    : 'Get started'
                  : 'Next'
              }
              variant="primary"
              size="sm"
              onPress={nextStep}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  backdropPanel: {
    position: 'absolute',
    backgroundColor: BACKDROP_COLOR,
  },
  spotlightRing: {
    position: 'absolute',
    borderWidth: 2.5,
    backgroundColor: 'transparent',
  },
  tooltipCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderWidth: 1.5,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  stepIconWrap: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    minWidth: 84,
  },
});
