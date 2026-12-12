// Profile: your caller page, test balance and calls. Before you have a wallet, a button makes one.
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ProfileView } from '@/components/profile';
import { Sprout } from '@/components/Sprout';
import { Button, Screen, T, TopBar } from '@/components/ui';
import { ensureWallet, useMe } from '@/lib/me';
import { colors, space } from '@/theme';

export default function ProfileScreen() {
  const { address, loaded } = useMe();
  const [busy, setBusy] = useState(false);

  return (
    <Screen tabs contentStyle={{ flexGrow: 1 }}>
      <TopBar title="Profile" />
      {!loaded ? (
        <ActivityIndicator color={colors.text} style={{ marginTop: space.xxl }} />
      ) : address ? (
        <ProfileView address={address} self />
      ) : (
        <View style={styles.welcome}>
          <Sprout size={180} mood="happy" pose="wave" />
          <T v="h2" center style={{ marginTop: space.lg }}>
            Make your test wallet
          </T>
          <T v="body" center color={colors.muted} style={{ marginTop: space.sm }}>
            It lives on this device and uses Solana devnet, so it’s all test money. You get a name and a caller page.
          </T>
          <Button
            title="Make my test wallet"
            kind="sun"
            loading={busy}
            style={{ alignSelf: 'stretch', marginTop: space.xl }}
            onPress={async () => {
              setBusy(true);
              try {
                await ensureWallet();
              } finally {
                setBusy(false);
              }
            }}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 340, paddingVertical: space.xl },
});
