import type { ExpoConfig } from "expo/config";
import pkg from "./package.json";

/**
 * Single source of truth: package.json "version" (X.Y.Z). versionCode = X*10000 + Y*100 + Z, so it
 * only ever goes up with the version. Bump procedure: docs/DEPLOYMENT.md "Android APK".
 */
function versionCode(version: string): number {
  const [x = 0, y = 0, z = 0] = version.split(".").map((n) => Number.parseInt(n, 10) || 0);
  return Math.max(1, x * 10000 + y * 100 + z);
}

const config: ExpoConfig = {
  name: "Home Money",
  slug: "home-money",
  version: pkg.version,
  icon: "./assets/icon.png",
  scheme: "homemoney",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  android: {
    package: "money.home.app",
    versionCode: versionCode(pkg.version),
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      backgroundColor: "#1F3A5F",
    },
  },
  plugins: [
    "expo-router",
    "expo-font",
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#1F3A5F",
      },
    ],
    "expo-secure-store",
    "expo-web-browser",
    "@react-native-community/datetimepicker",
    [
      "expo-notifications",
      {
        // Android small icon: monochrome white-on-transparent; falls back to the app icon.
        color: "#1F3A5F",
        defaultChannel: "reminders",
      },
    ],
    [
      "expo-local-authentication",
      { faceIDPermission: "Home Money uses Face ID to unlock the app." },
    ],
  ],
  experiments: { typedRoutes: true },
  // Push needs an EAS project: run `eas init` (writes this) or set EAS_PROJECT_ID. See docs/DEPLOYMENT.md.
  extra: process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {},
};

export default config;
