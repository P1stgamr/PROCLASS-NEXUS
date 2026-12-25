import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { setBaseUrl } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ExamModeProvider } from '@/context/ExamModeContext';
import colors from '@/constants/colors';
import { StartupScreen } from '@/components/StartupScreen';
import { useFonts } from 'expo-font';
import { AnekBangla_700Bold } from '@expo-google-fonts/anek-bangla/700Bold';
import { AnekBangla_800ExtraBold } from '@expo-google-fonts/anek-bangla/800ExtraBold';
import { HindSiliguri_400Regular } from '@expo-google-fonts/hind-siliguri/400Regular';
import { HindSiliguri_500Medium } from '@expo-google-fonts/hind-siliguri/500Medium';
import { HindSiliguri_600SemiBold } from '@expo-google-fonts/hind-siliguri/600SemiBold';
import { HindSiliguri_700Bold } from '@expo-google-fonts/hind-siliguri/700Bold';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

if (process.env.EXPO_PUBLIC_DOMAIN) {
  const cleanDomain = process.env.EXPO_PUBLIC_DOMAIN.replace(
    /^https?:\/\//,
    '',
  ).replace(/\/$/, '');
  setBaseUrl(`https://${cleanDomain}`);
}

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const palette = colors.dark;
  const { loading } = useAuth();
  const [introFinished, setIntroFinished] = useState(false);

  useEffect(() => {
    const introTimer = setTimeout(() => setIntroFinished(true), 550);
    return () => clearTimeout(introTimer);
  }, []);

  if (loading || !introFinished) {
    return <StartupScreen />;
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: palette.background },
          headerShadowVisible: false,
          headerTintColor: palette.primary,
          headerTitleStyle: {
            fontFamily: 'AnekBangla_700Bold',
            fontSize: 20,
            color: palette.foreground,
          },
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="account" options={{ title: 'Account', headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: 'Settings', headerShown: false }} />
        <Stack.Screen
          name="auth"
          options={{ title: 'Sign In', presentation: 'modal' }}
        />
        <Stack.Screen name="course/[id]" options={{ title: 'Course Details' }} />
        <Stack.Screen name="exam/[id]" options={{ title: 'পরীক্ষা' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Profile' }} />
        <Stack.Screen name="partner-courses" options={{ title: 'অন্য Academy-র course' }} />
        <Stack.Screen name="super-admin" options={{ title: 'Super Admin' }} />
        <Stack.Screen name="campaigns" options={{ title: 'Campaign ও পুরস্কার' }} />
        <Stack.Screen name="ad-manage" options={{ title: 'Ad ও Campaign নিয়ন্ত্রণ' }} />
        <Stack.Screen name="exam-manage" options={{ title: 'Exam পরিচালনা' }} />
        <Stack.Screen name="leaderboard" options={{ title: 'Leaderboard' }} />
        <Stack.Screen name="chat" options={{ title: 'Community Chat', headerShown: false }} />
        <Stack.Screen name="community" options={{ title: 'Community', headerShown: false }} />
        <Stack.Screen name="competitions" options={{ title: 'Competitions', headerShown: false }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications', headerShown: false }} />
        <Stack.Screen name="membership" options={{ title: 'Membership', headerShown: false }} />
        <Stack.Screen name="gifts" options={{ title: 'Gifts', headerShown: false }} />
        <Stack.Screen name="admin" options={{ title: 'Admin', headerShown: false }} />
        <Stack.Screen name="web/[path]" options={{ title: 'Website', headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    AnekBangla_700Bold,
    AnekBangla_800ExtraBold,
    HindSiliguri_400Regular,
    HindSiliguri_500Medium,
    HindSiliguri_600SemiBold,
    HindSiliguri_700Bold,
    ...MaterialCommunityIcons.font,
  });

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.dark.background).catch(
      () => undefined,
    );
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <ExamModeProvider>
                  <RootLayoutNav />
                </ExamModeProvider>
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
