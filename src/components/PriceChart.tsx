// The coin page's price chart: a line with a soft fill, dashed lines where the crowd's live calls
// sit, and a finger (or mouse drag) to read any point, like the chart at the top of a FOMO coin page.
import { useId, useMemo, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import type { Point } from '@/lib/history';
import { usd } from '@/lib/format';
import { colors, fonts } from '@/theme';

export type TargetLine = { price: number; color: string; label: string };

const PAD_Y = 14;

export function PriceChart({
  points,
  color,
  targets = [],
  height = 210,
  onScrub,
}: {
  points: Point[];
  color: string;
  targets?: TargetLine[];
  height?: number;
  onScrub?: (p: Point | null) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  const geo = useMemo(() => {
    if (width <= 0 || points.length < 2) return null;
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of points) {
      lo = Math.min(lo, p.p);
      hi = Math.max(hi, p.p);
    }
    for (const t of targets) {
      lo = Math.min(lo, t.price);
      hi = Math.max(hi, t.price);
    }
    if (hi - lo < hi * 1e-6) {
      hi += hi * 0.01;
      lo -= lo * 0.01;
    }
    const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * width;
    const y = (p: number) => PAD_Y + (1 - (p - lo) / (hi - lo)) * (height - PAD_Y * 2);
    let line = '';
    points.forEach((p, i) => {
      line += `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.p).toFixed(1)}`;
    });
    const area = `${line}L${width},${height}L0,${height}Z`;
    return { x, y, line, area };
  }, [points, targets, width, height]);

  const pick = (e: GestureResponderEvent) => {
    if (!geo || width <= 0) return;
    const fx = Math.max(0, Math.min(1, e.nativeEvent.locationX / width));
    const i = Math.round(fx * (points.length - 1));
    setAt(i);
    onScrub?.(points[i]);
  };
  const release = () => {
    setAt(null);
    onScrub?.(null);
  };

  const last = points[points.length - 1];
  const sel = at != null ? points[at] : null;

  return (
    <View
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={pick}
      onResponderMove={pick}
      onResponderRelease={release}
      onResponderTerminate={release}
      accessibilityLabel="Price chart. Drag across it to read the price at any time.">
      {geo ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id={`fill${uid}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {targets.map((t) => (
              <Line key={`${t.label}${t.price}`} x1={0} x2={width} y1={geo.y(t.price)} y2={geo.y(t.price)} stroke={t.color} strokeWidth={1.2} strokeDasharray="4 5" opacity={0.9} />
            ))}
            <Path d={geo.area} fill={`url(#fill${uid})`} />
            <Path d={geo.line} stroke={color} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {sel ? (
              <>
                <Line x1={geo.x(sel.t)} x2={geo.x(sel.t)} y1={0} y2={height} stroke={colors.textFaint} strokeWidth={1} />
                <Circle cx={geo.x(sel.t)} cy={geo.y(sel.p)} r={5} fill={color} stroke={colors.bg} strokeWidth={2} />
              </>
            ) : (
              <>
                <Circle cx={geo.x(last.t)} cy={geo.y(last.p)} r={9} fill={color} opacity={0.22} />
                <Circle cx={geo.x(last.t)} cy={geo.y(last.p)} r={4} fill={color} />
              </>
            )}
          </Svg>
          {targets.map((t) => (
            <View key={`l${t.label}${t.price}`} style={[styles.tag, { top: geo.y(t.price) - 10, borderColor: t.color }]}>
              <Text style={[styles.tagText, { color: t.color }]} numberOfLines={1}>
                {t.label} {usd(t.price)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { position: 'absolute', left: 0, backgroundColor: colors.bg, borderWidth: 1, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  tagText: { fontFamily: fonts.bodyBold, fontSize: 10 },
});
