import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Home Money",
  slug: "home-money",
  version: "0.0.1",
  scheme: "homemoney",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  android: {
    package: "money.home.app",
    versionCode: 1,
  },
  plugins: ["expo-router", "expo-font", "expo-secure-store", "expo-web-browser"],
  experiments: { typedRoutes: true },
};

export default config;
