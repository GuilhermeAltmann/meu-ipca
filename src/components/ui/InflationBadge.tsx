import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';
import { formatPercent, formatPp } from '@/utils/formatters';

export interface InflationBadgeProps {
  value: number | null | undefined;
  format?: 'percent' | 'pp';
  suffix?: string;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

/**
 * Semantic inflation badge:
 * - Positive (+) => red (inflationUp: prices went up / worse)
 * - Negative (-) => green (inflationDown: prices went down / relief)
 * - Zero / null => neutral gray
 */
export function InflationBadge({
  value,
  format = 'percent',
  suffix,
  size = 'md',
  style,
}: InflationBadgeProps) {
  const isValid = value !== null && value !== undefined && Number.isFinite(value);
  const rounded = isValid ? Math.round(value * 100) / 100 : 0;

  let backgroundColor: string = colors.inflationNeutralBg;
  let textColor: string = colors.inflationNeutral;

  if (isValid && rounded > 0) {
    backgroundColor = colors.inflationUpBg;
    textColor = colors.inflationUp;
  } else if (isValid && rounded < 0) {
    backgroundColor = colors.inflationDownBg;
    textColor = colors.inflationDown;
  }

  const formatted =
    format === 'pp' ? formatPp(value) : formatPercent(value, true);
  const text = suffix ? `${formatted} ${suffix}` : formatted;

  return (
    <View
      style={[
        styles.badge,
        size === 'sm' ? styles.badgeSm : styles.badgeMd,
        { backgroundColor },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
          { color: textColor },
        ]}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radius.full,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeSm: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeMd: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs,
  },
  text: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  textSm: {
    fontSize: 12,
  },
  textMd: {
    fontSize: 13,
  },
});
