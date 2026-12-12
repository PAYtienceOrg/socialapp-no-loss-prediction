import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Coin } from '@/components/Art';
import { Sprout, type SproutMood, type SproutPose, type SproutProp } from '@/components/Sprout';
import { Button, Row, Screen, T } from '@/components/ui';
import { saveJson } from '@/lib/store';
import { WELCOMED_KEY } from '@/lib/welcome';
import { colors, fonts, space } from '@/theme';

const STEPS: { title: string; body: string; mood: SproutMood; pose: SproutPose; prop: SproutProp; sign?: string }[] = [
  {
    title: 'Call it',
    body: 'Think SOL dips to $55 by Friday? Or NVIDIA rises to $200? Make the call.',
    mood: 'determined',
    pose: 'point',
    prop: 'sign',
    sign: 'Dips!',
  },
  {
    title: 'Get paid right now',
    body: 'A market maker pays you in USDC the moment you call. Hit or miss, that money is yours. No liquidations, ever.',
    mood: 'excited',
    pose: 'hold',
    prop: 'coin',
  },
  {
    title: 'Copy the best callers',
    body: 'Every call is public on Solana. Follow who keeps calling it, and copy any call with one hold.',
    mood: 'laugh',
    pose: 'cheer',
    prop: 'sign',
    sign: 'Called it!',
  },
];

export default function Welcome() {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Screen
      floor
      contentStyle={{ flexGrow: 1 }}
      footer={<Button title={last ? "Let's go" : 'Next'} kind={last ? 'sun' : 'primary'} onPress={() => (last ? void finish() : setI(i + 1))} />}
    >
      <View style={{ alignItems: 'center', marginTop: space.lg }}>
        <Text style={styles.logo}>Called It</Text>
        <T v="small">Solana devnet · test money</T>
      </View>
      <View style={styles.stage}>
        <Sprout size={220} mood={step.mood} pose={step.pose} prop={step.prop} signText={step.sign} />
      </View>
      <View style={styles.copy}>
        <Row gap={space.sm} style={{ justifyContent: 'center' }}>
          {i === 1 ? <Coin size={28} /> : null}
          <T v="h1">{step.title}</T>
        </Row>
        <T v="body" center color={colors.muted} style={{ marginTop: space.sm }}>
          {step.body}
        </T>
      </View>
    </Screen>
  );
}

async function finish() {
  await saveJson(WELCOMED_KEY, true);
  router.replace('/');
}

const styles = StyleSheet.create({
  logo: { fontFamily: fonts.display, fontSize: 32, color: colors.navy },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: space.lg },
  // Same height on every step, so the mascot doesn't jump as the text changes.
  copy: { minHeight: 140, maxWidth: 340, width: '100%', alignSelf: 'center', paddingBottom: space.md },
});
