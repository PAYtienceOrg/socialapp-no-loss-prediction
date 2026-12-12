// The market maker agent's Concordium record: who is accountable for the key that co-signs your calls.
// Every row is read live from Concordium's Agent Registry: the CIS-8 key binding, the CIS-8004 agent, its
// Agent Card and the Verified by Concordium badge.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { trustLook } from '@/components/AgentBadge';
import { Icon } from '@/components/Icon';
import { Button, Card, Divider, Gap, Header, Row, Screen, T } from '@/components/ui';
import { loadAgentTrust, useAgentTrust } from '@/lib/agent';
import { short } from '@/lib/format';
import { badgeCheckUrl, CCD_NETWORK, ccdExplorer } from '@/live/concordium';
import { addrUrl } from '@/lib/links';
import { colors, fonts, radius, space } from '@/theme';

const REGISTER_DOCS = 'https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/index.html';

export default function AgentScreen() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  const { pubkey, entry } = useAgentTrust(key);
  const [busy, setBusy] = useState(false);
  const look = trustLook(entry);
  const trust = entry?.status === 'ready' ? entry.trust : null;

  const recheck = async () => {
    if (!pubkey) return;
    setBusy(true);
    await loadAgentTrust(pubkey, true);
    setBusy(false);
  };

  return (
    <Screen header={<Header title="Market maker" />} footer={pubkey ? <Button title="Check again" kind="secondary" loading={busy} onPress={recheck} /> : null}>
      <View style={[styles.hero, { backgroundColor: look.bg }]}>
        {look.icon ? <Icon name={look.icon} size={40} color={look.fg} /> : <ActivityIndicator color={look.fg} />}
        <Text style={[styles.heroTitle, { color: look.fg }]}>{look.label}</Text>
        <T v="small" center>
          {look.sub}
        </T>
      </View>

      <Gap />
      <Card flat color={colors.cream}>
        <T v="label" style={{ marginBottom: space.sm }}>
          Why this is here
        </T>
        <T v="body">
          Every call you make or copy is backed by this market maker: an automated agent with its own key, on Solana or on Base. Concordium’s
          Agent Registry ties that key to a Concordium account, and every Concordium account belongs to a person whose ID was checked. So someone real
          is accountable for the agent, and zero-knowledge proofs keep who they are private.
        </T>
      </Card>

      {trust && trust.state !== 'unregistered' ? (
        <>
          {trust.card?.name ? (
            <>
              <Gap />
              <Card flat>
                <T v="label">Agent Card</T>
                <T v="h3" style={{ marginTop: space.xs }}>
                  {trust.card.name}
                </T>
                {trust.card.description ? <T v="small">{trust.card.description}</T> : null}
                {trust.card.provider?.organization ? <T v="tiny" style={{ marginTop: space.xs }}>by {trust.card.provider.organization}</T> : null}
              </Card>
            </>
          ) : null}

          <Gap />
          <Card flat>
            <T v="label" style={{ marginBottom: space.sm }}>
              Checks, live from Concordium {CCD_NETWORK}
            </T>
            {trust.checks.map((c, i) => (
              <View key={c.key}>
                {i ? <Divider /> : null}
                <Row gap={space.sm}>
                  <View style={[styles.tick, { backgroundColor: c.ok ? colors.keepSoft : colors.warnSoft }]}>
                    <Icon name={c.ok ? 'check' : 'close'} size={14} color={c.ok ? colors.keep : colors.warn} strokeWidth={3} />
                  </View>
                  <T v="small" color={colors.ink} style={{ flex: 1 }}>
                    {c.label}
                  </T>
                </Row>
              </View>
            ))}
          </Card>

          <Gap />
          <Card flat>
            <Link k="Agent" v={`#${trust.agent.token_id} · ${trust.agent.token_address}`} url={badgeCheckUrl(trust.agent.token_address)} />
            <Divider />
            <Link k="Accountable owner" v={short(trust.agent.owner_account)} url={ccdExplorer.account(trust.agent.owner_account)} />
            <Divider />
            <Link k={trust.chain === 'base' ? 'Base maker' : 'Solana key'} v={short(trust.agentId)} url={addrUrl(trust.chain, trust.agentId)} />
            <Divider />
            <Link k="Agent Registry" v="CIS-8004" url={ccdExplorer.registry()} />
            <Divider />
            <Link k="Key registry" v="CIS-8" url={ccdExplorer.keyRegistry()} />
          </Card>
        </>
      ) : null}

      {trust?.state === 'unregistered' ? (
        <>
          <Gap />
          <Card flat>
            <T v="body">
              No Concordium agent lists the {trust.chain === 'base' ? 'Base maker' : 'Solana key'} {short(trust.agentId)}
              {trust.key ? `. The key is linked to ${short(trust.key.owner)}, but no registered agent points at it yet.` : ' yet.'}
            </T>
            <Gap h={space.sm} />
            <Link k={trust.chain === 'base' ? 'Base maker' : 'Solana key'} v={short(trust.agentId)} url={addrUrl(trust.chain, trust.agentId)} />
            <Divider />
            <Link k="How agents register" v="Docs" url={REGISTER_DOCS} />
          </Card>
        </>
      ) : null}

      {entry?.status === 'error' ? (
        <>
          <Gap />
          <T v="tiny" center>
            {entry.error}
          </T>
        </>
      ) : null}
    </Screen>
  );
}

function Link({ k, v, url }: { k: string; v: string; url: string }) {
  return (
    <Pressable onPress={() => void Linking.openURL(url)} accessibilityRole="link" accessibilityLabel={`${k}: ${v}. Opens in the browser.`}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="small">{k}</T>
        <T v="smallBold" color={colors.blue} numberOfLines={1} style={{ flexShrink: 1, marginLeft: space.md, textAlign: 'right' }}>
          {v} ↗
        </T>
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { marginTop: space.sm, alignItems: 'center', gap: space.sm, borderRadius: radius.lg, paddingVertical: space.xl, paddingHorizontal: space.lg },
  heroTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, textAlign: 'center' },
  tick: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
