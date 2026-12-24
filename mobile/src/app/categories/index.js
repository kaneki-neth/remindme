import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppIcon,
  Button,
  Card,
  IconButton,
  ScreenHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  createCategory,
  deleteCategory,
  listCategoriesWithCounts,
  updateCategory,
} from '../../repositories/categoryRepository';
import { useTheme } from '../../theme';

const ICON_CHOICES = [
  'person',
  'work',
  'favorite',
  'account_balance_wallet',
  'groups',
  'shopping_bag',
  'label',
  'folder',
];

function iconForCategory(category) {
  if (category.icon && ICON_CHOICES.includes(category.icon)) {
    return category.icon;
  }
  const lower = (category.name ?? '').toLowerCase();
  if (lower.includes('personal')) return 'person';
  if (lower.includes('work')) return 'work';
  if (lower.includes('health')) return 'favorite';
  if (lower.includes('finance') || lower.includes('bill')) {
    return 'account_balance_wallet';
  }
  if (lower.includes('family')) return 'groups';
  if (lower.includes('shop')) return 'shopping_bag';
  return 'label';
}

export default function CategoriesScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [nameInput, setNameInput] = useState('');
  const [iconInput, setIconInput] = useState('label');
  const [modalError, setModalError] = useState(null);

  const loadCategories = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const rows = await listCategoriesWithCounts(getDatabase());
      setCategories(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
    }, [loadCategories])
  );

  const openAddModal = () => {
    setEditingCategory(null);
    setNameInput('');
    setIconInput('label');
    setModalError(null);
    setModalVisible(true);
  };

  const openEditModal = (cat) => {
    setEditingCategory(cat);
    setNameInput(cat.name);
    setIconInput(iconForCategory(cat));
    setModalError(null);
    setModalVisible(true);
  };

  const handleSave = async () => {
    setModalError(null);
    try {
      const db = getDatabase();
      if (editingCategory) {
        await updateCategory(db, editingCategory.id, {
          name: nameInput,
          icon: iconInput,
        });
      } else {
        await createCategory(db, { name: nameInput, icon: iconInput });
      }
      setModalVisible(false);
      await loadCategories();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Unable to save category.'
      );
    }
  };

  const handleDelete = (cat) => {
    if (cat.isDefault) {
      Alert.alert(
        'Default category',
        'Built-in default categories cannot be deleted, but you can rename them.'
      );
      return;
    }

    Alert.alert(
      `Delete "${cat.name}"?`,
      'Reminders and tasks in this category will remain intact and become uncategorized.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory(getDatabase(), cat.id);
              await loadCategories();
            } catch (err) {
              setError(
                err instanceof Error ? err.message : 'Unable to delete category.'
              );
            }
          },
        },
      ]
    );
  };

  const badgeTones = [
    { bg: colors.primaryContainer, fg: colors.onPrimaryContainer },
    { bg: colors.secondaryContainer, fg: colors.onSecondaryContainer },
    { bg: colors.tertiaryContainer, fg: colors.onTertiaryContainer },
    { bg: colors.warningContainer, fg: colors.onWarningContainer },
    { bg: colors.successContainer, fg: colors.onSuccessContainer },
    { bg: colors.surfaceContainerHigh, fg: colors.onSurfaceVariant },
  ];

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Categories"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
        rightElement={
          <Button
            label="Add category"
            icon="add"
            variant="primary"
            size="sm"
            onPress={openAddModal}
          />
        }
      />

      {error ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
          <Text style={[typography.bodySm, { color: colors.error }]}>
            {error}
          </Text>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.md,
            paddingBottom: spacing.section,
          }}
          renderItem={({ item, index }) => {
            const palette = badgeTones[index % badgeTones.length];
            const count = item.reminderCount ?? 0;
            return (
              <Card tone="low" style={styles.catCard}>
                <View
                  style={[
                    styles.catIcon,
                    { backgroundColor: palette.bg, borderRadius: radii.pill },
                  ]}
                >
                  <AppIcon
                    name={iconForCategory(item)}
                    size={20}
                    color={palette.fg}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={typography.titleMd}>{item.name}</Text>
                  <Text style={[typography.bodySm, { marginTop: 2 }]}>
                    {count} {count === 1 ? 'reminder' : 'reminders'}
                  </Text>
                </View>

                <View style={styles.actionIcons}>
                  <Pressable
                    onPress={() => openEditModal(item)}
                    hitSlop={8}
                    accessibilityLabel={`Edit ${item.name}`}
                    style={styles.iconAction}
                  >
                    <AppIcon
                      name="edit"
                      size={20}
                      color={colors.onSurfaceVariant}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDelete(item)}
                    hitSlop={8}
                    accessibilityLabel={`Delete ${item.name}`}
                    style={[
                      styles.iconAction,
                      item.isDefault && { opacity: 0.35 },
                    ]}
                  >
                    <AppIcon name="delete" size={20} color={colors.error} />
                  </Pressable>
                </View>
              </Card>
            );
          }}
        />
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card
            tone="low"
            style={{ width: '90%', maxWidth: 400, gap: spacing.md }}
          >
            <View style={styles.modalHeader}>
              <Text style={typography.headlineMd}>
                {editingCategory ? 'Edit category' : 'New category'}
              </Text>
              <IconButton
                icon="close"
                size={34}
                accessibilityLabel="Close"
                onPress={() => setModalVisible(false)}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={typography.labelMd}>Name</Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="e.g. Errands, Bills, Fitness"
                placeholderTextColor={colors.onSurfaceVariant}
                maxLength={50}
                autoFocus
                style={[
                  typography.bodyLg,
                  styles.input,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    color: colors.onSurface,
                    borderRadius: radii.md,
                  },
                ]}
              />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={typography.labelMd}>Icon</Text>
              <View style={styles.iconPickerRow}>
                {ICON_CHOICES.map((icon) => {
                  const selected = iconInput === icon;
                  return (
                    <Pressable
                      key={icon}
                      onPress={() => setIconInput(icon)}
                      style={[
                        styles.iconChoice,
                        {
                          backgroundColor: selected
                            ? colors.primaryContainer
                            : colors.surfaceContainer,
                          borderColor: selected
                            ? colors.primary
                            : colors.outlineVariant,
                          borderRadius: radii.pill,
                        },
                      ]}
                    >
                      <AppIcon
                        name={icon}
                        size={20}
                        color={
                          selected
                            ? colors.onPrimaryContainer
                            : colors.onSurfaceVariant
                        }
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {modalError ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {modalError}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Button
                label="Cancel"
                variant="outlined"
                onPress={() => setModalVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                label="Save"
                variant="primary"
                onPress={handleSave}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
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
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconAction: {
    padding: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 14, 8, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  iconChoice: {
    width: 40,
    height: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
