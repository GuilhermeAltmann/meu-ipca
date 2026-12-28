import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme/tokens';
import { formatPeriodLong } from '@/utils/periods';

export type DashboardHorizon = 'monthly' | 'ytd' | '12m';

export interface PeriodSelectorProps {
  selectedPeriod: string | null;
  availablePeriods: readonly string[];
  onSelectPeriod: (period: string) => void;
  horizon: DashboardHorizon;
  onSelectHorizon: (horizon: DashboardHorizon) => void;
}

const HORIZON_OPTIONS: readonly { key: DashboardHorizon; label: string }[] = [
  { key: 'monthly', label: 'Mensal' },
  { key: 'ytd', label: 'Ano' },
  { key: '12m', label: '12M' },
];

export function PeriodSelector({
  selectedPeriod,
  availablePeriods,
  onSelectPeriod,
  horizon,
  onSelectHorizon,
}: PeriodSelectorProps) {
  const currentIndex = selectedPeriod
    ? availablePeriods.indexOf(selectedPeriod)
    : -1;
  const canGoPrev = currentIndex > 0;
  const canGoNext =
    currentIndex >= 0 && currentIndex < availablePeriods.length - 1;

  const handlePrev = () => {
    if (!canGoPrev) return;
    const prev = availablePeriods[currentIndex - 1];
    if (prev) onSelectPeriod(prev);
  };

  const handleNext = () => {
    if (!canGoNext) return;
    const next = availablePeriods[currentIndex + 1];
    if (next) onSelectPeriod(next);
  };

  return (
    <View style={styles.container}>
      <View style={styles.monthRow}>
        <Pressable
          onPress={handlePrev}
          disabled={!canGoPrev}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Mês anterior"
          style={[styles.arrowBtn, !canGoPrev && styles.arrowDisabled]}
        >
          <ChevronLeft
            size={20}
            color={canGoPrev ? colors.textPrimary : colors.textMuted}
          />
        </Pressable>

        <Text style={styles.periodLabel}>
          {selectedPeriod ? formatPeriodLong(selectedPeriod) : 'Sem período'}
        </Text>

        <Pressable
          onPress={handleNext}
          disabled={!canGoNext}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          style={[styles.arrowBtn, !canGoNext && styles.arrowDisabled]}
        >
          <ChevronRight
            size={20}
            color={canGoNext ? colors.textPrimary : colors.textMuted}
          />
        </Pressable>
      </View>

      <View style={styles.horizonTabs}>
        {HORIZON_OPTIONS.map((opt) => {
          const active = horizon === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => onSelectHorizon(opt.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.horizonBtn, active && styles.horizonBtnActive]}
            >
              <Text
                style={[
                  styles.horizonText,
                  active && styles.horizonTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: {
    opacity: 0.4,
  },
  periodLabel: {
    ...typography.bodyBold,
    fontSize: 15,
  },
  horizonTabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 3,
  },
  horizonBtn: {
    flex: 1,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  horizonBtnActive: {
    backgroundColor: colors.surface,
  },
  horizonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  horizonTextActive: {
    color: colors.primary,
  },
});
