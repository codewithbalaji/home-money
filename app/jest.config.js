// pnpm nests packages as node_modules/.pnpm/<pkg>@x/node_modules/<pkg>, so the allow-list
// matches the innermost node_modules segment. ESM-only deps must be added here.
const transformed = [
  "\\.pnpm",
  "((jest-)?react-native|@react-native(-community)?)",
  "expo(nent)?|expo-.*|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*",
  "nativewind|react-native-css-interop|lucide-react-native|@shopify/flash-list",
  "intl-messageformat|@formatjs/.*|i18next-icu|@tanstack/.*|@supabase/.*",
].join("|");

module.exports = {
  preset: "jest-expo",
  setupFiles: ["<rootDir>/jest.setup.js"],
  testMatch: ["<rootDir>/**/*.test.{ts,tsx}"],
  // lucide ships .mjs under the react-native condition; use its CJS build under jest.
  moduleNameMapper: {
    "^lucide-react-native$":
      "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
  },
  transformIgnorePatterns: [`/node_modules/(?!(${transformed}))`],
  collectCoverageFrom: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
};
