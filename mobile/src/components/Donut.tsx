import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { useDrawProgress } from './motion';

interface Props {
  segments: { value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
  size?: number;
  /** Sweeps in again each time this changes. */
  drawKey?: string | number;
  reduce?: boolean;
}

/** Category donut for "Where it went". Sweeps round from the top, segment by segment. */
export function Donut({ segments, centerValue, centerLabel, size = 128, drawKey = 0, reduce = false }: Props) {
  const progress = useDrawProgress(drawKey, reduce, 750, 120);
  const theme = useTheme();
  const r = size / 2 - 12;
  const c = size / 2;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const gap = segments.length > 1 ? 0.07 : 0;
  let a0 = -Math.PI / 2;
  const drawnTo = a0 + progress * Math.PI * 2;
  const arcs = segments.map((s, i) => {
    const sweep = (s.value / total) * Math.PI * 2;
    if (a0 >= drawnTo) {
      a0 += sweep;
      return null;
    }
    const a1 = Math.min(a0 + Math.max(sweep - gap, 0.01), drawnTo);
    const p = (a: number) => `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
    const d = `M${p(a0)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
    a0 += sweep;
    return <Path key={i} d={d} stroke={s.color} strokeWidth={16} strokeLinecap="round" fill="none" />;
  });

  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size}>
        {segments.length === 1 && progress >= 1 ? <Circle cx={c} cy={c} r={r} stroke={segments[0].color} strokeWidth={16} fill="none" /> : arcs}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <AppText variant="headlineSmall" style={{ fontFamily: theme.font('700') }}>
          {centerValue}
        </AppText>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          {centerLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
