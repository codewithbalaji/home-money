import { mockQuickAddSource } from "./mock-source";
import type { QuickAddSource } from "./types";

/** TODO(data): swap for the real source built on `@home-money/backend/api`. */
export const quickAddSource: QuickAddSource = mockQuickAddSource;
export const QUICK_ADD_IS_MOCK = true;
