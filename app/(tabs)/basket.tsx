import { useRouter } from 'expo-router';
import { Plus, ShoppingBasket } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BasketItemRow } from '@/components/domain/BasketItemRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { IPCA_GROUPS, getIpcaGroupById } from '@/data/ipcaGroups';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type {
  BasketItem,
  IpcaGroupId,
  ItemCalculationResult,
} from '@/types/domain';
import { formatBrl, normalizeSearchText } from '@/utils/formatters';

interface BasketSection {
  groupId: IpcaGroupId;
  title: string;
  color: string;
  sharePercent: number;
  data: BasketItem[];
}

export default function BasketScreen() {
  const router = useRouter();
  const profile = useAppStore((state) => state.profile);
  const basketItems = useAppStore((state) => state.basketItems);
  const monthlyResult = useAppStore((state) => state.monthlyResult);
  const setWeightMode = useAppStore((state) => state.setWeightMode);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<IpcaGroupId | 'all'>(
    'all',
  );

  const weightMode = profile?.weightMode ?? 'currency';
  const activeItems = useMemo(
    () => basketItems.filter((item) => item.isActive),
    [basketItems],
  );

  const totalMonthlySpend = useMemo(
    () =>
      activeItems.reduce(
        (sum, item) => sum + Math.max(0, item.monthlySpendBrl),
        0,
      ),
    [activeItems],
  );

  const calcByItemId = useMemo(() => {
    const map = new Map<string, ItemCalculationResult>();
    for (const res of monthlyResult?.itemResults ?? []) {
      map.set(res.basketItemId, res);
    }
    return map;
  }, [monthlyResult]);

  const sections = useMemo<BasketSection[]>(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    const filtered = basketItems.filter((item) => {
      if (selectedGroupId !== 'all' && item.groupId !== selectedGroupId) {
        return false;
      }
      if (!normalizedQuery) return true;
      return normalizeSearchText(item.displayName).includes(normalizedQuery);
    });

    const byGroup = new Map<IpcaGroupId, BasketItem[]>();
    for (const item of filtered) {
      const list = byGroup.get(item.groupId) ?? [];
      list.push(item);
      byGroup.set(item.groupId, list);
    }

    const result: BasketSection[] = [];
    for (const group of IPCA_GROUPS) {
      const items = byGroup.get(group.id);
      if (!items || items.length === 0) continue;

      const groupShare = items.reduce(
        (sum, item) => sum + (calcByItemId.get(item.id)?.normalizedWeight ?? 0),
        0,
      );

      result.push({
        groupId: group.id,
        title: group.name,
        color: group.color,
        sharePercent: groupShare * 100,
        data: items,
      });
    }

    return result;
  }, [basketItems, calcByItemId, searchQuery, selectedGroupId]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>
              Minha Cesta ({activeItems.length})
            </Text>
            <Text style={styles.subtitle}>
              {weightMode === 'currency'
                ? `Total mensal estimado: ${formatBrl(totalMonthlySpend)}`
                : 'Ponderação por nível (Baixo 1x • Médio 2x • Alto 4x)'}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/catalog' as never)}
            accessibilityRole="button"
            accessibilityLabel="Adicionar item à cesta"
            style={({ pressed }) => [
              styles.addButton,
              pressed && styles.pressed,
            ]}
          >
            <Plus size={16} color={colors.white} />
            <Text style={styles.addButtonText}>Item</Text>
          </Pressable>
        </View>

        <View style={styles.segmented}>
          <Pressable
            onPress={() => void setWeightMode('currency')}
            style={[
              styles.segmentBtn,
              weightMode === 'currency' && styles.segmentBtnActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                weightMode === 'currency' && styles.segmentTextActive,
              ]}
            >
              R$/mês
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void setWeightMode('level')}
            style={[
              styles.segmentBtn,
              weightMode === 'level' && styles.segmentBtnActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                weightMode === 'level' && styles.segmentTextActive,
              ]}
            >
              Baixo / Médio / Alto
            </Text>
          </Pressable>
        </View>

        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Buscar na minha cesta..."
          accessibilityLabel="Buscar na minha cesta"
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
                Todos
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

        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.listContent}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <View
                  style={[styles.dot, { backgroundColor: section.color }]}
                />
                <Text style={styles.sectionTitle}>
                  {section.title.toUpperCase()}
                </Text>
              </View>
              {section.sharePercent > 0 ? (
                <Text style={styles.sectionShare}>
                  {section.sharePercent.toFixed(1).replace('.', ',')}% da cesta
                </Text>
              ) : null}
            </View>
          )}
          renderItem={({ item }) => (
            <BasketItemRow
              item={item}
              calcResult={calcByItemId.get(item.id)}
              weightMode={weightMode}
              onPress={() => router.push(`/item/${item.id}` as never)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<ShoppingBasket size={38} color={colors.primary} />}
              title={
                basketItems.length === 0
                  ? 'Nenhum item na cesta'
                  : 'Nenhum item encontrado'
              }
              description={
                basketItems.length === 0
                  ? 'Toque em "+ Item" para escolher entre os 72 itens do IPCA ou criar um item personalizado.'
                  : 'Tente outro termo de busca ou limpe o filtro de grupo.'
              }
              actionLabel={
                basketItems.length === 0 ? 'Abrir catálogo' : undefined
              }
              onAction={
                basketItems.length === 0
                  ? () => router.push('/catalog' as never)
                  : undefined
              }
            />
          }
        />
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
    paddingTop: spacing.md,
    gap: spacing.sm + 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.h1,
    fontSize: 22,
  },
  subtitle: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
  },
  addButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.surface,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.primary,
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
    paddingBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: spacing.xs + 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  sectionShare: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
});
