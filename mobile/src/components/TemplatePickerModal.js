import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { REMINDER_PRESETS } from '../domain/reminders/presets';
import {
  REMINDER_TYPE_OPTIONS,
  REMINDER_TYPES,
} from '../domain/reminders/types';
import { useTheme } from '../theme';
import { AppIcon } from './ui';

export function TemplatePickerModal({ visible, onSelectPreset, onClose }) {
  const { colors, typography, radii, spacing } = useTheme();
  const [query, setQuery] = useState('');

  const groupedPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? REMINDER_PRESETS.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q) ||
            (item.categoryName && item.categoryName.toLowerCase().includes(q))
        )
      : REMINDER_PRESETS;

    return REMINDER_TYPE_OPTIONS.filter(
      (typeOpt) => typeOpt.value !== REMINDER_TYPES.GENERAL
    )
      .map((typeOpt) => ({
        type: typeOpt,
        items: filtered.filter((item) => item.reminderType === typeOpt.value),
      }))
      .filter((group) => group.items.length > 0);
  }, [query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelect = (preset) => {
    setQuery('');
    onSelectPreset(preset);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
              borderTopLeftRadius: radii.xl,
              borderTopRightRadius: radii.xl,
              padding: spacing.lg,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.titleLg}>Quick templates</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                Start with a preset for bills, subscriptions, and more.
              </Text>
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close templates"
            >
              <AppIcon name="close" size={22} color={colors.onSurfaceVariant} />
            </Pressable>
          </View>

          <View
            style={[
              styles.searchWrap,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.outlineVariant,
                borderRadius: radii.md,
                marginTop: spacing.md,
              },
            ]}
          >
            <AppIcon name="search" size={18} color={colors.onSurfaceVariant} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search Netflix, rent, electricity…"
              placeholderTextColor={colors.onSurfaceVariant}
              style={[
                typography.bodyMd,
                styles.searchInput,
                { color: colors.onSurface },
              ]}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <AppIcon name="close" size={16} color={colors.onSurfaceVariant} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            style={{ maxHeight: 440, marginTop: spacing.md }}
            contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.lg }}
            keyboardShouldPersistTaps="handled"
          >
            {groupedPresets.length === 0 ? (
              <Text
                style={[
                  typography.bodyMd,
                  { color: colors.onSurfaceVariant, textAlign: 'center', paddingVertical: 24 },
                ]}
              >
                No templates match "{query}".
              </Text>
            ) : (
              groupedPresets.map((group) => (
                <View key={group.type.value} style={{ gap: spacing.xs }}>
                  <View style={styles.groupHeader}>
                    <AppIcon
                      name={group.type.icon}
                      size={16}
                      color={colors.primary}
                    />
                    <Text
                      style={[
                        typography.labelMd,
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      {group.type.label}
                    </Text>
                  </View>

                  <View style={{ gap: spacing.xs }}>
                    {group.items.map((preset) => (
                      <Pressable
                        key={preset.id}
                        onPress={() => handleSelect(preset)}
                        style={({ pressed }) => [
                          styles.presetRow,
                          {
                            backgroundColor: colors.surfaceContainerLow,
                            borderColor: colors.outlineVariant,
                            borderRadius: radii.md,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.presetIconWrap,
                            {
                              backgroundColor: colors.primaryContainer,
                              borderRadius: radii.pill,
                            },
                          ]}
                        >
                          <AppIcon
                            name={preset.icon}
                            size={18}
                            color={colors.onPrimaryContainer}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={typography.labelLg}>{preset.label}</Text>
                          <Text style={[typography.bodySm, { marginTop: 1 }]}>
                            {preset.subtitle}
                          </Text>
                        </View>
                        <AppIcon
                          name="chevron_right"
                          size={18}
                          color={colors.onSurfaceVariant}
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  presetIconWrap: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
