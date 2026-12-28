import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ChevronRight,
  MapPin,
  RefreshCw,
  ShoppingBasket,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GroupImpactBars } from '@/components/charts/GroupImpactBars';
import {
  PeriodSelector,
  type DashboardHorizon,
} from '@/components/domain/PeriodSelector';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InflationBadge } from '@/components/ui/InflationBadge';
import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { ItemCalculationResult } from '@/types/domain';
import { formatPercent, formatPp } from '@/utils/formatters';
import { formatPeriodShort } from '@/utils/periods';

export default function DashboardScreen() {
  const router = useRouter();

  const profile = useAppStore((state) => state.profile);
  const basketItems = useAppStore((state) => state.basketItems);
  const isSyncing = useAppStore((state) => state.isSyncing);
  const offlineWarning = useAppStore((state) => state.offlineWarning);
  const selectedPeriod = useAppStore((state) => state.selectedPeriod);
  const availablePeriods = useAppStore((state) => state.availablePeriods);
  const monthlyResult = useAppStore((state) => state.monthlyResult);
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
  const syncWithIbge = useAppStore((state) => state.syncWithIbge);

  const [horizon, setHorizon] = useState<DashboardHorizon>('monthly');

  const activeItemsCount = basketItems.filter((item) => item.isActive).length;

  const displayedPersonalRate =
    horizon === 'monthly'
      ? monthlyResult?.personalRate ?? null
      : horizon === 'ytd'
        ? ytdPersonal?.rate ?? null
        : last12mPersonal?.rate ?? null;

  const displayedOfficialLocalRate =
    horizon === 'monthly'
      ? monthlyResult?.officialLocalRate ?? null
      : horizon === 'ytd'
        ? ytdOfficialLocal?.rate ?? null
        : last12mOfficialLocal?.rate ?? null;

  const displayedOfficialNationalRate =
    horizon === 'monthly'
      ? monthlyResult?.officialNationalRate ?? null
      : horizon === 'ytd'
        ? ytdOfficialNational?.rate ?? null
        : last12mOfficialNational?.rate ?? null;

  const officialBenchmark =
    displayedOfficialLocalRate ?? displayedOfficialNationalRate;
  const deltaVsOfficialPp =
    displayedPersonalRate !== null && officialBenchmark !== null
      ? displayedPersonalRate - officialBenchmark
      : null;

  const horizonTitle =
    horizon === 'monthly'
      ? selectedPeriod
        ? `SEU IPCA (${formatPeriodShort(selectedPeriod).toUpperCase()})`
        : 'SEU IPCA NO MÊS'
      : horizon === 'ytd'
        ? 'SEU IPCA ACUMULADO NO ANO'
        : 'SEU IPCA EM 12 MESES';

  const heroColor =
    displayedPersonalRate === null
      ? colors.textPrimary
      : Math.round(displayedPersonalRate * 100) / 100 > 0
        ? colors.inflationUp
        : Math.round(displayedPersonalRate * 100) / 100 < 0
          ? colors.inflationDown
          : colors.textPrimary;

  const openItemDetail = (item: ItemCalculationResult) => {
    router.push(`/item/${item.basketItemId}` as never);
  };

  const renderImpactItem = (
    item: ItemCalculationResult,
    kind: 'villain' | 'relief',
  ) => (
    <Pressable
      key={item.basketItemId}
      onPress={() => openItemDetail(item)}
      style={({ pressed }) => [styles.impactRow, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.impactIcon,
          {
            backgroundColor:
              kind === 'villain'
                ? colors.inflationUpBg
                : colors.inflationDownBg,
          },
        ]}
      >
        {kind === 'villain' ? (
          <TrendingUp size={16} color={colors.inflationUp} />
        ) : (
          <TrendingDown size={16} color={colors.inflationDown} />
        )}
      </View>

      <View style={styles.impactInfo}>
        <Text style={styles.impactName} numberOfLines={1}>
          {item.displayName}
        </Text>
        <Text style={styles.impactSub}>
          Peso {(item.normalizedWeight * 100).toFixed(1).replace('.', ',')}% •{' '}
          {item.source === 'user_price' ? 'Seu preço' : 'IBGE'}
        </Text>
      </View>

      <View style={styles.impactNumbers}>
        <Text
          style={[
            styles.impactVar,
            {
              color:
                kind === 'villain' ? colors.inflationUp : colors.inflationDown,
            },
          ]}
        >
          {formatPercent(item.variation)}
        </Text>
        <Text style={styles.impactPp}>{formatPp(item.contributionPp)}</Text>
      </View>

      <ChevronRight size={16} color={colors.textMuted} />
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isSyncing}
            onRefresh={() => void syncWithIbge(true)}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.appTitle}>Meu IPCA</Text>
            {profile ? (
              <View style={styles.locationPill}>
                <MapPin size={13} color={colors.primary} />
                <Text style={styles.locationText} numberOfLines={1}>
                  {profile.cityName}, {profile.ufSigla}
                </Text>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => void syncWithIbge(true)}
            disabled={isSyncing}
            accessibilityRole="button"
            accessibilityLabel="Atualizar dados oficiais do IBGE"
            style={({ pressed }) => [
              styles.refreshButton,
              pressed && styles.pressed,
            ]}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <RefreshCw size={18} color={colors.primary} />
            )}
          </Pressable>
        </View>

        {offlineWarning ? (
          <OfflineBanner
            message={offlineWarning}
            onRetry={() => void syncWithIbge(true)}
            retrying={isSyncing}
          />
        ) : null}

        {activeItemsCount === 0 ? (
          <Card>
            <EmptyState
              icon={<ShoppingBasket size={40} color={colors.primary} />}
              title="Sua cesta está vazia"
              description="Adicione itens do seu dia a dia para calcular como a inflação realmente impacta o seu bolso."
              actionLabel="Adicionar itens"
              onAction={() => router.push('/catalog' as never)}
            />
          </Card>
        ) : isSyncing && !monthlyResult ? (
          <Card style={styles.loadingCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingTitle}>
              Buscando dados oficiais do IBGE...
            </Text>
            <Text style={styles.loadingSubtitle}>
              Baixando variações da Tabela 7060 para{' '}
              {profile?.ibgeLocalityLabel ?? 'sua região'}.
            </Text>
          </Card>
        ) : (
          <>
            <PeriodSelector
              selectedPeriod={selectedPeriod}
              availablePeriods={availablePeriods}
              onSelectPeriod={setSelectedPeriod}
              horizon={horizon}
              onSelectHorizon={setHorizon}
            />

            <Card style={styles.heroCard}>
              <Text style={styles.heroLabel}>{horizonTitle}</Text>
              <View style={styles.heroValueRow}>
                <Text style={[styles.heroValue, { color: heroColor }]}>
                  {formatPercent(displayedPersonalRate)}
                </Text>
                {deltaVsOfficialPp !== null ? (
                  <InflationBadge
                    value={deltaVsOfficialPp}
                    format="pp"
                    suffix="vs oficial"
                  />
                ) : null}
              </View>

              <View style={styles.benchmarkRow}>
                <View style={styles.benchmarkBox}>
                  <Text style={styles.benchmarkLabel} numberOfLines={1}>
                    {profile?.ibgeLocalityLabel ?? 'Oficial Regional'}
                  </Text>
                  <Text style={styles.benchmarkValue}>
                    {formatPercent(displayedOfficialLocalRate)}
                  </Text>
                </View>

                <View style={styles.benchmarkDivider} />

                <View style={styles.benchmarkBox}>
                  <Text style={styles.benchmarkLabel}>IPCA Brasil</Text>
                  <Text style={styles.benchmarkValue}>
                    {formatPercent(displayedOfficialNationalRate)}
                  </Text>
                </View>
              </View>

              {monthlyResult ? (
                <View
                  style={[
                    styles.coverageBanner,
                    monthlyResult.coverageRatio < 0.999 &&
                      styles.coverageBannerWarn,
                  ]}
                >
                  {monthlyResult.coverageRatio < 0.999 ? (
                    <AlertTriangle size={14} color={colors.warning} />
                  ) : null}
                  <Text style={styles.coverageText}>
                    {monthlyResult.coverageRatio >= 0.999
                      ? `${monthlyResult.coveredItemsCount} itens ativos • 100% da sua cesta coberta`
                      : `Calculado com ${Math.round(monthlyResult.coverageRatio * 100)}% da sua cesta (${monthlyResult.missingItemsCount} ${monthlyResult.missingItemsCount === 1 ? 'item sem dado' : 'itens sem dado'} neste mês)`}
                  </Text>
                </View>
              ) : null}
            </Card>

            {monthlyResult && monthlyResult.topVillains.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>
                  O que mais pesou no seu bolso
                </Text>
                <View style={styles.impactList}>
                  {monthlyResult.topVillains.map((item) =>
                    renderImpactItem(item, 'villain'),
                  )}
                </View>
              </Card>
            ) : null}

            {monthlyResult && monthlyResult.topReliefs.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>O que aliviou no mês</Text>
                <View style={styles.impactList}>
                  {monthlyResult.topReliefs.map((item) =>
                    renderImpactItem(item, 'relief'),
                  )}
                </View>
              </Card>
            ) : null}

            <Card>
              <Text style={styles.sectionTitle}>Impacto por Grupo</Text>
              <GroupImpactBars groups={monthlyResult?.groupResults ?? []} />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerLeft: {
    flex: 1,
    gap: 4,
  },
  appTitle: {
    ...typography.h1,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  loadingTitle: {
    ...typography.h3,
    marginTop: spacing.xs,
  },
  loadingSubtitle: {
    ...typography.caption,
    textAlign: 'center',
  },
  heroCard: {
    gap: spacing.md - 2,
  },
  heroLabel: {
    ...typography.label,
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  heroValue: {
    ...typography.hero,
  },
  benchmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.sm + 4,
  },
  benchmarkBox: {
    flex: 1,
    gap: 2,
  },
  benchmarkDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
    marginHorizontal: spacing.sm + 2,
  },
  benchmarkLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  benchmarkValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  coverageBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
  },
  coverageBannerWarn: {
    backgroundColor: colors.warningBg,
  },
  coverageText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
  sectionTitle: {
    ...typography.h3,
    marginBottom: spacing.sm + 2,
  },
  impactList: {
    gap: spacing.sm,
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
  },
  impactIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  impactInfo: {
    flex: 1,
    gap: 2,
  },
  impactName: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  impactSub: {
    ...typography.caption,
    fontSize: 12,
  },
  impactNumbers: {
    alignItems: 'flex-end',
    gap: 2,
  },
  impactVar: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  impactPp: {
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
