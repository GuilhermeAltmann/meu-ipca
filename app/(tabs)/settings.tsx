import * as DocumentPicker from 'expo-document-picker';
import {
  Check,
  Database,
  Download,
  Info,
  MapPin,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SearchInput } from '@/components/ui/SearchInput';
import { BRAZIL_STATES, getBrazilStateBySigla } from '@/data/brazilStates';
import { resolveIpcaLocality } from '@/domain/localityResolver';
import {
  BackupValidationError,
  exportBackupToFile,
  importBackupFromJson,
  readBackupFileUri,
} from '@/services/backupService';
import { ensureMunicipalitiesForUf } from '@/services/syncService';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { BrazilState, Municipality } from '@/types/domain';
import { normalizeSearchText } from '@/utils/formatters';
import { formatPeriodLong } from '@/utils/periods';

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Nunca sincronizado';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function SettingsScreen() {
  const profile = useAppStore((state) => state.profile);
  const isSyncing = useAppStore((state) => state.isSyncing);
  const lastSyncedAt = useAppStore((state) => state.lastSyncedAt);
  const availablePeriods = useAppStore((state) => state.availablePeriods);
  const updateLocation = useAppStore((state) => state.updateLocation);
  const setWeightMode = useAppStore((state) => state.setWeightMode);
  const syncWithIbge = useAppStore((state) => state.syncWithIbge);
  const clearCachedIbgeData = useAppStore((state) => state.clearCachedIbgeData);
  const hydrateApp = useAppStore((state) => state.hydrateApp);

  const [locationModalVisible, setLocationModalVisible] =
    useState<boolean>(false);
  const [modalStep, setModalStep] = useState<'uf' | 'city'>('uf');
  const [draftUf, setDraftUf] = useState<string>(profile?.ufSigla ?? 'SP');
  const [cities, setCities] = useState<Municipality[]>([]);
  const [loadingCities, setLoadingCities] = useState<boolean>(false);
  const [cityQuery, setCityQuery] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);

  const latestCachedPeriod =
    availablePeriods[availablePeriods.length - 1] ?? null;

  const resolvedLocality = useMemo(() => {
    if (!profile) return null;
    return resolveIpcaLocality(
      profile.ufSigla,
      profile.cityIbgeCode,
      profile.preferNationalFallback,
    );
  }, [profile]);

  useEffect(() => {
    if (!locationModalVisible || modalStep !== 'city') return;
    let active = true;
    setLoadingCities(true);
    void ensureMunicipalitiesForUf(draftUf).then((res) => {
      if (!active) return;
      setCities(res.cities);
      setLoadingCities(false);
    });
    return () => {
      active = false;
    };
  }, [locationModalVisible, modalStep, draftUf]);

  const filteredCities = useMemo(() => {
    const query = normalizeSearchText(cityQuery);
    if (!query) return cities.slice(0, 60);
    return cities
      .filter((c) => c.nameNormalized.includes(query))
      .slice(0, 60);
  }, [cities, cityQuery]);

  const handleToggleNationalOverride = async (preferNational: boolean) => {
    if (!profile) return;
    await updateLocation(
      profile.ufSigla,
      profile.ufNome,
      profile.cityIbgeCode,
      profile.cityName,
      preferNational,
    );
    void syncWithIbge(true);
  };

  const handlePickUf = (state: BrazilState) => {
    setDraftUf(state.sigla);
    setCityQuery('');
    setModalStep('city');
  };

  const handlePickCity = async (city: Municipality) => {
    const state = getBrazilStateBySigla(draftUf);
    if (!state) return;
    setLocationModalVisible(false);
    await updateLocation(
      state.sigla,
      state.nome,
      city.ibgeCode,
      city.name,
      profile?.preferNationalFallback ?? false,
    );
    void syncWithIbge(true);
  };

  const handleClearCache = () => {
    Alert.alert(
      'Limpar cache do IBGE',
      'Isso apaga apenas as variações oficiais baixadas do IBGE (sua cesta e seus preços próprios serão mantidos). Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpar cache',
          style: 'destructive',
          onPress: () => {
            void clearCachedIbgeData();
          },
        },
      ],
    );
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const result = await exportBackupToFile();
      if (!result.shared) {
        Alert.alert(
          'Backup gerado',
          `Arquivo salvo em: ${result.uri}`,
        );
      }
    } catch {
      Alert.alert(
        'Erro ao exportar',
        'Não foi possível gerar o arquivo de backup JSON.',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImportBackup = async () => {
    setImporting(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (picked.canceled || !picked.assets || picked.assets.length === 0) {
        return;
      }

      const asset = picked.assets[0];
      if (!asset?.uri) return;

      const content = await readBackupFileUri(asset.uri);
      const restored = await importBackupFromJson(content);
      await hydrateApp();
      void syncWithIbge(false);

      Alert.alert(
        'Backup restaurado',
        `Foram restaurados ${restored.basketItems.length} itens e ${restored.priceLogs.length} registros de preços próprios.`,
      );
    } catch (error) {
      const message =
        error instanceof BackupValidationError
          ? error.message
          : 'Não foi possível importar o arquivo selecionado.';
      Alert.alert('Erro na importação', message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.screenTitle}>Ajustes</Text>

        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <MapPin size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Localização e Referência IBGE</Text>
          </View>

          <View style={styles.infoBlock}>
            <Text style={styles.cityLabel}>
              {profile ? `${profile.cityName}, ${profile.ufSigla}` : 'Não definida'}
            </Text>
            {resolvedLocality ? (
              <Text style={styles.captionText}>
                {resolvedLocality.explanationText}
              </Text>
            ) : null}
          </View>

          <Button
            label="Alterar Estado / Cidade"
            variant="outline"
            onPress={() => {
              setDraftUf(profile?.ufSigla ?? 'SP');
              setModalStep('uf');
              setLocationModalVisible(true);
            }}
            fullWidth
          />

          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={styles.switchTitle}>Usar sempre média Brasil (N1)</Text>
              <Text style={styles.captionText}>
                Ignora a série regional e compara sempre com o IPCA nacional.
              </Text>
            </View>
            <Switch
              value={profile?.preferNationalFallback ?? false}
              onValueChange={(val) => void handleToggleNationalOverride(val)}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={
                profile?.preferNationalFallback
                  ? colors.primary
                  : colors.textMuted
              }
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Modo de Peso Padrão</Text>
          <View style={styles.segmented}>
            <Pressable
              onPress={() => void setWeightMode('currency')}
              style={[
                styles.segmentBtn,
                profile?.weightMode === 'currency' && styles.segmentBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  profile?.weightMode === 'currency' && styles.segmentTextActive,
                ]}
              >
                Valor mensal (R$)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void setWeightMode('level')}
              style={[
                styles.segmentBtn,
                profile?.weightMode === 'level' && styles.segmentBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  profile?.weightMode === 'level' && styles.segmentTextActive,
                ]}
              >
                Baixo / Médio / Alto
              </Text>
            </Pressable>
          </View>
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Database size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Dados Oficiais do IBGE</Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Última sincronização</Text>
            <Text style={styles.metaValue}>
              {formatSyncTimestamp(lastSyncedAt)}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Último mês em cache</Text>
            <Text style={styles.metaValue}>
              {latestCachedPeriod ? formatPeriodLong(latestCachedPeriod) : '—'}
            </Text>
          </View>

          <Button
            label="Atualizar dados do IBGE agora"
            onPress={() => void syncWithIbge(true)}
            loading={isSyncing}
            fullWidth
          />

          <Pressable onPress={handleClearCache} style={styles.dangerLink}>
            <Trash2 size={15} color={colors.inflationUp} />
            <Text style={styles.dangerLinkText}>Limpar cache do IBGE</Text>
          </Pressable>
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <RefreshCw size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Backup Local (JSON)</Text>
          </View>
          <Text style={styles.captionText}>
            Todos os seus dados ficam salvos apenas no seu aparelho. Exporte um
            arquivo JSON para guardar ou restaurar em outro celular.
          </Text>

          <View style={styles.backupButtons}>
            <Pressable
              onPress={() => void handleExportBackup()}
              disabled={exporting}
              style={({ pressed }) => [
                styles.backupBtn,
                pressed && styles.pressed,
              ]}
            >
              <Download size={16} color={colors.primary} />
              <Text style={styles.backupBtnText}>
                {exporting ? 'Exportando...' : 'Exportar (.json)'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleImportBackup()}
              disabled={importing}
              style={({ pressed }) => [
                styles.backupBtn,
                pressed && styles.pressed,
              ]}
            >
              <Upload size={16} color={colors.primary} />
              <Text style={styles.backupBtnText}>
                {importing ? 'Importando...' : 'Importar (.json)'}
              </Text>
            </Pressable>
          </View>
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Info size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Sobre & Metodologia</Text>
          </View>
          <Text style={styles.captionText}>
            • O Meu IPCA calcula a média ponderada das variações mensais dos
            itens ativos da sua cesta.{'\n'}
            • Havendo 2 meses consecutivos de preço próprio lançado por você, a
            sua variação real substitui a média do IBGE naquele item.{'\n'}
            • Acumulados no ano e em 12 meses usam composição geométrica exata
            (juros compostos).{'\n'}
            • Fonte oficial: API pública de Agregados v3 do IBGE (Tabela 7060 —
            IPCA). Aplicativo independente, sem vínculo oficial com o IBGE.
          </Text>
        </Card>
      </ScrollView>

      <Modal
        visible={locationModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setLocationModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modalStep === 'uf'
                  ? 'Escolha o Estado (UF)'
                  : `Escolha a Cidade (${draftUf})`}
              </Text>
              <Pressable
                onPress={() => setLocationModalVisible(false)}
                hitSlop={8}
              >
                <Text style={styles.modalClose}>Fechar</Text>
              </Pressable>
            </View>

            {modalStep === 'uf' ? (
              <FlatList
                data={BRAZIL_STATES}
                keyExtractor={(item) => item.sigla}
                renderItem={({ item }) => {
                  const selected = item.sigla === draftUf;
                  return (
                    <Pressable
                      onPress={() => handlePickUf(item)}
                      style={[
                        styles.modalRow,
                        selected && styles.modalRowSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modalRowText,
                          selected && styles.modalRowTextSelected,
                        ]}
                      >
                        {item.nome} ({item.sigla})
                      </Text>
                      {selected ? (
                        <Check size={18} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                }}
              />
            ) : (
              <View style={styles.cityModalBody}>
                <View style={styles.cityModalTop}>
                  <Pressable onPress={() => setModalStep('uf')}>
                    <Text style={styles.changeUfLink}>← Trocar estado</Text>
                  </Pressable>
                  <SearchInput
                    value={cityQuery}
                    onChangeText={setCityQuery}
                    placeholder="Buscar cidade..."
                  />
                </View>

                {loadingCities ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.captionText}>Carregando cidades...</Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredCities}
                    keyExtractor={(item) => item.ibgeCode}
                    keyboardShouldPersistTaps="handled"
                    renderItem={({ item }) => (
                      <Pressable
                        onPress={() => void handlePickCity(item)}
                        style={styles.modalRow}
                      >
                        <Text style={styles.modalRowText}>{item.name}</Text>
                      </Pressable>
                    )}
                  />
                )}
              </View>
            )}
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
  scrollContent: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  screenTitle: {
    ...typography.h1,
    fontSize: 22,
  },
  card: {
    gap: spacing.sm + 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
  },
  infoBlock: {
    gap: 4,
  },
  cityLabel: {
    ...typography.bodyBold,
    fontSize: 16,
  },
  captionText: {
    ...typography.caption,
    lineHeight: 19,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
  switchTitle: {
    ...typography.bodyBold,
    fontSize: 14,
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dangerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.xs + 2,
  },
  dangerLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.inflationUp,
  },
  backupButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  backupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
  },
  backupBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  pressed: {
    opacity: 0.75,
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
    height: '78%',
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
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  modalRowSelected: {
    backgroundColor: colors.primaryLight,
  },
  modalRowText: {
    ...typography.body,
  },
  modalRowTextSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  cityModalBody: {
    flex: 1,
  },
  cityModalTop: {
    padding: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  changeUfLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  loadingBox: {
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
});
