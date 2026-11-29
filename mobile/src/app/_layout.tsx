import { AppThemeProvider, useAppTheme, usePaperTheme } from '../theme/ThemeProvider';
import { Slot, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { SPACING } from '../theme';
import { useAuthStore } from '../store/auth';
import { Provider as PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ImmersiveMode } from '../components/navigation/ImmersiveMode';
import { BackBar } from '../components/navigation/BackBar';
import * as SystemUI from 'expo-system-ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../lib/queryClient';
import { AppDialogs } from '../components/common/AppDialogs';
import { getAuthRedirect } from '../utils/authRouting';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const router = useRouter();
  return <View style={{ flex: 1, justifyContent: 'center', padding: SPACING.xl, gap: SPACING.md }}
    accessibilityLiveRegion="polite">
    <Text variant="headlineSmall">This screen could not load</Text>
    <Text>Try again or return to your dashboard.</Text>
    <Button mode="contained" onPress={() => void retry()}>Try again</Button>
    <Button onPress={() => { router.replace('/'); void retry(); }}>Return to dashboard</Button>
  </View>;
}

export default function RootLayout() {
  return <AppThemeProvider><ThemedRootLayout /></AppThemeProvider>;
}

function ThemedRootLayout() {
  const { colors: COLORS, ready } = useAppTheme();
  const paperTheme = usePaperTheme();

  const { user, isInitializing, loadUser } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const redirect = isInitializing ? null : getAuthRedirect(user?.role, segments, user?.status);
  useEffect(() => { void loadUser(); }, [loadUser]);
  useEffect(() => { void SystemUI.setBackgroundColorAsync(COLORS.bg).catch(() => {}); }, [COLORS.bg]);
  useEffect(() => { if (redirect) router.replace(redirect as any); }, [redirect, router]);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <QueryClientProvider client={queryClient}>
      <PaperProvider theme={paperTheme}>
        <ImmersiveMode />
        <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
          {!redirect && <BackBar />}
          <View style={{ flex: 1 }}><Slot /></View>
        </View>
        <AppDialogs />
        {(!ready || isInitializing || redirect) && (
          <View pointerEvents="auto" style={{ position: 'absolute', inset: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg }}>
            <ActivityIndicator size="large" color={COLORS.primaryText} />
          </View>
        )}
      </PaperProvider>
    </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
