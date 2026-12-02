import { Stack } from "expo-router";

/** Signed-out users land on sign-in; without this the first screen is alphabetical (join). */
export const unstable_settings = { anchor: "sign-in" };

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}
    />
  );
}
