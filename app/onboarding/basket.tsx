import { useRouter } from 'expo-router';
import { ArrowLeft, Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { IPCA_CATALOG } from '@/data/ipcaCatalog';
import { IPCA_GROUPS, getIpcaGroupById } from '@/data/ipcaGroups';
import {
  STARTER_PROFILES,
  getItemIdsForStarterProfiles,
} from '@/data/starterProfiles';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { IpcaGroupId, StarterProfile, StarterProfileId } from '@/types/domain';
import { normalizeSearchText } from '@/utils/formatters';

export default function OnboardingBasketScreen() {
  const router = useRouter();
  const draft = useAppStore((state) => state.onboardingDraft);
  const setOnboardingDraft = useAppStore((state) => state.setOnboardingDraft);

  const [selectedProfileIds, setSelectedProfileIds] = useState<
    StarterProfileId[]
  >(
    draft.selectedProfileIds.length > 0
      ? draft.selectedProfileIds
      : ['essencial'],
  );

  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(() => {
    if (draft.selectedCatalogIds.length > 0) {
      return new Set(draft.selectedCatalogIds);
    }
    return new Set(
      getItemIdsForStarterProfiles(
        draft.selectedProfileIds.length > 0
          ? draft.selectedProfileIds
          : ['essencial'],
      ),
    );
  });

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<IpcaGroupId | 'all'>(
    'all',
  );

  const filteredCatalog = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    return IPCA_CATALOG.filter((item) => {
      if (selectedGroupId !== 'all' && item.groupId !== selectedGroupId) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const inName = normalizeSearchText(item.displayName).includes(
        normalizedQuery,
      );
      if (inName) return true;
      return item.tags.some((tag) =>
        normalizeSearchText(tag).includes(normalizedQuery),
      );
    });
  }, [searchQuery, selectedGroupId]);

  const handleToggleProfile = (profile: StarterProfile) => {
    const isSelected = selectedProfileIds.includes(profile.id);
    const nextProfiles = isSelected
      ? selectedProfileIds.filter((id) => id !== profile.id)
      : [...selectedProfileIds, profile.id];

    setSelectedProfileIds(nextProfiles);
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (isSelected) {
        for (const itemId of profile.itemIds) {
          next.delete(itemId);
        }
      } else {
        for (const itemId of profile.itemIds) {
          next.add(itemId);
        }
      }
      return next;
    });
  };

  const handleToggleItem = (itemId: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const handleContinue = () => {
    setOnboardingDraft({
      selectedProfileIds,
      selectedCatalogIds: Array.from(selectedItemIds),
    });
    router.push('/onboarding/weights' as never);
  };

  const selectedCount = selectedItemIds.size;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Voltar para seleção de cidade"
            style={styles.backButton}
          >
            <ArrowLeft size={20} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.stepLabel}>Passo 2 de 3</Text>
            <Text style={styles.title}>Escolha os itens do seu dia a dia</Text>
          </View>
        </View>

        <View style={styles.profilesBlock}>
          <Text style={styles.sectionTitle}>Perfis rápidos</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {STARTER_PROFILES.map((profile) => {
              const active = selectedProfileIds.includes(profile.id);
              return (
                <Pressable
                  key={profile.id}
                  onPress={() => handleToggleProfile(profile)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {profile.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Buscar entre os 72 itens (ex.: café, aluguel, gasolina)..."
          accessibilityLabel="Buscar itens do catálogo IPCA"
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
                styles.groupChip,
                selectedGroupId === 'all' && styles.groupChipActive,
              ]}
            >
              <Text
                style={[
                  styles.groupChipText,
                  selectedGroupId === 'all' && styles.groupChipTextActive,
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
                  style={[styles.groupChip, active && styles.groupChipActive]}
                >
                  <View
                    style={[
                      styles.groupDot,
                      { backgroundColor: group.color },
                    ]}
                  />
                  <Text
                    style={[
                      styles.groupChipText,
                      active && styles.groupChipTextActive,
                    ]}
                  >
                    {group.shortName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <FlatList
          data={filteredCatalog}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const checked = selectedItemIds.has(item.id);
            const group = getIpcaGroupById(item.groupId);
            return (
              <Pressable
                onPress={() => handleToggleItem(item.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                style={[styles.itemRow, checked && styles.itemRowChecked]}
              >
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.displayName}</Text>
                  <View style={styles.itemMetaRow}>
                    <View
                      style={[
                        styles.groupDot,
                        { backgroundColor: group.color },
                      ]}
                    />
                    <Text style={styles.itemMeta}>
                      {group.shortName} • {item.defaultUnit}
                    </Text>
                  </View>
                </View>
                <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                  {checked ? <Check size={15} color={colors.white} /> : null}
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

        <View style={styles.footer}>
          <Text style={styles.footerCount}>
            {selectedCount === 1
              ? '1 item selecionado'
              : `${selectedCount} itens selecionados`}
          </Text>
          <Button
            label="Definir pesos →"
            onPress={handleContinue}
            disabled={selectedCount < 1}
            fullWidth
          />
        </View>
      </View>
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
  profilesBlock: {
    gap: spacing.xs,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  chipTextActive: {
    color: colors.white,
  },
  groupChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
  },
  groupChipActive: {
    backgroundColor: colors.primaryLight,
  },
  groupChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  groupChipTextActive: {
    color: colors.primary,
  },
  groupDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  listContent: {
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    gap: spacing.sm,
  },
  itemRowChecked: {
    borderColor: colors.primary,
    backgroundColor: '#F8FAFF',
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    ...typography.bodyBold,
    fontSize: 15,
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
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkboxChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  footerCount: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
