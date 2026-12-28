import { useLocalSearchParams, useRouter } from 'expo-router';
import { Info, Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PriceLogModal } from '@/components/domain/PriceLogModal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { getIpcaGroupById } from '@/data/ipcaGroups';
import { buildIbgeVariationKey } from '@/domain/calculator';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { ImportanceLevel, UserPriceLog } from '@/types/domain';
import { formatBrl, formatPercent, parseBrlInput } from '@/utils/formatters';
import {
  formatPeriodShort,
  generatePeriodRange,
  previousPeriod,
} from '@/utils/periods';

const LEVEL_OPTIONS: readonly { level: ImportanceLevel; label: string }[] = [
  { level: 1, label: 'Baixo' },
  { level: 2, label: 'Médio' },
  { level: 3, label: 'Alto' },
];

function getFallbackCurrentPeriod(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}${m}`;
}

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const basketItems = useAppStore((state) => state.basketItems);
  const priceLogs = useAppStore((state) => state.priceLogs);
  const localIbgeMap = useAppStore((state) => state.localIbgeMap);
  const selectedPeriod = useAppStore((state) => state.selectedPeriod);
  const monthlyResult = useAppStore((state) => state.monthlyResult);
  const updateItemWeights = useAppStore((state) => state.updateItemWeights);
  const toggleItemActive = useAppStore((state) => state.toggleItemActive);
  const deleteItem = useAppStore((state) => state.deleteItem);
  const saveUserPriceLog = useAppStore((state) => state.saveUserPriceLog);
  const deleteUserPriceLog = useAppStore((state) => state.deleteUserPriceLog);

  const item = useMemo(
    () => basketItems.find((b) => b.id === id),
    [basketItems, id],
  );

  const [spendText, setSpendText] = useState<string>('');
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [modalPeriod, setModalPeriod] = useState<string>(
    selectedPeriod ?? getFallbackCurrentPeriod(),
  );

  useEffect(() => {
    if (item) {
      setSpendText(item.monthlySpendBrl.toFixed(2).replace('.', ','));
    }
  }, [item?.id, item?.monthlySpendBrl]);

  const itemLogsByPeriod = useMemo(() => {
    const map = new Map<string, UserPriceLog>();
    if (!item) return map;
    for (const log of priceLogs) {
      if (log.basketItemId === item.id) {
        map.set(log.period, log);
      }
    }
    return map;
  }, [item, priceLogs]);

  const historyPeriods = useMemo(() => {
    const end = selectedPeriod ?? getFallbackCurrentPeriod();
    return generatePeriodRange(end, 12).reverse();
  }, [selectedPeriod]);

  if (!item) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <EmptyState
          title="Item não encontrado"
          description="Este item foi removido da sua cesta."
          actionLabel="Voltar"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const group = getIpcaGroupById(item.groupId);
  const currentCalc = monthlyResult?.itemResults.find(
    (r) => r.basketItemId === item.id,
  );
  const shareText =
    currentCalc && currentCalc.normalizedWeight > 0
      ? `${(currentCalc.normalizedWeight * 100).toFixed(1).replace('.', ',')}% da cesta`
      : 'Fora do cálculo atual';

  const handleSaveSpend = async () => {
    const parsed = parseBrlInput(spendText);
    if (parsed === null) {
      Alert.alert('Valor inválido', 'Informe um valor mensal válido em R$.');
      return;
    }
    await updateItemWeights(item.id, { monthlySpendBrl: parsed });
  };

  const handleConfirmDelete = () => {
    Alert.alert(
      'Remover item da cesta',
      `Deseja remover "${item.displayName}" e todos os preços próprios lançados para este item?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () => {
            void deleteItem(item.id).then(() => router.back());
          },
        },
      ],
    );
  };

  const openPriceModalForPeriod = (period: string) => {
    setModalPeriod(period);
    setModalVisible(true);
  };

  const logsCount = itemLogsByPeriod.size;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Card>
            <View style={styles.itemHeader}>
              <View style={styles.itemHeaderLeft}>
                <Text style={styles.itemName}>{item.displayName}</Text>
                <Text style={styles.itemMeta}>
                  {group.name} • {item.unitLabel}
                </Text>
              </View>
              <View style={styles.sharePill}>
                <Text style={styles.sharePillText}>{shareText}</Text>
              </View>
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Peso na sua cesta</Text>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Gasto mensal estimado (R$)</Text>
              <View style={styles.spendRow}>
                <View style={styles.currencyInputBox}>
                  <Text style={styles.currencyPrefix}>R$</Text>
                  <TextInput
                    value={spendText}
                    onChangeText={setSpendText}
                    onBlur={() => void handleSaveSpend()}
                    keyboardType="decimal-pad"
                    placeholder="0,00"
                    placeholderTextColor={colors.textMuted}
                    style={styles.currencyInput}
                  />
                </View>
                <Button
                  label="Salvar"
                  variant="secondary"
                  onPress={() => void handleSaveSpend()}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Nível rápido (modo nível)</Text>
              <View style={styles.levelRow}>
                {LEVEL_OPTIONS.map((opt) => {
                  const active = item.importanceLevel === opt.level;
                  return (
                    <Pressable
                      key={opt.level}
                      onPress={() =>
                        void updateItemWeights(item.id, {
                          importanceLevel: opt.level,
                        })
                      }
                      style={[
                        styles.levelBtn,
                        active && styles.levelBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.levelText,
                          active && styles.levelTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchLabelWrap}>
                <Text style={styles.switchTitle}>Item ativo no cálculo</Text>
                <Text style={styles.switchSub}>
                  Desative para pausar sem perder seu histórico de preços.
                </Text>
              </View>
              <Switch
                value={item.isActive}
                onValueChange={(val) => void toggleItemActive(item.id, val)}
                trackColor={{ false: colors.border, true: colors.primaryLight }}
                thumbColor={item.isActive ? colors.primary : colors.textMuted}
              />
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <View style={styles.priceHeaderRow}>
              <View style={styles.flex}>
                <Text style={styles.sectionTitle}>
                  Meus Preços Pagos (Opcional)
                </Text>
                <Text style={styles.priceExplain}>
                  Quando você informa 2 meses consecutivos, usamos sua variação
                  real no lugar da média do IBGE para este item.
                </Text>
              </View>
            </View>

            {logsCount === 1 ? (
              <View style={styles.hintBox}>
                <Info size={16} color={colors.primary} />
                <Text style={styles.hintText}>
                  Você já lançou 1 mês. Lance também o mês anterior ou próximo
                  mês para ativar a variação pelo seu preço real.
                </Text>
              </View>
            ) : null}

            <Button
              label="Lançar preço pago"
              onPress={() =>
                openPriceModalForPeriod(
                  selectedPeriod ?? getFallbackCurrentPeriod(),
                )
              }
              variant="primary"
              fullWidth
            />

            <View style={styles.tableHeader}>
              <Text style={[styles.colHeader, styles.colPeriod]}>Mês</Text>
              <Text style={[styles.colHeader, styles.colPrice]}>Meu preço</Text>
              <Text style={[styles.colHeader, styles.colVar]}>Seu %</Text>
              <Text style={[styles.colHeader, styles.colVar]}>IBGE</Text>
            </View>

            {historyPeriods.map((period) => {
              const currLog = itemLogsByPeriod.get(period);
              const prevLog = itemLogsByPeriod.get(previousPeriod(period));
              const userVar =
                currLog && prevLog && prevLog.priceBrl > 0
                  ? ((currLog.priceBrl - prevLog.priceBrl) / prevLog.priceBrl) *
                    100
                  : null;
              const ibgeVar =
                !item.isCustom && item.ibgeCode
                  ? localIbgeMap.get(
                      buildIbgeVariationKey(item.ibgeCode, period),
                    ) ?? null
                  : null;
              const usingUserPrice = userVar !== null;

              return (
                <Pressable
                  key={period}
                  onPress={() => openPriceModalForPeriod(period)}
                  style={({ pressed }) => [
                    styles.tableRow,
                    usingUserPrice && styles.tableRowHighlight,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.cellText, styles.colPeriod]}>
                    {formatPeriodShort(period)}
                  </Text>
                  <View style={[styles.colPrice, styles.priceCell]}>
                    {currLog ? (
                      <Text style={styles.priceVal}>
                        {formatBrl(currLog.priceBrl)}
                      </Text>
                    ) : (
                      <View style={styles.addPriceMini}>
                        <Plus size={12} color={colors.primary} />
                        <Text style={styles.addPriceMiniText}>Lançar</Text>
                      </View>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.cellNum,
                      styles.colVar,
                      usingUserPrice && styles.cellNumPrimary,
                    ]}
                  >
                    {formatPercent(userVar)}
                  </Text>
                  <Text style={[styles.cellNum, styles.colVar]}>
                    {item.isCustom ? '—' : formatPercent(ibgeVar)}
                  </Text>
                </Pressable>
              );
            })}
          </Card>

          <Pressable
            onPress={handleConfirmDelete}
            accessibilityRole="button"
            accessibilityLabel="Remover item da cesta"
            style={styles.removeBtn}
          >
            <Trash2 size={16} color={colors.inflationUp} />
            <Text style={styles.removeText}>Remover item da cesta</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <PriceLogModal
        visible={modalVisible}
        itemName={item.displayName}
        unitLabel={item.unitLabel}
        initialPeriod={modalPeriod}
        existingLog={itemLogsByPeriod.get(modalPeriod) ?? null}
        onClose={() => setModalVisible(false)}
        onSave={async ({ period, priceBrl, note }) => {
          await saveUserPriceLog({
            basketItemId: item.id,
            period,
            priceBrl,
            note,
          });
        }}
        onDelete={async (logId) => {
          await deleteUserPriceLog(logId);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    ...typography.h2,
  },
  itemMeta: {
    ...typography.caption,
  },
  sharePill: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 4,
  },
  sharePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  sectionCard: {
    gap: spacing.md - 2,
  },
  sectionTitle: {
    ...typography.h3,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  spendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  currencyInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 4,
    minHeight: 48,
    gap: spacing.sm,
  },
  currencyPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  currencyInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  levelRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  levelBtn: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  levelBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  levelText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  levelTextActive: {
    color: colors.white,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  switchLabelWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  switchSub: {
    ...typography.caption,
    fontSize: 12,
  },
  priceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceExplain: {
    ...typography.caption,
    marginTop: 4,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.sm,
    padding: spacing.sm + 2,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: colors.primary,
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
    width: 70,
  },
  colPrice: {
    flex: 1,
  },
  colVar: {
    width: 64,
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  tableRowHighlight: {
    backgroundColor: '#F8FAFF',
  },
  pressed: {
    opacity: 0.75,
  },
  cellText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  priceCell: {
    justifyContent: 'center',
  },
  priceVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  addPriceMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  addPriceMiniText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  cellNum: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  cellNumPrimary: {
    color: colors.primary,
    fontWeight: '700',
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  removeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.inflationUp,
  },
});
