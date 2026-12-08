import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Coin } from '@/components/Art';
import { Sprout, type SproutMood, type SproutPose, type SproutProp } from '@/components/Sprout';
import { Button, Card, Row, Screen, T } from '@/components/ui';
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
    <Screen floor footer={<Button title={last ? "Let's go" : 'Next'} kind={last ? 'sun' : 'primary'} onPress={() => (last ? void finish() : setI(i + 1))} />}>
      <View style={{ alignItems: 'center', marginTop: space.xl }}>
        <Text style={styles.logo}>Called It</Text>
        <T v="small">Solana devnet · test money</T>
      </View>
      <View style={{ alignItems: 'center', marginTop: space.xl }}>
        <Sprout size={190} mood={step.mood} pose={step.pose} prop={step.prop} signText={step.sign} />
      </View>
      <Card style={{ marginTop: space.lg }}>
        <Row gap={space.sm}>
          {i === 1 ? <Coin size={26} /> : null}
          <T v="h2">{step.title}</T>
        </Row>
        <T v="body" style={{ marginTop: space.sm }}>
          {step.body}
        </T>
      </Card>
      <Row gap={8} style={{ justifyContent: 'center', marginTop: space.lg }}>
        {STEPS.map((_, j) => (
          <View key={j} style={[styles.dot, j === i && { backgroundColor: colors.navy, width: 22 }]} />
        ))}
      </Row>
      <T v="small" center style={{ marginTop: space.md }} onPress={() => void finish()}>
        Skip
      </T>
    </Screen>
  );
}

async function finish() {
  await saveJson(WELCOMED_KEY, true);
  router.replace('/');
}

const styles = StyleSheet.create({
  logo: { fontFamily: fonts.display, fontSize: 40, color: colors.navy },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.navy, backgroundColor: colors.paper },
});
