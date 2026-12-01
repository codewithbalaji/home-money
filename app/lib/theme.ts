import { type ColorScheme, colors } from "@home-money/backend/design";
import { vars } from "nativewind";

/** CSS-variable maps per scheme, built from the shared design tokens. */
export const themeVars: Record<ColorScheme, ReturnType<typeof vars>> = {
  light: vars(toVars(colors.light)),
  dark: vars(toVars(colors.dark)),
};

function toVars(scheme: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(scheme).map(([name, value]) => [`--color-${name}`, value]),
  );
}
