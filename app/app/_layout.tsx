import "../global.css";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { useFonts } from "@expo-google-fonts/inter/useFonts";
import { NotoSansTamil_400Regular } from "@expo-google-fonts/noto-sans-tamil/400Regular";
import { NotoSansTamil_500Medium } from "@expo-google-fonts/noto-sans-tamil/500Medium";
import { NotoSansTamil_600SemiBold } from "@expo-google-fonts/noto-sans-tamil/600SemiBold";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, useEffect, useMemo } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ConnectionRetry } from "../components/connection-retry";
import { OfflineSync } from "../components/offline-sync";
import { ToastProvider } from "../components/toast";
import { AuthProvider, useAuth } from "../lib/auth/auth-provider";
import { resolveLanguage, setLanguage } from "../lib/i18n";
import { LockProvider } from "../lib/lock/lock-provider";
import { NotificationsBridge } from "../lib/notifications/bridge";
import { QueryProvider } from "../lib/query";
import { SettingsProvider } from "../lib/settings";
import { mapContext } from "../lib/settings-map";
import { ThemeProvider, useTheme } from "../lib/theme-provider";

SplashScreen.preventAutoHideAsync();

/** Route guard: no session -> (auth); session without a members row -> (onboarding); else (tabs). */
function GuardedStack() {
  const { route, retry, signOut } = useAuth();
  const { scheme } = useTheme();
  useEffect(() => {
    if (route !== "loading") SplashScreen.hideAsync();
  }, [route]);
  if (route === "loading") return null;
  if (route === "offline") {
    return <ConnectionRetry onRetry={retry} onSignOut={() => void signOut()} />;
  }
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}
      >
        <Stack.Protected guard={route === "(auth)"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={route === "(onboarding)"}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={route === "(tabs)"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="history" />
          <Stack.Screen name="transaction/[id]" options={{ presentation: "modal" }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

/** Theme + settings come from my loaded context (cached offline), so they sit under AuthProvider. */
function ContextProviders({ children }: { children: ReactNode }) {
  const { context } = useAuth();
  const mapped = useMemo(() => mapContext(context), [context]);
  // Language follows my `locale` preference, else the household's; `ta` needs a shipped bundle.
  const language = resolveLanguage([mapped.member?.locale, mapped.household?.locale]);
  useEffect(() => setLanguage(language), [language]);
  return (
    <ThemeProvider preference={mapped.theme} language={language}>
      <SettingsProvider member={mapped.member} household={mapped.household} me={mapped.me}>
        <ToastProvider>
          <OfflineSync />
          <NotificationsBridge>
            <LockProvider>{children}</LockProvider>
          </NotificationsBridge>
        </ToastProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    NotoSansTamil_400Regular,
    NotoSansTamil_500Medium,
    NotoSansTamil_600SemiBold,
  });
  if (!fontsLoaded && fontError === null) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryProvider>
          <AuthProvider>
            <ContextProviders>
              <GuardedStack />
            </ContextProviders>
          </AuthProvider>
        </QueryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
