import { type ColorScheme, colors } from "@home-money/backend/design";
import { vars } from "nativewind";

/** CSS-variable maps per scheme, built from the shared design tokens. */
export const themeVars: Record<ColorScheme, ReturnType<typeof vars>> = {
  light: vars(toVars(colors.light)),
  dark: vars(toVars(colors.dark)),
};

/** Font families per language: Inter for English, Noto Sans Tamil (has the glyphs) for Tamil. */
export const fontVars = {
  en: vars({
    "--font-regular": "Inter_400Regular",
    "--font-medium": "Inter_500Medium",
    "--font-semibold": "Inter_600SemiBold",
  }),
  ta: vars({
    "--font-regular": "NotoSansTamil_400Regular",
    "--font-medium": "NotoSansTamil_500Medium",
    "--font-semibold": "NotoSansTamil_600SemiBold",
  }),
};

function toVars(scheme: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(scheme).map(([name, value]) => [`--color-${name}`, value]),
  );
}

/** Level-1 elevation (docs/DESIGN.md §6) — only for floating layers: sheets, toasts, FAB. */
export const floatingShadow = {
  shadowColor: "#000000",
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
} as const;

/** Dimmer behind sheets and modals. */
export const scrim = "rgba(0, 0, 0, 0.4)";
