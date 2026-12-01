import { Feather } from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FloatingMascot, MASCOT_CLEARANCE } from '@/components/brand/floating-mascot';
import { RequestBubble } from '@/components/brand/request-bubble';
import { CatalogState } from '@/components/food/catalog-state';
import { CategoryChips } from '@/components/food/category-chips';
import { FoodTypeGrid } from '@/components/food/food-type-grid';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { SearchField } from '@/components/ui/search-field';
import { BrandFonts, Spacing } from '@/constants/theme';
import { categoriesWithTypes, useFoodCatalog, type FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { useVoteCounts } from '@/hooks/use-vote-counts';
import { byVotes } from '@/lib/votes';

const PICKS = 6;
const ALSO_VOTED = 3;
const STUDENT_CHOICE = 'student-choice'; // chip id; "All" is null and categories use their ids

// Donation tab (donation-page.png, donation notes): what students are asking for. Chips: Student Choice (Student
// Picks = top 6 by votes, Students Also Voted For = next 3, "View more" lists every voted type), All (every type
// A–Z) and one per category. Student Choice is the default, or All when nobody has voted. Search shows every
// matching type A–Z, so any sealed item can be donated. Every tile shows its votes ("No votes" in grey). Tapping
// a type starts the donate flow with it filled in.
export default function DonateScreen() {
  const theme = useTheme();
  const { categories, foodTypes, loading, error, reload } = useFoodCatalog();
  const { counts: votes, loaded: votesLoaded } = useVoteCounts();
  const [chosen, setChosen] = useState<string | null | undefined>(undefined); // undefined: not picked yet
  const [query, setQuery] = useState('');

  const voted = byVotes(foodTypes, votes);
  const picks = voted.slice(0, PICKS);
  const alsoVoted = voted.slice(PICKS, PICKS + ALSO_VOTED);

  // Until the donor picks a chip: Student Choice if anyone has voted, else All (decided once the counts are known)
  const filter = chosen !== undefined ? chosen : voted.length > 0 ? STUDENT_CHOICE : null;
  const waitingForVotes = chosen === undefined && !votesLoaded;

  const needle = query.trim().toLowerCase();
  const categoryId = filter && filter !== STUDENT_CHOICE ? filter : null;
  const showStudentChoice = filter === STUDENT_CHOICE && !needle;
  const matches = foodTypes.filter(
    (t) => (!categoryId || t.category_id === categoryId) && (!needle || t.name.toLowerCase().includes(needle)),
  );

  const donate = (foodType: FoodType) => router.push({ pathname: '/donation/new', params: { foodTypeId: foodType.id } });

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ThemedText type="title">Donation</ThemedText>
          <ThemedText style={styles.question}>What should go in the fridge next?</ThemedText>
          <ThemedText style={styles.subtitle}>
            See what students are requesting most, or share any sealed item you have.
          </ThemedText>
        </View>

        <SearchField value={query} onChangeText={setQuery} />
        <CategoryChips
          categories={categoriesWithTypes(categories, foodTypes)}
          leading={[{ id: STUDENT_CHOICE, name: 'Student Choice' }]}
          selectedId={waitingForVotes ? STUDENT_CHOICE : filter}
          onSelect={setChosen}
        />

        {foodTypes.length === 0 || waitingForVotes ? (
          <CatalogState loading={loading || waitingForVotes} error={error} empty={!loading && !error} onRetry={reload} />
        ) : !showStudentChoice ? (
          matches.length > 0 ? (
            <FoodTypeGrid foodTypes={matches} votes={votes} onSelect={donate} />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              No food types match your search.
            </ThemedText>
          )
        ) : picks.length === 0 ? (
          <ThemedText themeColor="textSecondary" style={[styles.center, styles.noVotes]}>
            Nobody has voted yet, check back later.
          </ThemedText>
        ) : (
          <>
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle}>Student Picks</ThemedText>
              <FoodTypeGrid foodTypes={picks} votes={votes} onSelect={donate} />
            </View>
            {alsoVoted.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <ThemedText style={styles.sectionTitle}>Students Also Voted For</ThemedText>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="View more voted food types"
                    onPress={() => router.push('/donate/voted')}
                    hitSlop={8}
                    style={styles.viewMore}>
                    <ThemedText themeColor="primaryText" style={styles.viewMoreText}>
                      View more
                    </ThemedText>
                    <Feather name="arrow-right" size={18} color={theme.primaryText} />
                  </Pressable>
                </View>
                <FoodTypeGrid foodTypes={alsoVoted} votes={votes} onSelect={donate} />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <FloatingMascot bubble={<RequestBubble />} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: MASCOT_CLEARANCE,
  },
  header: {
    gap: Spacing.two,
  },
  question: {
    fontFamily: BrandFonts.medium,
    fontSize: 22,
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
  },
  section: {
    gap: Spacing.three,
    paddingTop: Spacing.two,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  sectionTitle: {
    flexShrink: 1,
    fontFamily: BrandFonts.semiBold,
    fontSize: 22,
    lineHeight: 30,
  },
  viewMore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  viewMoreText: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  center: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
  // Centred in the space the vote sections would fill
  noVotes: {
    paddingVertical: Spacing.six * 2,
  },
});
