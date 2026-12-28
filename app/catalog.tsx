import { useRouter } from 'expo-router';
import { Check, Plus, Sparkles } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { IPCA_CATALOG } from '@/data/ipcaCatalog';
import { IPCA_GROUPS, getIpcaGroupById } from '@/data/ipcaGroups';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { CatalogItem, ImportanceLevel, IpcaGroupId } from '@/types/domain';
import { normalizeSearchText, parseBrlInput } from '@/utils/formatters';

export default function CatalogModalScreen() {
  const router = useRouter();
  const basketItems = useAppStore((state) => state.basketItems);
  const toggleCatalogItem = useAppStore((state) => state.toggleCatalogItem);
  const addCustomItem = useAppStore((state) => state.addCustomItem);
  const syncWithIbge = useAppStore((state) => state.syncWithIbge);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<IpcaGroupId | 'all'>(
    'all',
  );
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);

  // Custom item form state
  const [customName, setCustomName] = useState<string>('');
  const [customGroupId, setCustomGroupId] = useState<IpcaGroupId>(1);
  const [customUnit, setCustomUnit] = useState<string>('Unidade');
  const [customSpendText, setCustomSpendText] = useState<string>('100,00');
  const [customLevel, setCustomLevel] = useState<ImportanceLevel>(2);
  const [savingCustom, setSavingCustom] = useState<boolean>(false);

  const activeCatalogIds = useMemo(() => {
    const set = new Set<string>();
    for (const item of basketItems) {
      if (item.isActive && item.catalogItemId) {
        set.add(item.catalogItemId);
      }
    }
    return set;
  }, [basketItems]);

  const filteredItems = useMemo(() => {
    const query = normalizeSearchText(searchQuery);
    return IPCA_CATALOG.filter((item) => {
      if (selectedGroupId !== 'all' && item.groupId !== selectedGroupId) {
        return false;
      }
      if (!query) return true;
      if (normalizeSearchText(item.displayName).includes(query)) return true;
      return item.tags.some((tag) => normalizeSearchText(tag).includes(query));
    });
  }, [searchQuery, selectedGroupId]);

  const handleToggleItem = async (item: CatalogItem) => {
    const wasActive = activeCatalogIds.has(item.id);
    await toggleCatalogItem(item);
    if (!wasActive) {
      // Fetch missing IBGE code in background if needed
      void syncWithIbge(false);
    }
  };

  const handleCreateCustomItem = async () => {
    const trimmedName = customName.trim();
    if (trimmedName.length < 2) {
      Alert.alert('Nome inválido', 'Informe um nome para o item personalizado.');
      return;
    }

    const parsedSpend = parseBrlInput(customSpendText) ?? 100;
    setSavingCustom(true);
    try {
      const created = await addCustomItem({
        displayName: trimmedName,
        groupId: customGroupId,
        unitLabel: customUnit.trim() || 'Unidade',
        monthlySpendBrl: parsedSpend,
        importanceLevel: customLevel,
      });

      setCustomName('');
      setCustomUnit('Unidade');
      setCustomSpendText('100,00');
      setCustomModalOpen(false);
      router.replace(`/item/${created.id}` as never);
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        <Pressable
          onPress={() => setCustomModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Criar item personalizado"
          style={({ pressed }) => [
            styles.customBanner,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.customBannerIcon}>
            <Sparkles size={18} color={colors.primary} />
          </View>
          <View style={styles.customBannerText}>
            <Text style={styles.customBannerTitle}>
              Criar item personalizado
            </Text>
            <Text style={styles.customBannerSub}>
              Não encontrou no IBGE? Crie seu próprio item e lance o preço mês a
              mês.
            </Text>
          </View>
          <Plus size={18} color={colors.primary} />
        </Pressable>

        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Buscar nos 72 itens oficiais do IPCA..."
        />

        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            <Pressable
              onPress={() => setSelectedGroupId('all')}
              style={[
                styles.chip,
                selectedGroupId === 'all' && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedGroupId === 'all' && styles.chipTextActive,
                ]}
              >
                Todos ({IPCA_CATALOG.length})
              </Text>
            </Pressable>
            {IPCA_GROUPS.map((group) => {
              const active = selectedGroupId === group.id;
              return (
                <Pressable
                  key={group.id}
                  onPress={() => setSelectedGroupId(group.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <View
                    style={[styles.dot, { backgroundColor: group.color }]}
                  />
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {group.shortName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const inBasket = activeCatalogIds.has(item.id);
            const group = getIpcaGroupById(item.groupId);
            return (
              <Pressable
                onPress={() => void handleToggleItem(item)}
                style={[styles.itemRow, inBasket && styles.itemRowActive]}
              >
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.displayName}</Text>
                  <View style={styles.itemMetaRow}>
                    <View
                      style={[styles.dot, { backgroundColor: group.color }]}
                    />
                    <Text style={styles.itemMeta}>
                      {group.shortName} • {item.defaultUnit}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.actionPill,
                    inBasket ? styles.actionPillAdded : styles.actionPillAdd,
                  ]}
                >
                  {inBasket ? (
                    <>
                      <Check size={14} color={colors.primary} />
                      <Text style={styles.actionPillTextAdded}>Na cesta</Text>
                    </>
                  ) : (
                    <>
                      <Plus size={14} color={colors.white} />
                      <Text style={styles.actionPillTextAdd}>Adicionar</Text>
                    </>
                  )}
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Nenhum item encontrado para &quot;{searchQuery}&quot;.
            </Text>
          }
        />
      </View>

      <Modal
        visible={customModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCustomModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo item personalizado</Text>
              <Pressable onPress={() => setCustomModalOpen(false)} hitSlop={8}>
                <Text style={styles.modalClose}>Cancelar</Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalHint}>
                Itens personalizados não possuem série no IBGE. Após criar,
                informe o preço pago mês a mês para incluí-lo no cálculo.
              </Text>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Nome do item</Text>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="Ex.: Creche de pet, Whey protein..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Grupo</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {IPCA_GROUPS.map((group) => {
                    const active = customGroupId === group.id;
                    return (
                      <Pressable
                        key={group.id}
                        onPress={() => setCustomGroupId(group.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {group.shortName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.fieldRow}>
                <View style={[styles.field, styles.flex]}>
                  <Text style={styles.fieldLabel}>Unidade</Text>
                  <TextInput
                    value={customUnit}
                    onChangeText={setCustomUnit}
                    placeholder="Ex.: Mensal, kg, Unidade"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={[styles.field, styles.flex]}>
                  <Text style={styles.fieldLabel}>Gasto mensal (R$)</Text>
                  <TextInput
                    value={customSpendText}
                    onChangeText={setCustomSpendText}
                    keyboardType="decimal-pad"
                    placeholder="100,00"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Relevância (modo nível)</Text>
                <View style={styles.levelRow}>
                  {(
                    [
                      { level: 1, label: 'Baixo' },
                      { level: 2, label: 'Médio' },
                      { level: 3, label: 'Alto' },
                    ] as const
                  ).map((opt) => {
                    const active = customLevel === opt.level;
                    return (
                      <Pressable
                        key={opt.level}
                        onPress={() => setCustomLevel(opt.level)}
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

              <Button
                label="Criar item personalizado"
                onPress={() => void handleCreateCustomItem()}
                loading={savingCustom}
                fullWidth
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.sm + 2,
  },
  customBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
    padding: spacing.md - 2,
    gap: spacing.sm + 2,
  },
  customBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBannerText: {
    flex: 1,
    gap: 2,
  },
  customBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  customBannerSub: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.8,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: {
    backgroundColor: colors.primaryLight,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primary,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  listContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  itemRow: {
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
  },
  itemRowActive: {
    borderColor: colors.primary,
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemMeta: {
    ...typography.caption,
    fontSize: 12,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  actionPillAdd: {
    backgroundColor: colors.primary,
  },
  actionPillAdded: {
    backgroundColor: colors.primaryLight,
  },
  actionPillTextAdd: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },
  actionPillTextAdded: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    ...typography.h3,
  },
  modalClose: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  modalBody: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  modalHint: {
    ...typography.caption,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm + 2,
    borderRadius: radius.sm,
  },
  field: {
    gap: 6,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md - 4,
    minHeight: 44,
    fontSize: 15,
    color: colors.textPrimary,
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
});
