/**
 * Design tokens — single source of truth for web (Tailwind) and app (NativeWind).
 * Spec: docs/DESIGN.md §4–6. Never use raw hex outside this file.
 */

export const colors = {
  light: {
    primary: "#1F3A5F",
    "primary-hover": "#172D4A",
    "primary-soft": "#E7EDF5",
    "on-primary": "#FFFFFF",
    bg: "#F7F7F5",
    surface: "#FFFFFF",
    "surface-muted": "#F0F0EC",
    border: "#E3E3DE",
    text: "#1A1D23",
    "text-muted": "#5F6670",
    income: "#15803D",
    outflow: "#9AA3AE",
    warning: "#B54708",
    danger: "#B42318",
  },
  dark: {
    primary: "#9DB8DE",
    "primary-hover": "#B5CAE8",
    "primary-soft": "#1E2A3A",
    "on-primary": "#0F1B2D",
    bg: "#111315",
    surface: "#1A1D21",
    "surface-muted": "#22262B",
    border: "#2C3036",
    text: "#ECEDEE",
    "text-muted": "#9BA1A9",
    income: "#4ADE80",
    outflow: "#5B636D",
    warning: "#FDB022",
    danger: "#F97066",
  },
} as const;

export type ColorScheme = keyof typeof colors;
export type ColorToken = keyof (typeof colors)["light"];

/** Category palette — same in light and dark. Icon tint = hue at 12% opacity. */
export const categoryColors = {
  "cat-home": "#3B6EA8",
  "cat-food": "#2F8F6B",
  "cat-transport": "#C27C0E",
  "cat-loans": "#B4533C",
  "cat-education": "#4A7F99",
  "cat-personal": "#C0577A",
  "cat-health": "#3E9C9C",
  "cat-functions": "#8C6A3F",
  "cat-gold": "#B8901F",
  "cat-other": "#8A9099",
} as const;

export type CategoryColorToken = keyof typeof categoryColors;

/** 4-pt spacing grid (px). */
export const spacing = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48 } as const;

/** Radii (px). `full` only for avatars and the mobile FAB. */
export const radii = { control: 6, card: 10, full: 9999 } as const;

/** Type scale (px). */
export const fontSizes = {
  caption: 12,
  small: 14,
  body: 16,
  section: 18,
  page: 22,
  stat: 28,
  hero: 36,
} as const;

export const fontWeights = { regular: "400", medium: "500", semibold: "600" } as const;

export const lineHeights = { body: 1.4, tight: 1.2 } as const;

/** Only floating layers (menus, dialogs, sheets, FAB) get a shadow. */
export const elevation = { floating: "0 4px 16px rgb(0 0 0 / 0.08)" } as const;

export const motion = { durationMs: { fast: 150, normal: 200 }, easing: "ease-out" } as const;

export const tokens = {
  colors,
  categoryColors,
  spacing,
  radii,
  fontSizes,
  fontWeights,
  lineHeights,
  elevation,
  motion,
} as const;
