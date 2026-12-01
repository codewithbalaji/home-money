import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    exclude: ["**/node_modules/**", "src/**/*.integration.test.ts"],
    coverage: {
      provider: "v8",
      include: [
        "src/locale/**",
        "src/notifications/**",
        "src/money/**",
        "src/dates/**",
        "src/finance/**",
        "src/schemas/**",
        "src/testing/**",
      ],
      exclude: ["**/*.test.ts", "**/index.ts"],
      thresholds: { lines: 95, statements: 95, functions: 95, branches: 90 },
    },
  },
});
