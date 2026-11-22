import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';
import { supabase } from '@/lib/supabase';

type SelectedType = { id: string; name: string; photo_path: string | null };

// Placeholder for the donate form (next phase); loads the chosen food type so the form starts from a real row
export default function DonateFormScreen() {
  const { foodTypeId } = useLocalSearchParams<{ foodTypeId: string }>();
  const theme = useTheme();
  const [foodType, setFoodType] = useState<SelectedType | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('food_type')
      .select('id, name, photo_path')
      .eq('id', foodTypeId)
      .single()
      .then(({ data, error: loadError }) => {
        if (loadError) setError("Couldn't load this food type.");
        else setFoodType(data);
      });
  }, [foodTypeId]);

  const uri = foodPhotoUrl(foodType?.photo_path ?? null);

  return (
    <TabScreen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/donate'))}
        style={styles.back}>
        <Feather name="arrow-left" size={24} color={theme.text} />
      </Pressable>

      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      {!foodType && !error ? <ActivityIndicator color={theme.primary} /> : null}
      {foodType ? (
        <View style={styles.content}>
          <View style={[styles.photo, { backgroundColor: theme.backgroundElement }]}>
            {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          </View>
          <ThemedText type="title">Donate {foodType.name}</ThemedText>
          <ThemedText themeColor="textSecondary">The donate form is coming in the next phase.</ThemedText>
        </View>
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  back: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    marginTop: Spacing.two,
    marginBottom: Spacing.three,
  },
  content: {
    gap: Spacing.three,
  },
  photo: {
    width: 120,
    height: 120,
    borderRadius: 18,
    overflow: 'hidden',
  },
});
