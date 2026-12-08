// Profile: your caller page, test balance and calls. Before you have a wallet, a button makes one.
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ProfileView } from '@/components/profile';
import { Sprout } from '@/components/Sprout';
import { Button, Screen, T, TopBar } from '@/components/ui';
import { ensureWallet, useMe } from '@/lib/me';
import { colors, space } from '@/theme';

export default function ProfileScreen() {
  const { address, loaded } = useMe();
  const [busy, setBusy] = useState(false);

  return (
    <Screen tabs>
      <TopBar title="Profile" />
      {!loaded ? (
        <ActivityIndicator color={colors.text} style={{ marginTop: space.xxl }} />
      ) : address ? (
        <ProfileView address={address} self />
      ) : (
        <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.xl }}>
          <Sprout size={130} mood="happy" pose="wave" />
          <T v="h2" center>
            Make your test wallet
          </T>
          <T v="body" center>
            It lives on this device and uses Solana devnet, so it’s all test money. You get a name and a caller page.
          </T>
          <Button
            title="Make my test wallet"
            kind="sun"
            loading={busy}
            style={{ alignSelf: 'stretch', marginTop: space.sm }}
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
