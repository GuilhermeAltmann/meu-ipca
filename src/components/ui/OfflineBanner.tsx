import { WifiOff } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

export interface OfflineBannerProps {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function OfflineBanner({
  message,
  onRetry,
  retrying = false,
}: OfflineBannerProps) {
  return (
    <View style={styles.container} accessibilityRole="alert">
      <WifiOff size={16} color={colors.warning} />
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          disabled={retrying}
          accessibilityRole="button"
          accessibilityLabel="Tentar sincronizar novamente"
          hitSlop={8}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.retryText}>
            {retrying ? 'Atualizando...' : 'Tentar'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md - 4,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  message: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textPrimary,
  },
  retryButton: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.warning,
  },
  pressed: {
    opacity: 0.75,
  },
});
