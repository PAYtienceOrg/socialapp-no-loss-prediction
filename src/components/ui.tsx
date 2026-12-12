import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SkyBackground } from '@/components/Art';
import { Icon, IconName } from '@/components/Icon';
import { Sprout, SproutMood, SproutPose, SproutProp } from '@/components/Sprout';
import { colors, fonts, MAX_WIDTH, radius, space, sticker } from '@/theme';

export function tap(kind: 'light' | 'medium' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/* ------------------------------------------------------------------ text */

type Variant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyBold' | 'small' | 'smallBold' | 'tiny' | 'money' | 'label';
const VARIANTS: Record<Variant, TextStyle> = {
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.navy },
  h1: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.text },
  h2: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, color: colors.navy },
  h3: { fontFamily: fonts.displayMedium, fontSize: 18, lineHeight: 23, color: colors.navy },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.ink },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.muted },
  smallBold: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, color: colors.ink },
  tiny: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.muted },
  money: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.navy, fontVariant: ['tabular-nums'] },
  label: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.textFaint },
};

export function T({ v = 'body', color, center, style, ...rest }: TextProps & { v?: Variant; color?: string; center?: boolean }) {
  return <Text {...rest} style={[VARIANTS[v], color ? { color } : null, center ? { textAlign: 'center' } : null, style]} />;
}

/* ---------------------------------------------------------------- layout */

export function Screen({
  children,
  scroll = true,
  floor = false,
  clouds = true,
  padded = true,
  footer,
  header,
  contentStyle,
  tabs = false,
}: {
  tabs?: boolean;
  children: ReactNode;
  scroll?: boolean;
  floor?: boolean;
  clouds?: boolean;
  padded?: boolean;
  footer?: ReactNode;
  header?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const inner = [
    { paddingHorizontal: padded ? space.lg : 0, paddingBottom: tabs ? 96 + insets.bottom : footer ? space.lg : space.xxl + insets.bottom, width: '100%' as const, maxWidth: MAX_WIDTH, alignSelf: 'center' as const },
    contentStyle,
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.skyBottom }}>
      <SkyBackground floor={floor} clouds={clouds} />
      <View style={{ paddingTop: insets.top + (Platform.OS === 'web' ? space.lg : space.xs) }}>{header}</View>
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={inner} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
      {footer ? (
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: insets.bottom + space.md, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/** Top bar with a back button, title and optional right slot. */
export function Header({ title, right, onBack, close }: { title?: string; right?: ReactNode; onBack?: () => void; close?: boolean }) {
  return (
    <View style={styles.header}>
      <IconButton
        icon={close ? 'close' : 'back'}
        label={close ? 'Close' : 'Back'}
        onPress={() => {
          if (onBack) onBack();
          else if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      />
      <T v="h3" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>
        {title}
      </T>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function IconButton({ icon, onPress, label, size = 40, bg = colors.paper }: { icon: IconName; onPress: () => void; label: string; size?: number; bg?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        sticker(pressed ? 0 : 2),
        pressed && { transform: [{ translateY: 2 }] },
      ]}>
      <Icon name={icon} size={size * 0.5} />
    </Pressable>
  );
}

export function Card({ children, style, onPress, color = colors.paper, flat }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; color?: string; flat?: boolean }) {
  const base: StyleProp<ViewStyle> = [{ backgroundColor: color, borderRadius: radius.lg, padding: space.lg }, flat ? { borderWidth: 1, borderColor: colors.line } : sticker(4), style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [base, pressed && !flat && [sticker(1), { transform: [{ translateY: 3 }] }]]}>
      {children}
    </Pressable>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'sun' | 'danger';
const BTN: Record<ButtonKind, { bg: string; fg: string }> = {
  primary: { bg: colors.accent, fg: '#fff' },
  secondary: { bg: colors.surface2, fg: colors.text },
  sun: { bg: colors.white, fg: colors.onLight },
  ghost: { bg: 'transparent', fg: colors.navy },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  loading,
  style,
  small,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const c = BTN[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={() => {
        tap('medium');
        onPress();
      }}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: off && kind !== 'ghost' ? colors.surface3 : c.bg },
        kind === 'ghost' || kind === 'sun' || kind === 'primary' ? null : sticker(pressed || off ? 0 : 4),
        pressed && kind !== 'ghost' && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        style,
      ]}>
      {loading ? <ActivityIndicator color={c.fg} /> : icon ? <Icon name={icon} size={small ? 16 : 20} color={off ? colors.muted : c.fg} /> : null}
      <Text style={[styles.btnText, small && { fontSize: 15 }, { color: off ? colors.muted : c.fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[styles.chip, selected ? { backgroundColor: colors.white } : { backgroundColor: colors.surface2 }]}>
      {icon}
      <Text style={[styles.chipText, { color: selected ? colors.onLight : colors.textDim }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, color = colors.blueSoft, fg = colors.navy, style }: { label: string; color?: string; fg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.badge, { backgroundColor: color }, style]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Row({ children, gap = space.sm, style, center = true }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; center?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: center ? 'center' : 'flex-start', gap }, style]}>{children}</View>;
}

export function Gap({ h = space.md }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function Divider() {
  return <View style={{ height: 2, backgroundColor: colors.border, marginVertical: space.md, borderRadius: 1 }} />;
}

/** Sprout with a speech bubble. */
export function SproutSays({
  children,
  mood = 'happy',
  pose = 'idle',
  prop,
  size = 84,
  side = 'left',
}: {
  children: ReactNode;
  mood?: SproutMood;
  pose?: SproutPose;
  prop?: SproutProp;
  size?: number;
  side?: 'left' | 'right';
}) {
  const bubble = (
    <View style={[styles.bubble, sticker(3)]}>
      <View style={[styles.bubbleTail, side === 'left' ? { left: -9 } : { right: -9, transform: [{ rotate: '180deg' }] }]} />
      {typeof children === 'string' ? <T v="body">{children}</T> : children}
    </View>
  );
  return (
    <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
      {side === 'left' && <Sprout size={size} mood={mood} pose={pose} prop={prop} />}
      <View style={{ flex: 1, marginBottom: size * 0.35 }}>{bubble}</View>
      {side === 'right' && <Sprout size={size} mood={mood} pose={pose} prop={prop} />}
    </Row>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md }}>
      <T v="h2">{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <T v="smallBold" color={colors.blue}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function ListRow({ icon, title, subtitle, onPress, right }: { icon?: ReactNode; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: colors.skyBottom }]}>
      {icon}
      <View style={{ flex: 1 }}>
        <T v="bodyBold">{title}</T>
        {subtitle ? <T v="small">{subtitle}</T> : null}
      </View>
      {right ?? <Icon name="chevron" size={18} color={colors.muted} />}
    </Pressable>
  );
}

export function ProgressBar({ value, color = colors.sprout, height = 12 }: { value: number; color?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', backgroundColor: color }} />
    </View>
  );
}

/* ------------------------------------------------- tab screens (FOMO-style) */

/** The top of a tab: a big title on the left, the devnet tag, and an optional right slot. */
export function TopBar({ title, right, logo }: { title: string; right?: ReactNode; logo?: boolean }) {
  return (
    <View style={styles.topBar}>
      <Text style={[styles.topTitle, logo && { fontFamily: fonts.display, fontSize: 26 }, { flexShrink: 0 }]} numberOfLines={1}>
        {title}
      </Text>
      <DevnetBadge />
      <View style={{ flex: 1 }} />
      {right}
    </View>
  );
}

export function DevnetBadge() {
  return (
    <View style={styles.devnet}>
      <Text style={styles.devnetText}>devnet</Text>
    </View>
  );
}

/** An on/off switch with a label, for the top-right of a screen: "Following ◯━". */
export function LabeledSwitch({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={styles.switchRow}>
      <Text style={[styles.switchLabel, value && { color: colors.text }]}>{label}</Text>
      <View style={[styles.track, { backgroundColor: value ? colors.accent : colors.surface3 }]}>
        <View style={[styles.knob, { transform: [{ translateX: value ? 18 : 0 }] }]} />
      </View>
    </Pressable>
  );
}

/** Underlined tabs across the top of a list, like FOMO's "Global | Friends". */
export function Segmented<K extends string>({ items, value, onChange }: { items: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={styles.seg}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={it.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(it.key);
            }}
            style={styles.segItem}>
            <Text style={[styles.segText, on && { color: colors.text }]}>{it.label}</Text>
            <View style={[styles.segLine, on && { backgroundColor: colors.accent }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small section heading with an optional link on the right. */
export function SectionHead({ title, action, onAction, icon }: { title: string; action?: string; onAction?: () => void; icon?: string }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>
        {icon ? `${icon}  ` : ''}
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="link">
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Sprout and a line or two, for empty lists. */
export function Empty({
  title,
  body,
  mood = 'thinking',
  prop,
  action,
  onAction,
  fill = false,
}: {
  title: string;
  body?: string;
  mood?: SproutMood;
  prop?: SproutProp;
  action?: string;
  onAction?: () => void;
  /** Take the rest of the page and sit in its middle, with a bigger Sprout. The Screen needs contentStyle={{ flexGrow: 1 }}. */
  fill?: boolean;
}) {
  if (fill) {
    return (
      <View style={styles.emptyFill}>
        <Sprout size={170} mood={mood} prop={prop} />
        <T v="h2" center style={{ marginTop: space.lg }}>
          {title}
        </T>
        {body ? (
          <T v="body" center color={colors.muted} style={{ marginTop: space.sm }}>
            {body}
          </T>
        ) : null}
        {action && onAction ? <Button kind="secondary" title={action} onPress={onAction} style={{ marginTop: space.lg, alignSelf: 'stretch' }} /> : null}
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl }}>
      <Sprout size={96} mood={mood} prop={prop} />
      <T v="bodyBold" center>
        {title}
      </T>
      {body ? (
        <T v="small" center>
          {body}
        </T>
      ) : null}
      {action && onAction ? <Button small kind="secondary" title={action} onPress={onAction} style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  emptyFill: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 340, paddingVertical: space.xl },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm, marginBottom: space.md, minHeight: 40 },
  topTitle: { fontFamily: fonts.bodyBold, fontSize: 24, color: colors.text, letterSpacing: -0.3 },
  devnet: { backgroundColor: colors.warnSoft, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  devnetText: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.warn },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim },
  track: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white },
  seg: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line, marginBottom: space.md },
  segItem: { flex: 1, alignItems: 'center', paddingTop: 10, gap: 9 },
  segText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textFaint },
  segLine: { height: 2, alignSelf: 'stretch', marginHorizontal: space.xl, borderRadius: 1, backgroundColor: 'transparent' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.sm },
  sectionTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  sectionAction: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim },
  banner: { backgroundColor: colors.warnSoft, borderBottomWidth: 2, borderTopWidth: 2, borderColor: colors.navy, paddingHorizontal: space.lg, paddingVertical: 6 },
  bannerText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.warn, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  btn: { minHeight: 54, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl },
  btnSmall: { minHeight: 42, paddingHorizontal: space.lg },
  btnText: { fontFamily: fonts.bodyBold, fontSize: 17 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.sm },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 13 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 11 },
  bubble: { backgroundColor: colors.paper, borderRadius: radius.lg, padding: space.md },
  bubbleTail: { position: 'absolute', bottom: 14, width: 0, height: 0, borderTopWidth: 8, borderBottomWidth: 8, borderRightWidth: 10, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: colors.line },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.sm, borderRadius: radius.md },
});
