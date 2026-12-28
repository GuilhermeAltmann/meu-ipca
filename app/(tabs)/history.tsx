import { useRouter } from 'expo-router';
import { ChevronRight, LineChart } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  LineComparisonChart,
  type LineComparisonPoint,
} from '@/components/charts/LineComparisonChart';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InflationBadge } from '@/components/ui/InflationBadge';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { formatPercent, formatPp } from '@/utils/formatters';
import { formatPeriodShort } from '@/utils/periods';

export default function HistoryScreen() {
  const router = useRouter();
  const profile = useAppStore((state) => state.profile);
  const series12m = useAppStore((state) => state.series12m);
  const ytdPersonal = useAppStore((state) => state.ytdPersonal);
  const ytdOfficialLocal = useAppStore((state) => state.ytdOfficialLocal);
  const ytdOfficialNational = useAppStore((state) => state.ytdOfficialNational);
  const last12mPersonal = useAppStore((state) => state.last12mPersonal);
  const last12mOfficialLocal = useAppStore(
    (state) => state.last12mOfficialLocal,
  );
  const last12mOfficialNational = useAppStore(
    (state) => state.last12mOfficialNational,
  );
  const setSelectedPeriod = useAppStore((state) => state.setSelectedPeriod);

  const chartData: LineComparisonPoint[] = series12m.map((item) => ({
    period: item.period,
    personalRate: item.personalRate,
    officialRate: item.officialLocalRate ?? item.officialNationalRate,
  }));

  const reversedSeries = [...series12m].reverse();

  const handleSelectMonth = (period: string) => {
    setSelectedPeriod(period);
    router.navigate('/(tabs)' as never);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>Histórico (12 meses)</Text>
          <Text style={styles.subtitle}>
            Evolução mensal composta — Meu IPCA vs{' '}
            {profile?.ibgeLocalityLabel ?? 'IPCA Oficial'}
          </Text>
        </View>

        {series12m.length === 0 ? (
          <Card>
            <EmptyState
              icon={<LineChart size={38} color={colors.primary} />}
              title="Sem histórico disponível ainda"
              description="Sincronize os dados oficiais do IBGE ou lance preços próprios para visualizar a evolução em 12 meses."
              actionLabel="Ir para o Resumo"
              onAction={() => router.navigate('/(tabs)' as never)}
            />
          </Card>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Card style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Acumulado 12M</Text>
                <Text style={styles.summaryMain}>
                  {formatPercent(last12mPersonal?.rate ?? null)}
                </Text>
                <Text style={styles.summarySub}>
                  Local: {formatPercent(last12mOfficialLocal?.rate ?? null)}
                </Text>
                <Text style={styles.summarySub}>
                  Brasil: {formatPercent(last12mOfficialNational?.rate ?? null)}
                </Text>
              </Card>

              <Card style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>No Ano (YTD)</Text>
                <Text style={styles.summaryMain}>
                  {formatPercent(ytdPersonal?.rate ?? null)}
                </Text>
                <Text style={styles.summarySub}>
                  Local: {formatPercent(ytdOfficialLocal?.rate ?? null)}
                </Text>
                <Text style={styles.summarySub}>
                  Brasil: {formatPercent(ytdOfficialNational?.rate ?? null)}
                </Text>
              </Card>
            </View>

            <Card>
              <Text style={styles.sectionTitle}>
                Comparativo Mensal (% no mês)
              </Text>
              <LineComparisonChart
                data={chartData}
                officialLabel={profile?.ibgeLocalityLabel ?? 'IPCA Oficial'}
              />
            </Card>

            <Card>
              <Text style={styles.sectionTitle}>Mês a mês</Text>
              <Text style={styles.tableHint}>
                Toque em um mês para inspecionar os vilões e alívios no Resumo.
              </Text>

              <View style={styles.tableHeader}>
                <Text style={[styles.colHeader, styles.colPeriod]}>Mês</Text>
                <Text style={[styles.colHeader, styles.colRate]}>Meu IPCA</Text>
                <Text style={[styles.colHeader, styles.colRate]}>Oficial</Text>
                <Text style={[styles.colHeader, styles.colDelta]}>Dif.</Text>
                <View style={styles.colArrow} />
              </View>

              {reversedSeries.map((row) => {
                const official =
                  row.officialLocalRate ?? row.officialNationalRate;
                const delta =
                  row.personalRate !== null && official !== null
                    ? row.personalRate - official
                    : null;

                return (
                  <Pressable
                    key={row.period}
                    onPress={() => handleSelectMonth(row.period)}
                    style={({ pressed }) => [
                      styles.tableRow,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.periodCell, styles.colPeriod]}>
                      {formatPeriodShort(row.period)}
                    </Text>
                    <View style={styles.colRate}>
                      <InflationBadge value={row.personalRate} size="sm" />
                    </View>
                    <Text style={[styles.officialCell, styles.colRate]}>
                      {formatPercent(official)}
                    </Text>
                    <Text style={[styles.deltaCell, styles.colDelta]}>
                      {formatPp(delta)}
                    </Text>
                    <View style={styles.colArrow}>
                      <ChevronRight size={16} color={colors.textMuted} />
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    gap: 2,
  },
  title: {
    ...typography.h1,
    fontSize: 22,
  },
  subtitle: {
    ...typography.caption,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  summaryCard: {
    flex: 1,
    gap: 4,
  },
  summaryLabel: {
    ...typography.label,
    fontSize: 11,
  },
  summaryMain: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
    marginVertical: 2,
  },
  summarySub: {
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    ...typography.h3,
    marginBottom: spacing.xs,
  },
  tableHint: {
    ...typography.caption,
    fontSize: 12,
    marginBottom: spacing.sm,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  colHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  colPeriod: {
    width: 68,
  },
  colRate: {
    flex: 1,
  },
  colDelta: {
    width: 72,
    textAlign: 'right',
  },
  colArrow: {
    width: 20,
    alignItems: 'flex-end',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  pressed: {
    opacity: 0.75,
  },
  periodCell: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  officialCell: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  deltaCell: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
