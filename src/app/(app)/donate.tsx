import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { FoodTypePicker } from '@/components/donate/food-type-picker';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { NavBumpOverhang, Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';

// Donate: step 1 of the donate flow (search + grid). Choosing a type opens the flow at step 2 with it set.
export default function DonateScreen() {
  const { foodTypes, loading, error, reload } = useFoodCatalog();

  return (
    <TabScreen>
      <ScreenHeader title="What type of food are you donating?" subtitle="Search or tap a food type to start." />
      <View style={styles.picker}>
        <FoodTypePicker
          foodTypes={foodTypes}
          loading={loading}
          error={error}
          onRetry={reload}
          contentStyle={styles.pickerContent}
          onSelect={(foodType) => router.push({ pathname: '/donation/new', params: { foodTypeId: foodType.id } })}
        />
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  picker: {
    flex: 1,
    paddingTop: Spacing.one,
  },
  pickerContent: {
    paddingBottom: Spacing.four + NavBumpOverhang,
  },
});
