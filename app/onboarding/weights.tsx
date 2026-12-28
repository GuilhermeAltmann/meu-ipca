import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { getCatalogItemById } from '@/data/ipcaCatalog';
import { getIpcaGroupById } from '@/data/ipcaGroups';
import type { UpsertBasketItemInput } from '@/db/repositories/basketRepository';
import {
  useAppStore,
  type OnboardingItemWeightDraft,
} from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { CatalogItem, ImportanceLevel, WeightMode } from '@/types/domain';
import { formatBrl, parseBrlInput } from '@/utils/formatters';

const LEVEL_OPTIONS: readonly {
  level: ImportanceLevel;
  label: string;
  weight: number;
}[] = [
  { level: 1, label: 'Baixo', weight: 1 },
  { level: 2, label: 'Médio', weight: 2 },
  { level: 3, label: 'Alto', weight: 4 },
];

const LEVEL_WEIGHT_MAP: Record<ImportanceLevel, number> = {
  1: 1,
  2: 2,
  3: 4,
};

export default function OnboardingWeightsScreen() {
  const router = useRouter();
  const draft = useAppStore((state) => state.onboardingDraft);
  const saveOnboarding = useAppStore((state) => state.saveOnboarding);
  const syncWithIbge = useAppStore((state) => state.syncWithIbge);
  const resetOnboardingDraft = useAppStore(
    (state) => state.resetOnboardingDraft,
  );

  const selectedItems = useMemo<CatalogItem[]>(() => {
    return draft.selectedCatalogIds
      .map((id) => getCatalogItemById(id))
      .filter((item): item is CatalogItem => item !== undefined);
  }, [draft.selectedCatalogIds]);

  const [weightMode, setWeightMode] = useState<WeightMode>(draft.weightMode);
  const [weightsById, setWeightsById] = useState<
    Record<string, OnboardingItemWeightDraft>
  >(() => {
    const initial: Record<string, OnboardingItemWeightDraft> = {};
    for (const item of selectedItems) {
      initial[item.id] = draft.weightsByItemId[item.id] ?? {
        monthlySpendBrl: 150,
        importanceLevel: 2,
      };
    }
    return initial;
  });

  const [spendInputs, setSpendInputs] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of selectedItems) {
      const value = draft.weightsByItemId[item.id]?.monthlySpendBrl ?? 150;
      initial[item.id] = String(value).replace('.', ',');
    }
    return initial;
  });

  const [isSaving, setIsSaving] = useState<boolean>(false);

  const totalRawWeight = useMemo(() => {
    return selectedItems.reduce((sum, item) => {
      const entry = weightsById[item.id];
      if (!entry) return sum;
      return (
        sum +
        (weightMode === 'currency'
          ? Math.max(0, entry.monthlySpendBrl)
          : LEVEL_WEIGHT_MAP[entry.importanceLevel])
      );
    }, 0);
  }, [selectedItems, weightMode, weightsById]);

  const handleSpendChange = (itemId: string, text: string) => {
    setSpendInputs((prev) => ({ ...prev, [itemId]: text }));
    const parsed = parseBrlInput(text);
    setWeightsById((prev) => ({
      ...prev,
      [itemId]: {
        monthlySpendBrl: parsed ?? 0,
        importanceLevel: prev[itemId]?.importanceLevel ?? 2,
      },
    }));
  };

  const handleLevelChange = (itemId: string, level: ImportanceLevel) => {
    setWeightsById((prev) => ({
      ...prev,
      [itemId]: {
        monthlySpendBrl: prev[itemId]?.monthlySpendBrl ?? 150,
        importanceLevel: level,
      },
    }));
  };

  const handleFinish = async () => {
    if (selectedItems.length === 0 || isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      const basketItems: UpsertBasketItemInput[] = selectedItems.map((item) => {
        const weight = weightsById[item.id] ?? {
          monthlySpendBrl: 150,
          importanceLevel: 2 as ImportanceLevel,
        };
        return {
          id: item.id,
          catalogItemId: item.id,
          ibgeCode: item.ibgeCode,
          displayName: item.displayName,
          groupId: item.groupId,
          unitLabel: item.defaultUnit,
          isCustom: false,
          isActive: true,
          monthlySpendBrl: weight.monthlySpendBrl,
          importanceLevel: weight.importanceLevel,
        };
      });

      await saveOnboarding({
        ufSigla: draft.ufSigla,
        ufNome: draft.ufNome,
        cityIbgeCode: draft.cityIbgeCode,
        cityName: draft.cityName,
        items: basketItems,
        weightMode,
      });

      resetOnboardingDraft();
      // Trigger IBGE sync in background so offline users enter Dashboard immediately
      void syncWithIbge(true);
      router.replace('/(tabs)' as never);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.container}>
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Voltar para seleção de itens"
              style={styles.backButton}
            >
              <ArrowLeft size={20} color={colors.textPrimary} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.stepLabel}>Passo 3 de 3</Text>
              <Text style={styles.title}>Defina o peso de cada item</Text>
            </View>
          </View>

          <View style={styles.segmented}>
            <Pressable
              onPress={() => setWeightMode('currency')}
              style={[
                styles.segmentButton,
                weightMode === 'currency' && styles.segmentButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  weightMode === 'currency' && styles.segmentTextActive,
                ]}
              >
                Valor mensal (R$)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setWeightMode('level')}
              style={[
                styles.segmentButton,
                weightMode === 'level' && styles.segmentButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  weightMode === 'level' && styles.segmentTextActive,
                ]}
              >
                Nível rápido
              </Text>
            </Pressable>
          </View>

          <View style={styles.summaryBar}>
            <Text style={styles.summaryText}>
              {weightMode === 'currency'
                ? `Total mensal estimado: ${formatBrl(totalRawWeight)}`
                : 'Baixo (1x) • Médio (2x) • Alto (4x)'}
            </Text>
          </View>

          <FlatList
            data={selectedItems}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const entry = weightsById[item.id] ?? {
                monthlySpendBrl: 150,
                importanceLevel: 2 as ImportanceLevel,
              };
              const rawWeight =
                weightMode === 'currency'
                  ? Math.max(0, entry.monthlySpendBrl)
                  : LEVEL_WEIGHT_MAP[entry.importanceLevel];
              const sharePercent =
                totalRawWeight > 0 ? (rawWeight / totalRawWeight) * 100 : 0;
              const group = getIpcaGroupById(item.groupId);

              return (
                <View style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemTitleWrap}>
                      <Text style={styles.itemName}>{item.displayName}</Text>
                      <Text style={styles.itemGroup}>{group.shortName}</Text>
                    </View>
                    <Text style={styles.shareText}>
                      {sharePercent.toFixed(1).replace('.', ',')}%
                    </Text>
                  </View>

                  {weightMode === 'currency' ? (
                    <View style={styles.currencyInputRow}>
                      <Text style={styles.currencyPrefix}>R$</Text>
                      <TextInput
                        value={spendInputs[item.id] ?? ''}
                        onChangeText={(text) => handleSpendChange(item.id, text)}
                        keyboardType="decimal-pad"
                        placeholder="0,00"
                        placeholderTextColor={colors.textMuted}
                        accessibilityLabel={`Gasto mensal com ${item.displayName}`}
                        style={styles.currencyInput}
                      />
                      <Text style={styles.currencySuffix}>/mês</Text>
                    </View>
                  ) : (
                    <View style={styles.levelRow}>
                      {LEVEL_OPTIONS.map((opt) => {
                        const active = entry.importanceLevel === opt.level;
                        return (
                          <Pressable
                            key={opt.level}
                            onPress={() => handleLevelChange(item.id, opt.level)}
                            style={[
                              styles.levelButton,
                              active && styles.levelButtonActive,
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
                  )}
                </View>
              );
            }}
          />

          <View style={styles.footer}>
            <Button
              label="Concluir e calcular meu IPCA"
              onPress={() => void handleFinish()}
              loading={isSaving}
              disabled={selectedItems.length === 0}
              fullWidth
            />
          </View>
        </View>
      </KeyboardAvoidingView>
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
  container: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm + 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  stepLabel: {
    ...typography.label,
    color: colors.primary,
  },
  title: {
    ...typography.h2,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: colors.surface,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.primary,
  },
  summaryBar: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md - 4,
    paddingVertical: spacing.sm,
  },
  summaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  itemCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md - 2,
    gap: spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemTitleWrap: {
    flex: 1,
  },
  itemName: {
    ...typography.bodyBold,
  },
  itemGroup: {
    ...typography.caption,
    fontSize: 12,
  },
  shareText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  currencyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md - 4,
    minHeight: 44,
    gap: spacing.sm,
  },
  currencyPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  currencyInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: spacing.xs,
  },
  currencySuffix: {
    fontSize: 13,
    color: colors.textMuted,
  },
  levelRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  levelButton: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  levelButtonActive: {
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
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
});
