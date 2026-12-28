import { useRouter } from 'expo-router';
import { Check, ChevronDown, Info, MapPin } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SearchInput } from '@/components/ui/SearchInput';
import { BRAZIL_STATES, getBrazilStateBySigla } from '@/data/brazilStates';
import { resolveIpcaLocality } from '@/domain/localityResolver';
import { ensureMunicipalitiesForUf } from '@/services/syncService';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { BrazilState, Municipality } from '@/types/domain';
import { normalizeSearchText } from '@/utils/formatters';

export default function OnboardingLocationScreen() {
  const router = useRouter();
  const draft = useAppStore((state) => state.onboardingDraft);
  const setOnboardingDraft = useAppStore((state) => state.setOnboardingDraft);

  const [selectedUf, setSelectedUf] = useState<string>(draft.ufSigla || 'SP');
  const [selectedCityCode, setSelectedCityCode] = useState<string>(
    draft.cityIbgeCode || '3550308',
  );
  const [selectedCityName, setSelectedCityName] = useState<string>(
    draft.cityName || 'São Paulo',
  );

  const [cities, setCities] = useState<Municipality[]>([]);
  const [loadingCities, setLoadingCities] = useState<boolean>(true);
  const [usedOfflineFallback, setUsedOfflineFallback] =
    useState<boolean>(false);
  const [cityQuery, setCityQuery] = useState<string>('');
  const [ufModalVisible, setUfModalVisible] = useState<boolean>(false);

  const currentState = useMemo(
    () => getBrazilStateBySigla(selectedUf) ?? BRAZIL_STATES[0]!,
    [selectedUf],
  );

  useEffect(() => {
    let active = true;
    setLoadingCities(true);

    void ensureMunicipalitiesForUf(selectedUf).then((result) => {
      if (!active) return;
      setCities(result.cities);
      setUsedOfflineFallback(result.usedOfflineFallback);
      setLoadingCities(false);

      const hasCurrent = result.cities.some(
        (c) => c.ibgeCode === selectedCityCode,
      );
      if (!hasCurrent) {
        const stateInfo = getBrazilStateBySigla(selectedUf);
        if (stateInfo) {
          setSelectedCityCode(stateInfo.capitalIbgeCode);
          setSelectedCityName(stateInfo.capitalName);
        } else if (result.cities[0]) {
          setSelectedCityCode(result.cities[0].ibgeCode);
          setSelectedCityName(result.cities[0].name);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [selectedUf]);

  const filteredCities = useMemo(() => {
    const normalized = normalizeSearchText(cityQuery);
    if (!normalized) {
      return cities.slice(0, 60);
    }
    return cities
      .filter((city) => city.nameNormalized.includes(normalized))
      .slice(0, 60);
  }, [cities, cityQuery]);

  const resolvedLocality = useMemo(
    () => resolveIpcaLocality(currentState.sigla, selectedCityCode, false),
    [currentState.sigla, selectedCityCode],
  );

  const handleSelectUf = (state: BrazilState) => {
    setSelectedUf(state.sigla);
    setSelectedCityCode(state.capitalIbgeCode);
    setSelectedCityName(state.capitalName);
    setCityQuery('');
    setUfModalVisible(false);
  };

  const handleSelectCity = (city: Municipality) => {
    setSelectedCityCode(city.ibgeCode);
    setSelectedCityName(city.name);
  };

  const handleContinue = () => {
    setOnboardingDraft({
      ufSigla: currentState.sigla,
      ufNome: currentState.nome,
      cityIbgeCode: selectedCityCode,
      cityName: selectedCityName,
    });
    router.push('/onboarding/basket' as never);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.stepLabel}>Passo 1 de 3</Text>
          <Text style={styles.title}>Monte o seu próprio IPCA</Text>
          <Text style={styles.subtitle}>
            A inflação oficial usa uma cesta média do Brasil. Vamos medir o
            impacto real no seu bolso, na sua cidade.
          </Text>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Estado (UF)</Text>
          <Pressable
            onPress={() => setUfModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Selecionar estado"
            style={styles.ufSelector}
          >
            <View style={styles.ufSelectorLeft}>
              <MapPin size={18} color={colors.primary} />
              <Text style={styles.ufSelectorText}>
                {currentState.nome} ({currentState.sigla})
              </Text>
            </View>
            <ChevronDown size={18} color={colors.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.citySection}>
          <Text style={styles.fieldLabel}>
            Cidade ({selectedCityName})
          </Text>
          <SearchInput
            value={cityQuery}
            onChangeText={setCityQuery}
            placeholder="Buscar cidade..."
            accessibilityLabel="Buscar cidade"
          />

          {usedOfflineFallback ? (
            <Text style={styles.offlineHint}>
              Modo offline: exibindo principais cidades de {currentState.sigla}.
            </Text>
          ) : null}

          <View style={styles.cityListWrapper}>
            {loadingCities ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingText}>Carregando cidades...</Text>
              </View>
            ) : (
              <FlatList
                data={filteredCities}
                keyExtractor={(item) => item.ibgeCode}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => {
                  const isSelected = item.ibgeCode === selectedCityCode;
                  return (
                    <Pressable
                      onPress={() => handleSelectCity(item)}
                      style={[
                        styles.cityRow,
                        isSelected && styles.cityRowSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.cityRowText,
                          isSelected && styles.cityRowTextSelected,
                        ]}
                      >
                        {item.name}
                      </Text>
                      {isSelected ? (
                        <Check size={18} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                }}
                ListEmptyComponent={
                  <Text style={styles.emptyCityText}>
                    Nenhuma cidade encontrada para &quot;{cityQuery}&quot;.
                  </Text>
                }
              />
            )}
          </View>
        </View>

        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Info size={18} color={colors.primary} />
            <View style={styles.infoTextWrap}>
              <Text style={styles.infoTitle}>
                Referência IBGE: {resolvedLocality.label}
              </Text>
              <Text style={styles.infoBody}>
                {resolvedLocality.explanationText}
              </Text>
            </View>
          </View>
        </Card>

        <View style={styles.footer}>
          <Button
            label="Continuar"
            onPress={handleContinue}
            fullWidth
            disabled={!selectedCityCode}
          />
        </View>
      </View>

      <Modal
        visible={ufModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setUfModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione o Estado (UF)</Text>
              <Pressable onPress={() => setUfModalVisible(false)} hitSlop={8}>
                <Text style={styles.modalClose}>Fechar</Text>
              </Pressable>
            </View>
            <FlatList
              data={BRAZIL_STATES}
              keyExtractor={(item) => item.sigla}
              renderItem={({ item }) => {
                const isSelected = item.sigla === currentState.sigla;
                return (
                  <Pressable
                    onPress={() => handleSelectUf(item)}
                    style={[
                      styles.cityRow,
                      isSelected && styles.cityRowSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.cityRowText,
                        isSelected && styles.cityRowTextSelected,
                      ]}
                    >
                      {item.nome} ({item.sigla})
                    </Text>
                    {isSelected ? (
                      <Check size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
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
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
  },
  stepLabel: {
    ...typography.label,
    color: colors.primary,
  },
  title: {
    ...typography.h1,
  },
  subtitle: {
    ...typography.caption,
  },
  fieldGroup: {
    gap: spacing.xs + 2,
  },
  fieldLabel: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  ufSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  ufSelectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ufSelectorText: {
    ...typography.bodyBold,
  },
  citySection: {
    flex: 1,
    gap: spacing.sm,
  },
  offlineHint: {
    fontSize: 12,
    color: colors.warning,
  },
  cityListWrapper: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  loadingText: {
    ...typography.caption,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  cityRowSelected: {
    backgroundColor: colors.primaryLight,
  },
  cityRowText: {
    ...typography.body,
  },
  cityRowTextSelected: {
    fontWeight: '700',
    color: colors.primary,
  },
  emptyCityText: {
    ...typography.caption,
    textAlign: 'center',
    padding: spacing.lg,
  },
  infoCard: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primaryLight,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  infoTextWrap: {
    flex: 1,
    gap: 2,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  infoBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textPrimary,
  },
  footer: {
    paddingTop: spacing.xs,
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
    maxHeight: '75%',
    paddingBottom: spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    ...typography.h3,
  },
  modalClose: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
});
