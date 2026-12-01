import { type ColorScheme, colors } from "@home-money/backend/design";
import { useColorScheme } from "nativewind";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { fontVars, themeVars } from "./theme";

export type ThemePreference = "system" | "light" | "dark";

interface Theme {
  scheme: ColorScheme;
  /** Resolved token hex values for props that can't take classNames (icon colors, etc.). */
  colors: (typeof colors)[ColorScheme];
}

const ThemeContext = createContext<Theme>({ scheme: "light", colors: colors.light });

/** System light/dark by default; pass `preference` once the member's theme setting is loaded. */
export function ThemeProvider({
  preference = "system",
  language = "en",
  children,
}: {
  preference?: ThemePreference;
  /** Picks the font family set (Tamil needs Noto Sans Tamil). */
  language?: "en" | "ta";
  children: ReactNode;
}) {
  const { colorScheme, setColorScheme } = useColorScheme();
  // Only override once a non-system preference exists; plain "system" follows the OS untouched.
  const overridden = useRef(false);
  useEffect(() => {
    if (preference === "system" && !overridden.current) return;
    overridden.current = preference !== "system";
    setColorScheme(preference);
  }, [preference, setColorScheme]);
  const scheme: ColorScheme = colorScheme === "dark" ? "dark" : "light";
  const value = useMemo(() => ({ scheme, colors: colors[scheme] }), [scheme]);
  return (
    <ThemeContext.Provider value={value}>
      <View className="flex-1 bg-bg" style={[themeVars[scheme], fontVars[language]]}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
