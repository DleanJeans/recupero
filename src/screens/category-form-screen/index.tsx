import { Ionicons } from '@expo/vector-icons';
import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { BackButton } from '../../components/back-button';
import { Button } from '../../components/button';
import { CategoryCookBatchField } from '../../components/category-picker/category-cook-batch-field';
import { CategoryForm } from '../../components/category-picker/category-form';
import { CategoryMusclesField } from '../../components/category-picker/category-muscles-field';
import { CategoryRestTimerField } from '../../components/category-picker/category-rest-timer-field';
import { CategoryTwoMinuteField } from '../../components/category-picker/category-two-minute-field';
import { ColumnFlow } from '../../components/column-flow';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenTitle } from '../../components/screen-title';
import { Text } from '../../components/text';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useBehaviorStore } from '../../store/behavior-store';
import { useSettingsStore } from '../../store/settings-store';
import type { CategoryRestTimer, CategoryTwoMinute, MetadataField, Muscle } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getCookBatchCategoryIds, toggleCookBatchCategory } from '../../utils/cook-batch-utils';
import type { SharedFieldTargets } from '../../utils/metadata-share-utils';
import { getSharedFieldTargets } from '../../utils/metadata-share-utils';
import { FabButtonRow } from '../components/fab-button-row';

/** Categories that show the Cook a meal button now. */
function readCookCategoryIds(): string[] {
  return getCookBatchCategoryIds(
    useBehaviorStore.getState().categories,
    useSettingsStore.getState().cookBatchCategoryIds,
  );
}

function saveCookButton(categoryId: string, shown: boolean) {
  const ids = readCookCategoryIds();
  if (ids.includes(categoryId) === shown) return;
  useSettingsStore.getState().setCookBatchCategoryIds(toggleCookBatchCategory(ids, categoryId));
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function CategoryFormScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'CategoryForm'>>();
  const navigation = useNavigation<NavigationProp>();
  const { categoryId, selectOnSave } = route.params ?? {};
  const category = useBehaviorStore(state => state.categories.find(c => c.id === categoryId));
  const isEditing = categoryId != null;

  const [emoji, setEmoji] = useState(() => category?.emoji ?? '');
  const [name, setName] = useState(() => category?.name ?? '');
  const [metadataFields, setMetadataFields] = useState<MetadataField[]>(() => category?.metadataFields ?? []);
  const [initialTargets] = useState<SharedFieldTargets>(() =>
    getSharedFieldTargets(useBehaviorStore.getState().categories, categoryId, category?.metadataFields ?? []),
  );
  const [sharedTargets, setSharedTargets] = useState<SharedFieldTargets>(initialTargets);
  const [metadataResetNonce, setMetadataResetNonce] = useState(0);
  const [restTimer, setRestTimer] = useState<CategoryRestTimer | undefined>(() => category?.restTimer);
  const restTimerChanged = JSON.stringify(restTimer) !== JSON.stringify(category?.restTimer);
  const [twoMinute, setTwoMinute] = useState<CategoryTwoMinute | false | undefined>(() => category?.twoMinute);
  const twoMinuteChanged = JSON.stringify(twoMinute) !== JSON.stringify(category?.twoMinute);
  const [muscles, setMuscles] = useState<Muscle[] | undefined>(() => category?.muscles);
  const musclesChanged = JSON.stringify(muscles) !== JSON.stringify(category?.muscles);
  const [initialCookButton] = useState(() => categoryId != null && readCookCategoryIds().includes(categoryId));
  const [cookButton, setCookButton] = useState(initialCookButton);
  const cookButtonChanged = cookButton !== initialCookButton;
  const trimmedEmoji = emoji.trim();
  const trimmedName = name.trim();
  const metadataFieldsValid = metadataFields.every(field => field.label.trim().length > 0);
  const metadataFieldsChanged = JSON.stringify(metadataFields) !== JSON.stringify(category?.metadataFields ?? []);
  const sharedChanged = JSON.stringify(sharedTargets) !== JSON.stringify(initialTargets);
  const hasChanges =
    !isEditing ||
    (category != null &&
      (trimmedEmoji !== category.emoji ||
        trimmedName !== category.name ||
        metadataFieldsChanged ||
        sharedChanged ||
        restTimerChanged ||
        twoMinuteChanged ||
        musclesChanged ||
        cookButtonChanged));
  const changedSinceOpen = useFormChanged([
    trimmedEmoji,
    trimmedName,
    metadataFields,
    sharedTargets,
    restTimer,
    twoMinute,
    muscles,
    cookButton,
  ]);
  const leave = useDiscardGuard(isEditing ? hasChanges : changedSinceOpen);
  const canSave = trimmedEmoji.length > 0 && trimmedName.length > 0 && metadataFieldsValid && hasChanges;

  const handleSave = () => {
    if (!trimmedEmoji || !trimmedName || !metadataFieldsValid) return;

    const metadata = metadataFields.length > 0 ? metadataFields : undefined;
    const { addCategory, updateCategory } = useBehaviorStore.getState();

    if (categoryId) {
      if (cookButtonChanged) saveCookButton(categoryId, cookButton);
      updateCategory(categoryId, {
        name: trimmedName,
        emoji: trimmedEmoji,
        metadataFields: metadata,
        restTimer,
        twoMinute,
        muscles,
      });
      useBehaviorStore.getState().syncSharedMetadataFields(categoryId, metadataFields, sharedTargets, initialTargets);
      leave();
      navigation.goBack();
      return;
    }

    const beforeCount = useBehaviorStore.getState().categories.length;
    addCategory(trimmedName, trimmedEmoji, metadata);
    const newCategory = useBehaviorStore.getState().categories[beforeCount];
    if (newCategory && (restTimer || twoMinute !== undefined || muscles)) {
      updateCategory(newCategory.id, { restTimer, twoMinute, muscles });
    }
    if (newCategory) {
      if (cookButtonChanged) saveCookButton(newCategory.id, cookButton);
      useBehaviorStore.getState().syncSharedMetadataFields(newCategory.id, metadataFields, sharedTargets, {});
    }

    leave();
    if (selectOnSave && newCategory) {
      // Back to the behavior form that's open, with what was typed: `navigate` would open an empty one on top.
      navigation.popTo('BehaviorForm', { selectedCategoryId: newCategory.id }, { merge: true });
      return;
    }

    navigation.goBack();
  };

  const handleDelete = () => {
    if (!categoryId || !category) return;
    Alert.alert(`Delete "${category.name}"?`, 'Behaviors in this category will lose their category assignment.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          useBehaviorStore.getState().removeCategory(categoryId);
          leave();
          navigation.goBack();
        },
      },
    ]);
  };

  const handleUndo = () => {
    if (!category) return;
    setEmoji(category.emoji);
    setName(category.name);
    setMetadataFields(category.metadataFields ?? []);
    setRestTimer(category.restTimer);
    setTwoMinute(category.twoMinute);
    setMuscles(category.muscles);
    setCookButton(initialCookButton);
    setSharedTargets(initialTargets);
    setMetadataResetNonce(nonce => nonce + 1);
  };

  if (isEditing && !category) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <BackButton />
          <ScreenTitle>Category Not Found</ScreenTitle>
        </View>
        <Text style={styles.emptyText}>This category no longer exists.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <ScreenTitle>{isEditing ? 'Edit Category' : 'New Category'}</ScreenTitle>
      </View>
      {/* Inner body ends at the safe-area padding, so the absolute FAB sits above the system nav bar. */}
      <View style={styles.flex}>
        <KeyboardAvoidingView
          behavior="height"
          style={styles.flex}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <ColumnFlow gap={16}>
              <CategoryForm
                categoryId={categoryId}
                emoji={emoji}
                name={name}
                isEditing={isEditing}
                onEmojiChange={setEmoji}
                onNameChange={setName}
                metadataFields={metadataFields}
                metadataResetNonce={metadataResetNonce}
                onMetadataFieldsChange={setMetadataFields}
                sharedTargets={sharedTargets}
                onSharedTargetsChange={setSharedTargets}
                onSave={handleSave}
              />
              <CategoryRestTimerField
                categoryId={categoryId}
                value={restTimer}
                onChange={setRestTimer}
              />
              <CategoryTwoMinuteField
                value={twoMinute}
                fields={metadataFields}
                onChange={setTwoMinute}
              />
              <CategoryCookBatchField
                value={cookButton}
                onChange={setCookButton}
              />
              <CategoryMusclesField
                categoryId={categoryId}
                value={muscles}
                onChange={setMuscles}
              />
            </ColumnFlow>
          </ScrollView>
        </KeyboardAvoidingView>

        <FabButtonRow>
          {isEditing && (
            <Button
              variant="icon"
              onPress={handleDelete}
              style={styles.deleteButton}
              accessibilityLabel="Delete category"
            >
              <Ionicons
                name="trash-outline"
                size={20}
                color={Colors.type.undesirable}
              />
            </Button>
          )}
          {isEditing && (
            <Button
              variant="icon"
              onPress={handleUndo}
              disabled={!hasChanges}
              style={styles.undoButton}
              accessibilityLabel="Undo category changes"
            >
              <Ionicons
                name="arrow-undo"
                size={20}
                color={Colors.text.muted}
              />
            </Button>
          )}
          <Button
            variant="primary"
            onPress={handleSave}
            disabled={!canSave}
            style={styles.saveButton}
          >
            {isEditing ? 'Save' : 'Add'}
          </Button>
        </FabButtonRow>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  content: {
    gap: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 112,
  },
  deleteButton: {
    width: 60,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: '#3a1518',
  },
  undoButton: {
    width: 60,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: Colors.bg.input,
  },
  saveButton: {
    flex: 1,
    minHeight: 54,
    justifyContent: 'center',
    paddingVertical: 0,
    borderRadius: 14,
  },
  emptyText: {
    color: Colors.text.faint,
    fontSize: 15,
    padding: 16,
  },
});
