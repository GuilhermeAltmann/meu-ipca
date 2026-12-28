import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAppStore } from '@/store/useAppStore';
import { colors, spacing, typography } from '@/theme/tokens';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();

  const isHydrated = useAppStore((state) => state.isHydrated);
  const profile = useAppStore((state) => state.profile);
  const hydrateApp = useAppStore((state) => state.hydrateApp);
  const syncWithIbge = useAppStore((state) => state.syncWithIbge);

  const initialSyncTriggered = useRef(false);

  useEffect(() => {
    void hydrateApp();
  }, [hydrateApp]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const inOnboarding = segments[0] === 'onboarding';
    const hasCompletedOnboarding = Boolean(profile?.onboardingCompleted);

    if (!hasCompletedOnboarding && !inOnboarding) {
      router.replace('/onboarding' as never);
      return;
    }

    if (hasCompletedOnboarding && inOnboarding) {
      router.replace('/(tabs)' as never);
      return;
    }

    if (hasCompletedOnboarding && !initialSyncTriggered.current) {
      initialSyncTriggered.current = true;
      void syncWithIbge(false);
    }
  }, [isHydrated, profile?.onboardingCompleted, router, segments, syncWithIbge]);

  if (!isHydrated) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.splashContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.splashTitle}>Meu IPCA</Text>
          <Text style={styles.splashSubtitle}>Carregando sua cesta local...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen
          name="catalog"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Catálogo de Itens',
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.textPrimary,
          }}
        />
        <Stack.Screen
          name="item/[id]"
          options={{
            headerShown: true,
            title: 'Detalhes do Item',
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.textPrimary,
          }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  splashTitle: {
    ...typography.h1,
    color: colors.primary,
    marginTop: spacing.sm,
  },
  splashSubtitle: {
    ...typography.caption,
  },
});
