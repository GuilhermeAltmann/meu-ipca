import { StyleSheet, Text, View } from 'react-native';

import { getIpcaGroupById } from '@/data/ipcaGroups';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { GroupCalculationResult } from '@/types/domain';
import { formatPercent, formatPp } from '@/utils/formatters';

export interface GroupImpactBarsProps {
  groups: readonly GroupCalculationResult[];
}

export function GroupImpactBars({ groups }: GroupImpactBarsProps) {
  if (groups.length === 0) {
    return (
      <Text style={styles.emptyText}>
        Nenhum grupo com variação disponível neste período.
      </Text>
    );
  }

  const maxAbs = Math.max(
    ...groups.map((g) => Math.abs(g.contributionPp)),
    0.0001,
  );

  return (
    <View style={styles.container}>
      {groups.map((groupResult) => {
        const meta = getIpcaGroupById(groupResult.groupId);
        const absVal = Math.abs(groupResult.contributionPp);
        const ratio = Math.min(1, absVal / maxAbs);
        const widthPercent = Math.max(4, Math.round(ratio * 100));

        const rounded = Math.round(groupResult.contributionPp * 100) / 100;
        const barColor =
          rounded > 0
            ? colors.inflationUp
            : rounded < 0
              ? colors.inflationDown
              : colors.inflationNeutral;

        return (
          <View key={groupResult.groupId} style={styles.row}>
            <View style={styles.labelRow}>
              <View style={styles.nameWrap}>
                <View style={[styles.dot, { backgroundColor: meta.color }]} />
                <Text style={styles.groupName} numberOfLines={1}>
                  {meta.shortName}
                </Text>
                <Text style={styles.avgVar}>
                  ({formatPercent(groupResult.averageVariation)})
                </Text>
              </View>
              <Text style={[styles.contribution, { color: barColor }]}>
                {formatPp(groupResult.contributionPp)}
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.bar,
                  {
                    width: `${widthPercent}%`,
                    backgroundColor: barColor,
                  },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm + 4,
  },
  row: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nameWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  groupName: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  avgVar: {
    ...typography.caption,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  contribution: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: radius.full,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
});
