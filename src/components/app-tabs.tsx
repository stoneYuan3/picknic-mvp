import { Image } from 'expo-image';
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, MaxContentWidth, NavBarHeight, NavBumpOverhang } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ICONS = {
  home: { idle: require('@/assets/images/ui/icon-home.svg'), active: require('@/assets/images/ui/icon-home-active.svg') },
  vote: { idle: require('@/assets/images/ui/icon-vote.svg'), active: require('@/assets/images/ui/icon-vote-active.svg') },
  donate: {
    idle: require('@/assets/images/ui/icon-donate.svg'),
    active: require('@/assets/images/ui/icon-donate-active.svg'),
  },
  profile: {
    idle: require('@/assets/images/ui/icon-profile.svg'),
    active: require('@/assets/images/ui/icon-profile-active.svg'),
  },
};
const BUMP = require('@/assets/images/ui/nav-active-bg.png');

const BUMP_WIDTH = 100;
const BUMP_HEIGHT = 82;
const ICON_SIZE = 24;
const ACTIVE_ICON_LIFT = 6; // the active icon's bottom sits this far above the teal bar, inside the bump

// Bottom nav from the UI overhaul (nav-bar.png): teal bar, cream icons; the active tab sits in a cream bump that
// rises above the bar, with a navy icon and label. One bar for web and native.
export default function AppTabs() {
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <BottomNav>
          <TabTrigger name="home" href="/" asChild>
            <NavButton icon="home" label="Home" />
          </TabTrigger>
          <TabTrigger name="vote" href="/vote" asChild>
            <NavButton icon="vote" label="Vote" />
          </TabTrigger>
          <TabTrigger name="donate" href="/donate" asChild>
            <NavButton icon="donate" label="Donation" />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <NavButton icon="profile" label="Profile" />
          </TabTrigger>
        </BottomNav>
      </TabList>
    </Tabs>
  );
}

function BottomNav({ children, style, ...props }: TabListProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      {...props}
      // TabList passes { flexDirection: 'row', justifyContent: 'space-between' }; apply it first so our layout wins
      style={[style, styles.nav, { backgroundColor: theme.primary, paddingBottom: insets.bottom }]}>
      <View style={styles.navInner}>{children}</View>
    </View>
  );
}

type NavButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: keyof typeof ICONS; label: string };

function NavButton({ icon, label, isFocused, ...props }: NavButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.navButton, pressed && !isFocused && styles.pressed]}>
      {isFocused ? (
        <>
          <Image source={BUMP} style={styles.bump} contentFit="fill" accessible={false} />
          <Image source={ICONS[icon].active} style={[styles.icon, styles.iconActive]} contentFit="contain" />
          <ThemedText style={[styles.label, styles.labelActive, { color: theme.navActive }]}>{label}</ThemedText>
        </>
      ) : (
        <>
          <Image source={ICONS[icon].idle} style={[styles.icon, styles.iconIdle]} contentFit="contain" />
          <ThemedText style={[styles.label, styles.labelIdle, { color: theme.background }]}>{label}</ThemedText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
  slot: {
    flex: 1,
  },
  nav: {
    flexDirection: 'row',
    justifyContent: 'center',
    overflow: 'visible',
  },
  navInner: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MaxContentWidth,
    overflow: 'visible',
  },
  navButton: {
    flex: 1,
    height: NavBarHeight,
    alignItems: 'center',
    overflow: 'visible',
  },
  // The bump's round top rises NavBumpOverhang above the bar; its tail dips into the bar
  bump: {
    position: 'absolute',
    top: -NavBumpOverhang,
    width: BUMP_WIDTH,
    height: BUMP_HEIGHT,
  },
  icon: {
    position: 'absolute',
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  iconIdle: {
    top: 10,
  },
  iconActive: {
    top: -(ICON_SIZE + ACTIVE_ICON_LIFT),
  },
  label: {
    position: 'absolute',
    fontSize: 15,
    lineHeight: 20,
  },
  labelIdle: {
    top: 38,
    fontFamily: BrandFonts.regular,
  },
  labelActive: {
    top: 42,
    fontFamily: BrandFonts.medium,
  },
  pressed: {
    opacity: 0.7,
  },
});
