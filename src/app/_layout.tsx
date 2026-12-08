import '@/live/polyfills';

import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PhoneFrame } from '@/components/PhoneFrame';
import { startFeed } from '@/lib/feed';
import { loadMe } from '@/lib/me';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.skyBottom, card: colors.paper, text: colors.ink },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Nunito_400Regular, Nunito_600SemiBold, Nunito_800ExtraBold });

  useEffect(() => {
    startFeed();
    void loadMe();
  }, []);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={theme}>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <PhoneFrame>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.skyBottom } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="c/[id]" />
              <Stack.Screen name="caller/[id]" />
              <Stack.Screen name="copy/[id]" options={{ presentation: 'modal' }} />
              <Stack.Screen name="welcome" options={{ gestureEnabled: false, animation: 'fade' }} />
            </Stack>
          </PhoneFrame>
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
