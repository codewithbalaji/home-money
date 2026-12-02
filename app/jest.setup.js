jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@react-native-community/netinfo", () =>
  require("@react-native-community/netinfo/jest/netinfo-mock"),
);

// TanStack Query schedules gc/retry timers (default gcTime 5 min) for every QueryClient a test
// creates. Unref them so they never keep the Jest process alive after the run (test-only).
const { timeoutManager } = require("@tanstack/react-query");
timeoutManager.setTimeoutProvider({
  setTimeout: (cb, ms) => {
    const t = setTimeout(cb, ms);
    t.unref?.();
    return t;
  },
  clearTimeout: (t) => clearTimeout(t),
  setInterval: (cb, ms) => {
    const t = setInterval(cb, ms);
    t.unref?.();
    return t;
  },
  clearInterval: (t) => clearInterval(t),
});
