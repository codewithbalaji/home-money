import { categoryColors, colors, fontSizes, radii } from "@home-money/backend/design";
import type { Config } from "tailwindcss";

/** Every colour resolves to a CSS variable that lib/theme.ts fills from the shared tokens. */
const themeColors = Object.fromEntries(
  Object.keys(colors.light).map((name) => [name, `var(--color-${name})`]),
);

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    colors: { transparent: "transparent", ...themeColors, ...categoryColors },
    borderRadius: {
      none: "0",
      control: `${radii.control}px`,
      card: `${radii.card}px`,
      full: `${radii.full}px`,
    },
    fontSize: Object.fromEntries(
      Object.entries(fontSizes).map(([name, size]) => [name, `${size}px`]),
    ),
    extend: {
      fontFamily: {
        // Variables so Tamil can swap in Noto Sans Tamil (lib/theme.ts fontVars).
        sans: ["var(--font-regular)"],
        "inter-medium": ["var(--font-medium)"],
        "inter-semibold": ["var(--font-semibold)"],
      },
    },
  },
};

export default config;
