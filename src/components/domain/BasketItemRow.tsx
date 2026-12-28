import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InflationBadge } from '@/components/ui/InflationBadge';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type {
  BasketItem,
  ImportanceLevel,
  ItemCalculationResult,
  WeightMode,
} from '@/types/domain';
import { formatBrl } from '@/utils/formatters';

export interface BasketItemRowProps {
  item: BasketItem;
  calcResult?: ItemCalculationResult;
  weightMode: WeightMode;
  onPress: () => void;
}

const LEVEL_LABELS: Record<ImportanceLevel, string> = {
  1: 'Baixo',
  2: 'Médio',
  3: 'Alto',
};

function getSourceBadge(
  item: BasketItem,
  calcResult?: ItemCalculationResult,
): { label: string; bg: string; fg: string } {
  if (!item.isActive) {
    return {
      label: 'PAUSADO',
      bg: colors.surfaceMuted,
      fg: colors.textMuted,
    };
  }
  if (calcResult?.source === 'user_price') {
    return {
      label: 'SEU PREÇO',
      bg: colors.primaryLight,
      fg: colors.primary,
    };
  }
  if (item.isCustom) {
    return {
      label: 'CUSTOM',
      bg: colors.warningBg,
      fg: colors.warning,
    };
  }
  if (calcResult?.source === 'ibge') {
    return {
      label: 'IBGE',
      bg: colors.surfaceMuted,
      fg: colors.textSecondary,
    };
  }
  return {
    label: 'SEM DADO',
    bg: colors.warningBg,
    fg: colors.warning,
  };
}

export function BasketItemRow({
  item,
  calcResult,
  weightMode,
  onPress,
}: BasketItemRowProps) {
  const sourceBadge = getSourceBadge(item, calcResult);
  const weightLabel =
    weightMode === 'currency'
      ? `${formatBrl(item.monthlySpendBrl)}/mês`
      : `Peso ${LEVEL_LABELS[item.importanceLevel]}`;

  const sharePct =
    calcResult && calcResult.normalizedWeight > 0
      ? ` (${(calcResult.normalizedWeight * 100).toFixed(1).replace('.', ',')}%)`
      : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Editar ${item.displayName}`}
      style={({ pressed }) => [
        styles.row,
        !item.isActive && styles.rowPaused,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.left}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {item.displayName}
          </Text>
          <View style={[styles.badge, { backgroundColor: sourceBadge.bg }]}>
            <Text style={[styles.badgeText, { color: sourceBadge.fg }]}>
              {sourceBadge.label}
            </Text>
          </View>
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {weightLabel}
          {sharePct} • {item.unitLabel}
        </Text>
      </View>

      <View style={styles.right}>
        {item.isActive ? (
          <InflationBadge value={calcResult?.variation ?? null} size="sm" />
        ) : null}
        <ChevronRight size={16} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + 4,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  rowPaused: {
    opacity: 0.65,
  },
  pressed: {
    opacity: 0.8,
  },
  left: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    ...typography.bodyBold,
    fontSize: 15,
    flexShrink: 1,
  },
  badge: {
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  meta: {
    ...typography.caption,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
