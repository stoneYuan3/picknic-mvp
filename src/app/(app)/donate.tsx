import { Feather } from "@react-native-vector-icons/feather";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import {
  FloatingMascot,
  MASCOT_CLEARANCE,
} from "@/components/brand/floating-mascot";
import { RequestBubble } from "@/components/brand/request-bubble";
import { CatalogState } from "@/components/food/catalog-state";
import { CategoryChips } from "@/components/food/category-chips";
import { FoodTypeGrid } from "@/components/food/food-type-grid";
import { TabScreen } from "@/components/tab-screen";
import { ThemedText } from "@/components/themed-text";
import { SearchField } from "@/components/ui/search-field";
import { BrandFonts, Spacing } from "@/constants/theme";
import {
  categoriesWithTypes,
  useFoodCatalog,
  type FoodType,
} from "@/hooks/use-food-catalog";
import { useTheme } from "@/hooks/use-theme";
import { useStudySession } from "@/hooks/use-study-session";
import { useVoteCounts } from "@/hooks/use-vote-counts";
import { beginAttempt, track } from "@/lib/study";
import { rankByVotes } from "@/lib/votes";

const PICKS = 6;
const ALSO_VOTED = 3;

// Donation tab (draft-2 Donation.png): what students are asking for. The header (title to chips) stays pinned and
// is kept compact, about a third of a phone screen (sized to fit, never clipped); only the lists scroll. "All" shows Student Picks (the top 6 by votes, then
// A–Z, 0 votes included, with vote pills) and Students Also Voted For (the next 3 that have votes, no pills;
// "View more" lists every type; hidden while no more than 6 types have votes). Empty slots show the mascot placeholder. A category chip or a search shows every
// matching type A–Z, so any sealed item can be donated. Tapping a type starts the donate flow with it filled in.
export default function DonateScreen() {
  const theme = useTheme();
  const { categories, foodTypes, loading, error, reload } = useFoodCatalog();
  const { counts: votes, loaded: votesLoaded } = useVoteCounts();
  const [categoryId, setCategoryId] = useState<string | null>(null); // null = All
  const [query, setQuery] = useState("");
  const study = useStudySession();

  const ranked = rankByVotes(foodTypes, votes);
  const picks = ranked.slice(0, PICKS);
  const alsoVoted = ranked
    .slice(PICKS)
    .filter((t) => (votes[t.id] ?? 0) > 0)
    .slice(0, ALSO_VOTED);

  const needle = query.trim().toLowerCase();
  const showSections = !categoryId && !needle;
  const matches = foodTypes.filter(
    (t) =>
      (!categoryId || t.category_id === categoryId) &&
      (!needle || t.name.toLowerCase().includes(needle)),
  );

  // source is for user-test tracking (src/lib/study.ts): which list the type was picked from
  const donate = (source: string) => (foodType: FoodType) => {
    beginAttempt();
    track("donate_start", { foodTypeId: foodType.id, source });
    router.push({
      pathname: "/donation/new",
      params: { foodTypeId: foodType.id },
    });
  };

  return (
    <TabScreen>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <ThemedText style={styles.title}>Donation</ThemedText>
          {/* Recording a user test: lets the facilitator see it at a glance */}
          {study.active ? (
            <ThemedText type="smallBold" themeColor="danger">
              ● {study.active.label}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText style={styles.question}>
          What should go in the fridge next?
        </ThemedText>
        <ThemedText style={styles.subtitle} numberOfLines={2}>
          See what students are requesting most, or share any sealed item you
          have.
        </ThemedText>
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} />
        </View>
        <CategoryChips
          categories={categoriesWithTypes(categories, foodTypes)}
          selectedId={categoryId}
          onSelect={setCategoryId}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {foodTypes.length === 0 || (showSections && !votesLoaded) ? (
          <CatalogState
            loading={loading || !votesLoaded}
            error={error}
            empty={!loading && !error}
            onRetry={reload}
          />
        ) : !showSections ? (
          matches.length > 0 ? (
            <FoodTypeGrid
              foodTypes={matches}
              votes={votes}
              onSelect={donate(needle ? "search" : "category")}
            />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              No food types match your search.
            </ThemedText>
          )
        ) : (
          <>
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle}>Student Picks</ThemedText>
              <FoodTypeGrid
                foodTypes={picks}
                votes={votes}
                onSelect={donate("picks")}
                slots={PICKS}
              />
            </View>
            {alsoVoted.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <ThemedText style={styles.sectionTitle}>
                    Students Also Voted For
                  </ThemedText>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="View more food types"
                    onPress={() => router.push("/donate/voted")}
                    hitSlop={8}
                    style={styles.viewMore}
                  >
                    <ThemedText
                      themeColor="primaryText"
                      style={styles.viewMoreText}
                    >
                      View more
                    </ThemedText>
                    <Feather
                      name="arrow-right"
                      size={18}
                      color={theme.primaryText}
                    />
                  </Pressable>
                </View>
                <FoodTypeGrid
                  foodTypes={alsoVoted}
                  onSelect={donate("also")}
                  slots={ALSO_VOTED}
                />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <FloatingMascot bubble={<RequestBubble />} bubbleVariant="outline" />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.one,
    paddingTop: Spacing.three, // every screen starts Spacing.three below the top safe area
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  // Figma (ui-fix-1206): title 22px semibold, question 18px medium
  title: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 22,
    lineHeight: 30,
  },
  question: {
    fontFamily: BrandFonts.medium,
    fontSize: 18,
    lineHeight: 24,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  search: {
    paddingTop: Spacing.one,
  },
  content: {
    gap: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: MASCOT_CLEARANCE,
  },
  section: {
    gap: Spacing.two + Spacing.one,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  sectionTitle: {
    flexShrink: 1,
    fontFamily: BrandFonts.semiBold,
    fontSize: 20,
    lineHeight: 28,
  },
  viewMore: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
  viewMoreText: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  center: {
    textAlign: "center",
    paddingVertical: Spacing.four,
  },
});
