import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import Notifications from "../app/(tabs)/settings/notifications";
import { makeContext } from "./settings-fixtures";
import { renderWithProviders } from "./test-utils";

const mockApi = { getMyContext: jest.fn(), updateMyPreferences: jest.fn() };
const mockSendTest = jest.fn();

jest.mock("@home-money/backend/api", () => ({
  ...jest.requireActual("@home-money/backend/api"),
  getMyContext: (...a: unknown[]) => mockApi.getMyContext(...a),
  updateMyPreferences: (...a: unknown[]) => mockApi.updateMyPreferences(...a),
}));
jest.mock("../lib/settings-screens/client", () => ({ api: () => ({}) }));
jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("../lib/notifications/local", () => ({
  sendTestNotification: (...a: unknown[]) => mockSendTest(...a),
}));
jest.mock("../lib/notifications/push", () => ({
  getPermissionState: jest.fn().mockResolvedValue("granted"),
  requestPermission: jest.fn().mockResolvedValue("granted"),
  registerDeviceForPush: jest.fn().mockResolvedValue(null),
  pushSupport: () => ({ ok: false, reason: "expo-go" }),
}));

beforeEach(() => {
  mockApi.getMyContext.mockReset().mockResolvedValue(makeContext("member"));
  mockApi.updateMyPreferences.mockReset().mockResolvedValue({});
  mockSendTest.mockReset().mockResolvedValue(undefined);
});

describe("notification settings", () => {
  it("saves toggles to my preferences", async () => {
    await renderWithProviders(<Notifications />);
    await fireEvent(await screen.findByTestId("notify-daily"), "valueChange", false);
    await waitFor(() =>
      expect(mockApi.updateMyPreferences).toHaveBeenCalledWith(expect.anything(), "m1", {
        notify_daily_nudge: false,
      }),
    );
    await fireEvent(screen.getByTestId("notify-quiet"), "valueChange", false);
    await waitFor(() =>
      expect(mockApi.updateMyPreferences).toHaveBeenCalledWith(expect.anything(), "m1", {
        quiet_hours_start: null,
        quiet_hours_end: null,
      }),
    );
  });

  it("sends a local test notification", async () => {
    await renderWithProviders(<Notifications />);
    await fireEvent.press(await screen.findByTestId("notify-test"));
    await waitFor(() => expect(mockSendTest).toHaveBeenCalled());
  });

  it("explains that Expo Go cannot receive push", async () => {
    await renderWithProviders(<Notifications />);
    expect(await screen.findByText(/Expo Go cannot receive them/)).toBeTruthy();
  });
});
