// A one-off burst of confetti from the middle of its box: pieces fly out, tumble, fall and fade.
// Skipped entirely under Reduce Motion.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/theme';

const PALETTE = [colors.dip, colors.riseFill, colors.reward, '#9D92FF', '#FFD166'];
const COUNT = 26;

// Deterministic "random" in [0, 1) per piece, so rendering stays pure.
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Piece({ i }: { i: number }) {
  const t = useSharedValue(0);
  const angle = rand(i, 1) * Math.PI * 2;
  const dist = 90 + rand(i, 2) * 110;
  const dx = Math.cos(angle) * dist;
  const dy = Math.sin(angle) * dist * 0.7 - 40; // a little upward bias before falling
  const spin = (rand(i, 3) - 0.5) * 720;
  const w = 6 + rand(i, 4) * 6;
  const color = PALETTE[i % PALETTE.length];

  useEffect(() => {
    t.value = withDelay(rand(i, 5) * 80, withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }));
  }, [i, t]);

  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.7 ? 1 : 1 - (t.value - 0.7) / 0.3,
    transform: [
      { translateX: dx * t.value },
      { translateY: dy * t.value + 160 * t.value * t.value }, // gravity
      { rotate: `${spin * t.value}deg` },
    ],
  }));

  return <Animated.View style={[styles.piece, { width: w, height: w * 0.55, backgroundColor: color }, style]} />;
}

export function Confetti() {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <View style={styles.wrap} pointerEvents="none" aria-hidden>
      {Array.from({ length: COUNT }, (_, i) => (
        <Piece key={i} i={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', borderRadius: 2 },
});
