import { Image } from 'expo-image';
import { router } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { MascotLayerHost, MascotLayerProvider } from '@/components/brand/mascot-layer';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts, MaxContentWidth, NavBarHeight } from '@/constants/theme';
import { useNavBottomInset } from '@/hooks/use-nav-bottom-inset';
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
type TabName = keyof typeof ICONS;

const TABS: { name: TabName; href: '/' | '/vote' | '/donate' | '/profile'; label: string }[] = [
  { name: 'home', href: '/', label: 'Home' },
  { name: 'vote', href: '/vote', label: 'Vote' },
  { name: 'donate', href: '/donate', label: 'Donation' },
  { name: 'profile', href: '/profile', label: 'Profile' },
];

const DIP = require('@/assets/images/ui/nav-active-bg.svg'); // ui-fix-1208 nav-icon-bg.svg

const DIP_WIDTH = 100;
const DIP_HEIGHT = 39; // the SVG's viewBox
const ICON_SIZE = 24;

// Bottom nav from the UI overhaul (nav-bar.png): teal bar, cream icons; the active tab sits in a cream dip that hangs
// from the bar's top edge (ui-fix-1208 Voting (2).png; it no longer rises above the bar), with a navy icon 2px
// below the edge and a navy label under the dip. One bar for web and native. The focused screen's floating
// mascot is drawn after the bar (MascotLayerHost), so the basket and its bubble sit above it.
export default function AppTabs() {
  return (
    <MascotLayerProvider>
      <Tabs style={styles.tabs}>
        <TabSlot style={styles.slot} />
        <TabList asChild>
          <BottomNav>
            {TABS.map((tab) => (
              <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
                <NavButton icon={tab.name} label={tab.label} />
              </TabTrigger>
            ))}
          </BottomNav>
        </TabList>
        <MascotLayerHost />
      </Tabs>
    </MascotLayerProvider>
  );
}

// The same bar on full-screen forms outside the tabs (donation form, Request form). Fully interactive: any tab,
// the highlighted one included, leaves the form at once and opens that tab.
export function StaticNavBar({ active }: { active: TabName }) {
  return (
    <BottomNav>
      {TABS.map((tab) => (
        <NavButton
          key={tab.name}
          icon={tab.name}
          label={tab.label}
          isFocused={tab.name === active}
          onPress={() => router.navigate(tab.href)}
        />
      ))}
    </BottomNav>
  );
}

function BottomNav({ children, style, ...props }: TabListProps) {
  const theme = useTheme();
  const bottomInset = useNavBottomInset();

  return (
    <View
      {...props}
      // TabList passes { flexDirection: 'row', justifyContent: 'space-between' }; apply it first so our layout wins
      style={[style, styles.nav, { backgroundColor: theme.primary, paddingBottom: bottomInset }]}>
      <View style={styles.navInner}>{children}</View>
    </View>
  );
}

type NavButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: TabName; label: string };

function NavButton({ icon, label, isFocused, ...props }: NavButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}>
      {isFocused ? (
        <>
          <Image source={DIP} style={styles.dip} contentFit="fill" accessible={false} />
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
  // Cream dip cut into the bar from its top edge
  dip: {
    position: 'absolute',
    top: 0,
    width: DIP_WIDTH,
    height: DIP_HEIGHT,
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
    top: 2, // 2px below the bar's top border, inside the dip (designer)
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
    top: 46, // under the dip, a little lower than the idle labels (Voting (2).png)
    fontFamily: BrandFonts.medium,
  },
  pressed: {
    opacity: 0.7,
  },
});
