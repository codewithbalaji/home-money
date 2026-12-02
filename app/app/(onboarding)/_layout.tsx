import { Stack } from "expo-router";

/** New accounts start at household setup, not the alphabetically-first join screen. */
export const unstable_settings = { anchor: "household" };

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}
    />
  );
}
