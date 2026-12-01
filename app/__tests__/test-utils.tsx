import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../components/toast";
import "../lib/i18n";
import { SettingsProvider } from "../lib/settings";
import { ThemeProvider } from "../lib/theme-provider";

const initialMetrics = {
  frame: { x: 0, y: 0, width: 360, height: 640 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

export function renderWithProviders(ui: ReactElement, opts?: { hideAmounts?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <SettingsProvider member={opts?.hideAmounts ? { hide_amounts: true } : null}>
            <ToastProvider>{ui}</ToastProvider>
          </SettingsProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}
