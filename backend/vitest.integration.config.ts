import { defineConfig } from "vitest/config";

// Needs the local Supabase stack (`pnpm --filter @home-money/backend db:start` + db:reset).
export default defineConfig({
  test: {
    include: ["src/**/*.integration.test.ts"],
    testTimeout: 20_000,
    fileParallelism: false,
  },
});
