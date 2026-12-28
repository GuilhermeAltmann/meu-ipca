import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { UserPriceLog } from '@/types/domain';
import { parseBrlInput } from '@/utils/formatters';
import { formatPeriodLong, nextPeriod, previousPeriod } from '@/utils/periods';

export interface PriceLogModalProps {
  visible: boolean;
  itemName: string;
  unitLabel: string;
  initialPeriod: string;
  existingLog?: UserPriceLog | null;
  onClose: () => void;
  onSave: (params: {
    period: string;
    priceBrl: number;
    note: string | null;
  }) => Promise<void>;
  onDelete?: (logId: string) => Promise<void>;
}

export function PriceLogModal({
  visible,
  itemName,
  unitLabel,
  initialPeriod,
  existingLog,
  onClose,
  onSave,
  onDelete,
}: PriceLogModalProps) {
  const [period, setPeriod] = useState<string>(initialPeriod);
  const [priceText, setPriceText] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!visible) return;
    setPeriod(initialPeriod);
    if (existingLog) {
      setPriceText(existingLog.priceBrl.toFixed(2).replace('.', ','));
      setNote(existingLog.note ?? '');
    } else {
      setPriceText('');
      setNote('');
    }
  }, [visible, initialPeriod, existingLog]);

  const handleSave = async () => {
    const parsed = parseBrlInput(priceText);
    if (parsed === null || parsed <= 0) {
      Alert.alert(
        'Preço inválido',
        'Informe um valor maior que zero (ex.: 24,90).',
      );
      return;
    }

    setSaving(true);
    try {
      await onSave({
        period,
        priceBrl: parsed,
        note: note.trim() ? note.trim() : null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!existingLog || !onDelete) return;
    Alert.alert(
      'Excluir preço',
      `Remover o preço lançado em ${formatPeriodLong(existingLog.period)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            void onDelete(existingLog.id).then(onClose);
          },
        },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.title} numberOfLines={1}>
                Preço pago — {itemName}
              </Text>
              <Text style={styles.subtitle}>Referência: {unitLabel}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={styles.closeText}>Fechar</Text>
            </Pressable>
          </View>

          <View style={styles.body}>
            <View style={styles.field}>
              <Text style={styles.label}>Mês de referência</Text>
              <View style={styles.periodStepper}>
                <Pressable
                  onPress={() => setPeriod((p) => previousPeriod(p))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Mês anterior"
                  style={styles.stepBtn}
                >
                  <ChevronLeft size={20} color={colors.textPrimary} />
                </Pressable>
                <Text style={styles.periodText}>
                  {formatPeriodLong(period)}
                </Text>
                <Pressable
                  onPress={() => setPeriod((p) => nextPeriod(p))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Próximo mês"
                  style={styles.stepBtn}
                >
                  <ChevronRight size={20} color={colors.textPrimary} />
                </Pressable>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Preço pago (R$)</Text>
              <View style={styles.currencyRow}>
                <Text style={styles.currencyPrefix}>R$</Text>
                <TextInput
                  value={priceText}
                  onChangeText={setPriceText}
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                  placeholderTextColor={colors.textMuted}
                  autoFocus
                  style={styles.currencyInput}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Observação (opcional)</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Ex.: Supermercado, posto, marca..."
                placeholderTextColor={colors.textMuted}
                style={styles.noteInput}
              />
            </View>

            <View style={styles.actions}>
              <Button
                label={`Salvar preço de ${formatPeriodLong(period)}`}
                onPress={() => void handleSave()}
                loading={saving}
                fullWidth
              />
              {existingLog && onDelete ? (
                <Pressable
                  onPress={handleDelete}
                  style={styles.deleteRow}
                  accessibilityRole="button"
                  accessibilityLabel="Excluir este lançamento de preço"
                >
                  <Trash2 size={16} color={colors.inflationUp} />
                  <Text style={styles.deleteText}>Excluir este lançamento</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  headerTitleWrap: {
    flex: 1,
  },
  title: {
    ...typography.h3,
  },
  subtitle: {
    ...typography.caption,
    fontSize: 12,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  body: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  periodStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.xs,
    minHeight: 44,
  },
  stepBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodText: {
    ...typography.bodyBold,
    fontSize: 14,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md - 4,
    minHeight: 48,
    gap: spacing.sm,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  currencyInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  noteInput: {
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md - 4,
    minHeight: 44,
    fontSize: 14,
    color: colors.textPrimary,
  },
  actions: {
    gap: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  deleteText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.inflationUp,
  },
});
