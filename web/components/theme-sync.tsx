"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

/** Apply the member's saved theme once per load (the preferences form still changes it live). */
export function ThemeSync({ theme }: { theme: "system" | "light" | "dark" }) {
  const { setTheme } = useTheme();
  useEffect(() => setTheme(theme), [theme, setTheme]);
  return null;
}
