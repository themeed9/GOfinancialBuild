import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';
import { AppText } from './AppText';
import { spring, useReduceMotion } from './motion';

interface Props<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
  label: string;
}

const PAD = 4;

/**
 * Equal-width options on a track. The highlight slides to the chosen option
 * on a spring, and a quick second tap redirects it from wherever it is.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, label }: Props<T>) {
  const theme = useTheme();
  const reduce = useReduceMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const [position] = useState(() => new Animated.Value(index));

  useEffect(() => {
    if (reduce) {
      position.setValue(index);
      return;
    }
    spring(position, index, 'indicator').start();
  }, [index, reduce, position]);

  const segment = width > 0 ? (width - PAD * 2) / options.length : 0;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.row, { backgroundColor: theme.colors.surfaceContainerLowest, borderRadius: 14, boxShadow: theme.elevation.sm }]}>
      {segment > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.highlight,
            {
              width: segment,
              backgroundColor: theme.colors.primary,
              transform: [{ translateX: Animated.multiply(position, segment) }],
            },
          ]}
        />
      )}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            // Until the track is measured there is no highlight, so the chosen option paints its own.
            style={[styles.item, { borderRadius: 11, backgroundColor: selected && segment === 0 ? theme.colors.primary : 'transparent' }]}>
            <AppText variant="titleSmall" color={selected ? 'onPrimary' : 'onSurfaceVariant'} style={{ fontFamily: theme.font('600') }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: PAD },
  highlight: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: 11 },
  item: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
});
