import "../global.css";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { useFonts } from "@expo-google-fonts/inter/useFonts";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../components/toast";
import { AuthProvider, useAuth } from "../lib/auth/auth-provider";
import "../lib/i18n";
import { QueryProvider } from "../lib/query";
import { SettingsProvider } from "../lib/settings";
import { ThemeProvider, useTheme } from "../lib/theme-provider";

SplashScreen.preventAutoHideAsync();

/** Route guard: no session -> (auth); session without a members row -> (onboarding); else (tabs). */
function GuardedStack() {
  const { route } = useAuth();
  const { scheme } = useTheme();
  useEffect(() => {
    if (route !== "loading") SplashScreen.hideAsync();
  }, [route]);
  if (route === "loading") return null;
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

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  if (!fontsLoaded && fontError === null) return null;

  return (
    <SafeAreaProvider>
      <QueryProvider>
        <ThemeProvider>
          <AuthProvider>
            {/* TODO(data): pass member prefs + household settings once loaded. */}
            <SettingsProvider>
              <ToastProvider>
                <GuardedStack />
              </ToastProvider>
            </SettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}
