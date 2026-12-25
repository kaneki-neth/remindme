import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  clampStepIndex,
  getNextStepIndex,
  getPrevStepIndex,
  isFirstStep,
  isLastStep,
  WALKTHROUGH_STEPS,
} from '../domain/onboarding/walkthroughSteps';
import { useTheme } from '../theme';
import { AppIcon, BrandMark, Button } from './ui';

export function WalkthroughModal({
  visible,
  mode = 'onboarding',
  onFinish,
  onSkip,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (visible) {
      setStepIndex(0);
    }
  }, [visible]);

  const totalSteps = WALKTHROUGH_STEPS.length;
  const safeIndex = clampStepIndex(stepIndex, totalSteps);
  const step = WALKTHROUGH_STEPS[safeIndex];
  const atStart = isFirstStep(safeIndex);
  const atEnd = isLastStep(safeIndex, totalSteps);

  const handleSkip = () => {
    if (onSkip) {
      onSkip();
    } else if (onFinish) {
      onFinish();
    }
  };

  const handleNext = () => {
    if (atEnd) {
      onFinish?.();
    } else {
      setStepIndex((prev) => getNextStepIndex(prev, totalSteps));
    }
  };

  const handleBack = () => {
    setStepIndex((prev) => getPrevStepIndex(prev, totalSteps));
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={handleSkip}
    >
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.safeWrap} edges={['top', 'bottom']}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
                padding: spacing.xl,
              },
            ]}
          >
            <View style={styles.topRow}>
              <Text
                style={[
                  typography.monoSm,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {safeIndex + 1} of {totalSteps}
              </Text>
              <Pressable
                onPress={handleSkip}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={mode === 'replay' ? 'Close walkthrough' : 'Skip walkthrough'}
              >
                <Text style={[typography.labelMd, { color: colors.primary }]}>
                  {mode === 'replay' ? 'Close' : 'Skip'}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.bodyContent}
            >
              <View style={styles.visualWrap}>
                {step.useBrandMark ? (
                  <BrandMark size={72} />
                ) : (
                  <View
                    style={[
                      styles.iconHero,
                      {
                        backgroundColor: colors.primaryContainer,
                        borderRadius: radii.xl,
                      },
                    ]}
                  >
                    <AppIcon
                      name={step.icon}
                      size={36}
                      color={colors.onPrimaryContainer}
                    />
                  </View>
                )}
              </View>

              <Text
                style={[
                  typography.labelMd,
                  styles.eyebrow,
                  { color: colors.primary },
                ]}
              >
                {step.eyebrow}
              </Text>
              <Text style={[typography.headlineLg, styles.title]}>
                {step.title}
              </Text>
              <Text style={[typography.bodyMd, styles.body]}>
                {step.body}
              </Text>

              {step.highlights?.length ? (
                <View style={styles.highlightList}>
                  {step.highlights.map((item) => (
                    <View
                      key={item.label}
                      style={[
                        styles.highlightRow,
                        {
                          backgroundColor: colors.surfaceContainer,
                          borderColor: colors.outlineVariant,
                          borderRadius: radii.md,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.highlightIcon,
                          {
                            backgroundColor: colors.secondaryContainer,
                            borderRadius: radii.pill,
                          },
                        ]}
                      >
                        <AppIcon
                          name={item.icon}
                          size={16}
                          color={colors.onSecondaryContainer}
                        />
                      </View>
                      <Text
                        style={[
                          typography.bodySm,
                          { color: colors.onSurface, flex: 1 },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.dotsRow}>
              {WALKTHROUGH_STEPS.map((s, idx) => {
                const active = idx === safeIndex;
                return (
                  <View
                    key={s.id}
                    style={[
                      styles.dot,
                      {
                        width: active ? 22 : 7,
                        backgroundColor: active
                          ? colors.primary
                          : colors.outlineVariant,
                      },
                    ]}
                  />
                );
              })}
            </View>

            <View style={styles.footerRow}>
              {!atStart ? (
                <Button
                  label="Back"
                  variant="outlined"
                  onPress={handleBack}
                  style={styles.backBtn}
                />
              ) : null}
              <Button
                label={
                  atEnd
                    ? mode === 'replay'
                      ? 'Done'
                      : 'Get started'
                    : 'Next'
                }
                variant="primary"
                onPress={handleNext}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 14, 8, 0.62)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  safeWrap: {
    width: '100%',
    maxHeight: '88%',
  },
  card: {
    borderWidth: 1,
    maxHeight: '100%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  bodyContent: {
    paddingBottom: 8,
  },
  visualWrap: {
    alignItems: 'center',
    marginBottom: 18,
  },
  iconHero: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  title: {
    textAlign: 'center',
    marginBottom: 10,
  },
  body: {
    textAlign: 'center',
    marginBottom: 18,
  },
  highlightList: {
    gap: 8,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  highlightIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    marginBottom: 18,
  },
  dot: {
    height: 7,
    borderRadius: 9999,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    minWidth: 92,
  },
});
