import { Feather } from '@react-native-vector-icons/feather';
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FeatherName = ComponentProps<typeof Feather>['name'];

// One tab bar for web and native, styled after the prototype's bottom nav
export default function AppTabs() {
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <BottomNav>
          <TabTrigger name="vote" href="/" asChild>
            <NavButton icon="check-circle" label="Vote" />
          </TabTrigger>
          <TabTrigger name="donate" href="/donate" asChild>
            <NavButton icon="gift" label="Donate" />
          </TabTrigger>
          <TabTrigger name="feed" href="/feed" asChild>
            <NavButton icon="list" label="Fridge feed" />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <NavButton icon="user" label="Profile" />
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
      style={[
        style,
        styles.nav,
        { backgroundColor: theme.surface, borderTopColor: theme.line, paddingBottom: insets.bottom },
      ]}>
      <View style={styles.navInner}>{children}</View>
    </View>
  );
}

type NavButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: FeatherName; label: string };

function NavButton({ icon, label, isFocused, ...props }: NavButtonProps) {
  const theme = useTheme();
  const color = isFocused ? theme.primary : theme.textSecondary;

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [
        styles.navButton,
        { borderTopColor: isFocused ? theme.primary : 'transparent' },
        pressed && styles.pressed,
      ]}>
      <Feather name={icon} size={24} color={color} />
      <ThemedText type="smallBold" style={[styles.navLabel, { color }]}>
        {label}
      </ThemedText>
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
    borderTopWidth: 1,
  },
  navInner: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  navButton: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingTop: 6,
    paddingBottom: 8,
    borderTopWidth: 3,
  },
  navLabel: {
    fontSize: 13,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
