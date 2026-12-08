import { Redirect, router, type Href } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/Icon';
import { tap } from '@/components/ui';
import { loadJson } from '@/lib/store';
import { WELCOMED_KEY } from '@/lib/welcome';
import { colors, fonts } from '@/theme';

// FOMO's order: home, search, feed, leaderboard, then your profile.
const TABS: { name: string; href: Href; label: string; icon: IconName }[] = [
  { name: 'index', href: '/', label: 'Home', icon: 'home' },
  { name: 'search', href: '/search' as Href, label: 'Search', icon: 'search' },
  { name: 'feed', href: '/feed' as Href, label: 'Feed', icon: 'feed' },
  { name: 'leaderboard', href: '/leaderboard' as Href, label: 'Leaderboard', icon: 'trophy' },
  { name: 'profile', href: '/profile' as Href, label: 'Profile', icon: 'me' },
];

type BarProps = { state: { index: number; routes: { key: string; name: string }[] } };

function TabBar({ state }: BarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, i) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const focused = state.index === i;
        const color = focused ? colors.text : colors.textFaint;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            onPress={() => {
              tap();
              // The tabs library passes no navigation object to a custom bar, so tabs are links.
              if (!focused) router.navigate(tab.href);
            }}
            style={styles.item}>
            <Icon name={tab.icon} size={23} color={color} strokeWidth={focused ? 2.5 : 2} />
            <Text style={[styles.label, { color }]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const [welcomed, setWelcomed] = useState<boolean | null>(null);
  useEffect(() => {
    void loadJson<boolean>(WELCOMED_KEY, false).then(setWelcomed);
  }, []);
  if (welcomed === null) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!welcomed) return <Redirect href="/welcome" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...(props as unknown as BarProps)} />}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    paddingTop: 8,
    backgroundColor: 'rgba(10, 11, 18, 0.97)',
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  label: { fontFamily: fonts.bodyBold, fontSize: 10 },
});
