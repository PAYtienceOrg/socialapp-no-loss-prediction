// A press-and-hold button for actions that commit you (locking in a hunch; later, real money).
//
// - Holding: the button sinks a little, the colour fills it from left to right, a ring closes
//   around the lock, the label says "Keep holding…", and light haptic ticks mark the way.
// - Done: the lock turns into a tick that pops, the button gives one soft pulse, "Locked in".
// - Let go early: everything drains back, the button gives a small shake, and the hint says to
//   hold until it fills. Nothing happens.
// Screen readers get a normal "activate" action instead, since holding isn't practical there.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { select, tap } from '@/lib/haptics';
import { colors, radius } from '@/theme';
import { Icon } from './Icon';
import { T } from './ui';

const HOLD_MS = 900;
const TICKS = [0.35, 0.7]; // haptic ticks along the way, as fractions of the hold
const RING = 30; // the ring around the lock icon
const STROKE = 2.5;
const R = (RING - STROKE) / 2;
const C = 2 * Math.PI * R;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Phase = 'idle' | 'holding' | 'done' | 'short';

export function HoldButton({
  label,
  hint = 'Press and hold',
  disabled,
  fill = colors.reward,
  onConfirm,
}: {
  label: string;
  hint?: string;
  disabled?: boolean;
  fill?: string;
  onConfirm: () => void;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0); // 0 → 1 over the hold
  const press = useSharedValue(0); // 0 resting, 1 held down
  const shake = useSharedValue(0);
  const pulse = useSharedValue(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(false);
  const [phase, setPhase] = useState<Phase>('idle');

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const finish = () => {
    done.current = true;
    setPhase('done');
    press.set(withTiming(0, { duration: 120 }));
    if (!reduced) pulse.set(withSequence(withTiming(1.04, { duration: 120 }), withSpring(1, { damping: 12 })));
    // Let the tick land before the screen moves on.
    timers.current.push(setTimeout(onConfirm, reduced ? 0 : 260));
  };

  const start = () => {
    if (disabled || done.current) return;
    tap();
    setPhase('holding');
    press.set(withTiming(1, { duration: 120 }));
    progress.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }));
    clearTimers();
    TICKS.forEach((t) => timers.current.push(setTimeout(select, HOLD_MS * t)));
    timers.current.push(setTimeout(finish, HOLD_MS));
  };

  const cancel = () => {
    if (done.current) return;
    const wasHolding = phase === 'holding';
    clearTimers();
    press.set(withTiming(0, { duration: 160 }));
    progress.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) }));
    if (wasHolding) {
      setPhase('short');
      if (!reduced)
        shake.set(
          withSequence(
            withTiming(-6, { duration: 50 }),
            withTiming(6, { duration: 70 }),
            withTiming(-3, { duration: 60 }),
            withTiming(0, { duration: 50 }),
          ),
        );
      timers.current.push(setTimeout(() => setPhase((p) => (p === 'short' ? 'idle' : p)), 1600));
    }
  };

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.get() }, { scale: (1 - 0.03 * press.get()) * pulse.get() }],
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - progress.get()) }));

  const title = phase === 'done' ? 'Locked in' : phase === 'holding' ? 'Keep holding…' : label;
  const sub = phase === 'done' ? 'Done' : phase === 'short' ? 'Hold until it fills' : phase === 'holding' ? ' ' : hint;

  return (
    <Animated.View style={[styles.shadow, buttonStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Locks in when activated"
        accessibilityState={{ disabled: !!disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate' && !disabled && !done.current) {
            done.current = true;
            onConfirm();
          }
        }}
        disabled={disabled}
        onPressIn={start}
        onPressOut={cancel}
        style={[styles.button, disabled && { opacity: 0.4 }]}
      >
        <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: fill }, fillStyle]} />
        <View style={styles.content} pointerEvents="none">
          <View style={styles.ring}>
            <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={R}
                stroke="rgba(255,255,255,0.25)"
                strokeWidth={STROKE}
                fill="none"
              />
              <AnimatedCircle
                cx={RING / 2}
                cy={RING / 2}
                r={R}
                stroke={colors.white}
                strokeWidth={STROKE}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${C} ${C}`}
                animatedProps={ringProps}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            </Svg>
            {phase === 'done' ? (
              <Animated.View entering={reduced ? undefined : ZoomIn.springify().damping(12)}>
                <Icon name="check" size={16} color={colors.white} />
              </Animated.View>
            ) : (
              <Icon name="lock" size={14} color={colors.white} />
            )}
          </View>
          <View style={{ alignItems: 'center', minWidth: 170 }}>
            <T v="bodyBold" color={colors.white}>
              {title}
            </T>
            <T v="small" color="rgba(255,255,255,0.75)" style={{ fontSize: 11, lineHeight: 14 }}>
              {sub}
            </T>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.pill, boxShadow: '0 8px 24px rgba(45, 212, 191, 0.15)' },
  button: {
    minHeight: 58,
    borderRadius: radius.pill,
    backgroundColor: colors.surface3,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
});
