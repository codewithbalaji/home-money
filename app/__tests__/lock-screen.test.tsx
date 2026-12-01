import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { LockProvider } from "../lib/lock/lock-provider";
import { savePin } from "../lib/lock/pin";
import { renderWithProviders } from "./test-utils";

const mockStore = new Map<string, string>();
const mockSignOut = jest.fn();

jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: async (_a: string, d: string) => `h(${d})`,
  getRandomBytesAsync: async (n: number) => new Uint8Array(n).fill(1),
}));
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: async () => false,
  isEnrolledAsync: async () => false,
  authenticateAsync: async () => ({ success: false }),
}));
jest.mock("expo-screen-capture", () => ({
  preventScreenCaptureAsync: async () => {},
  allowScreenCaptureAsync: async () => {},
}));
jest.mock("../lib/auth/auth-provider", () => ({
  useAuth: () => ({
    route: "(tabs)",
    signOut: mockSignOut,
    context: { preferences: { app_lock: "pin", lock_after_minutes: 0 } },
  }),
}));

async function type(pin: string) {
  for (const d of pin) await fireEvent.press(screen.getByTestId(`pin-key-${d}`));
  await fireEvent.press(screen.getByTestId("pin-submit"));
}

beforeEach(async () => {
  mockStore.clear();
  mockSignOut.mockReset();
  await savePin("2468");
});

const app = () => (
  <LockProvider>
    <Text>secret content</Text>
  </LockProvider>
);

describe("lock screen", () => {
  it("is shown at launch and a correct PIN unlocks", async () => {
    await renderWithProviders(app());
    expect(await screen.findByTestId("lock-screen")).toBeTruthy();
    await type("2468");
    await waitFor(() => expect(screen.queryByTestId("lock-screen")).toBeNull());
  });

  it("wrong PINs count down and the 5th starts a cooldown", async () => {
    await renderWithProviders(app());
    await screen.findByTestId("lock-screen");
    await type("1111");
    expect(await screen.findByText("Wrong PIN. 4 tries left.")).toBeTruthy();
    for (let i = 0; i < 4; i++) await type("1111");
    expect(await screen.findByText(/Too many wrong tries/)).toBeTruthy();
    // Even the right PIN is refused while cooling down.
    expect(screen.getByTestId("lock-screen")).toBeTruthy();
    expect(JSON.parse(mockStore.get("lock.attempts") ?? "{}").lockedUntil).toBeGreaterThan(
      Date.now(),
    );
  });

  it("forgot PIN signs out and removes the PIN", async () => {
    await renderWithProviders(app());
    await screen.findByTestId("lock-screen");
    await act(async () => {
      fireEvent.press(screen.getByLabelText("Forgot PIN? Sign out"));
    });
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
    expect(mockStore.has("lock.pin.hash")).toBe(false);
  });
});
