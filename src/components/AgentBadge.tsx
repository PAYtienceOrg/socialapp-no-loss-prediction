// "Verified by Concordium" on the market maker that co-signs a call. Tap it for the agent page.
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { tap } from '@/components/ui';
import { useAgentTrust, type TrustEntry } from '@/lib/agent';
import { colors, fonts, radius, space } from '@/theme';

type Look = { label: string; sub: string; fg: string; bg: string; icon: 'shield' | 'info' | null };

export function trustLook(entry: TrustEntry | null): Look {
  if (!entry || entry.status === 'loading') return { label: 'Checking the market maker…', sub: 'Concordium Agent Registry', fg: colors.textDim, bg: colors.surface2, icon: null };
  if (entry.status === 'error') return { label: 'Couldn’t reach Concordium', sub: 'Tap to try again', fg: colors.textDim, bg: colors.surface2, icon: 'info' };
  const t = entry.trust;
  if (t.state === 'verified') return { label: 'Verified by Concordium', sub: 'A verified human stands behind this market maker', fg: colors.keep, bg: colors.keepSoft, icon: 'shield' };
  if (t.state === 'invalid') return { label: 'Badge check failed', sub: 'Registered on Concordium, but a check failed', fg: colors.warn, bg: colors.warnSoft, icon: 'info' };
  return { label: 'Not verified on Concordium', sub: 'This market maker isn’t in the Agent Registry', fg: colors.warn, bg: colors.warnSoft, icon: 'info' };
}

/** `pubkey`: the market maker on this call or quote; omitted means the desk's market maker. */
export function AgentBadge({ pubkey, compact }: { pubkey?: string | null; compact?: boolean }) {
  const { pubkey: key, entry } = useAgentTrust(pubkey);
  if (!key) return null;
  const look = trustLook(entry);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${look.label}. Open the market maker's Concordium record.`}
      onPress={() => {
        tap();
        router.push({ pathname: '/agent', params: { key } });
      }}
      style={({ pressed }) => [compact ? styles.pill : styles.row, { backgroundColor: look.bg }, pressed && { opacity: 0.85 }]}>
      {look.icon ? <Icon name={look.icon} size={compact ? 14 : 20} color={look.fg} /> : <ActivityIndicator size="small" color={look.fg} />}
      {compact ? (
        <Text style={[styles.pillText, { color: look.fg }]} numberOfLines={1}>
          {look.label}
        </Text>
      ) : (
        <>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: look.fg }]}>{look.label}</Text>
            <Text style={styles.sub}>{look.sub}</Text>
          </View>
          <Icon name="chevron" size={16} color={colors.textFaint} />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.md, borderRadius: radius.md },
  title: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19 },
  sub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.textDim },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 12 },
});
