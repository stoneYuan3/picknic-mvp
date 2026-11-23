import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import type { FoodCategory, FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

type FoodTypeSelectProps = {
  categories: FoodCategory[];
  foodTypes: FoodType[];
  selectedId: string | null;
  onSelect: (foodTypeId: string) => void;
  invalid?: boolean;
};

// Searchable select grouped by category (spec §5.2). Donors can't create food types here.
export function FoodTypeSelect({ categories, foodTypes, selectedId, onSelect, invalid }: FoodTypeSelectProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = foodTypes.find((t) => t.id === selectedId) ?? null;
  const selectedUri = foodPhotoUrl(selected?.photo_path ?? null);

  const needle = query.trim().toLowerCase();
  const sections = categories
    .map((category) => ({
      title: category.name,
      data: foodTypes.filter(
        (t) => t.category_id === category.id && (!needle || t.name.toLowerCase().includes(needle)),
      ),
    }))
    .filter((section) => section.data.length > 0);

  function choose(id: string) {
    onSelect(id);
    setOpen(false);
    setQuery('');
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={selected ? `Food type: ${selected.name}. Change` : 'Choose a food type'}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: theme.surface, borderColor: invalid ? theme.danger : theme.line },
          pressed && styles.pressed,
        ]}>
        {selected ? (
          <>
            <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
              {selectedUri ? <Image source={{ uri: selectedUri }} style={StyleSheet.absoluteFill} /> : null}
            </View>
            <ThemedText style={styles.triggerText}>{selected.name}</ThemedText>
          </>
        ) : (
          <ThemedText themeColor="textSecondary" style={styles.triggerText}>
            Choose a food type
          </ThemedText>
        )}
        <Feather name="chevron-down" size={20} color={theme.textSecondary} />
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <ThemedView style={styles.fill}>
          <SafeAreaView style={styles.fill}>
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <ThemedText type="subtitle">Food type</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setOpen(false)} style={styles.close}>
                  <Feather name="x" size={24} color={theme.text} />
                </Pressable>
              </View>
              <View style={[styles.search, { backgroundColor: theme.backgroundElement }]}>
                <Feather name="search" size={18} color={theme.textSecondary} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search food types"
                  placeholderTextColor={theme.textSecondary}
                  autoFocus
                  autoCorrect={false}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>
              <SectionList
                sections={sections}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                stickySectionHeadersEnabled={false}
                renderSectionHeader={({ section }) => (
                  <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
                    {section.title}
                  </ThemedText>
                )}
                renderItem={({ item }) => {
                  const uri = foodPhotoUrl(item.photo_path);
                  const isSelected = item.id === selectedId;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => choose(item.id)}
                      style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                      <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
                        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} /> : null}
                      </View>
                      <ThemedText style={styles.optionText}>{item.name}</ThemedText>
                      {isSelected ? <Feather name="check" size={20} color={theme.primary} /> : null}
                    </Pressable>
                  );
                }}
                ListEmptyComponent={
                  <ThemedText themeColor="textSecondary" style={styles.empty}>
                    Can’t find it? Add a custom food type from the voting board.
                  </ThemedText>
                }
              />
            </View>
          </SafeAreaView>
        </ThemedView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderWidth: 1.5,
    borderRadius: 10,
  },
  triggerText: {
    flex: 1,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
  sheet: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.three,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.two,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
  },
  sectionTitle: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 52,
    paddingVertical: Spacing.one,
  },
  optionText: {
    flex: 1,
  },
  empty: {
    paddingVertical: Spacing.five,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
