import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import Household from "../app/(tabs)/settings/household";
import Members from "../app/(tabs)/settings/members";
import Preferences from "../app/(tabs)/settings/preferences";
import { JoinForm } from "../components/onboarding/join-form";
import { makeContext } from "./settings-fixtures";
import { renderWithProviders } from "./test-utils";

const mockApi = {
  getMyContext: jest.fn(),
  updateMyPreferences: jest.fn(),
  updateHousehold: jest.fn(),
  updateHouseholdSettings: jest.fn(),
  listMembers: jest.fn(),
  listWallets: jest.fn(),
  joinHousehold: jest.fn(),
};

jest.mock("@home-money/backend/api", () => ({
  ...jest.requireActual("@home-money/backend/api"),
  getMyContext: (...a: unknown[]) => mockApi.getMyContext(...a),
  updateMyPreferences: (...a: unknown[]) => mockApi.updateMyPreferences(...a),
  updateHousehold: (...a: unknown[]) => mockApi.updateHousehold(...a),
  updateHouseholdSettings: (...a: unknown[]) => mockApi.updateHouseholdSettings(...a),
  listMembers: (...a: unknown[]) => mockApi.listMembers(...a),
  listWallets: (...a: unknown[]) => mockApi.listWallets(...a),
  joinHousehold: (...a: unknown[]) => mockApi.joinHousehold(...a),
}));
jest.mock("../lib/settings-screens/client", () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.is = () => Promise.resolve({ count: 0, error: null });
  return { api: () => ({ from: () => chain }) };
});
jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));
jest.mock("../lib/auth/auth-provider", () => ({
  useAuth: () => ({ refreshMember: jest.fn(), signOut: jest.fn(), session: null }),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));
jest.mock("@react-native-community/datetimepicker", () => () => null);

beforeEach(() => {
  for (const fn of Object.values(mockApi)) fn.mockReset();
  mockApi.listMembers.mockResolvedValue([]);
  mockApi.listWallets.mockResolvedValue([]);
});

describe("preferences screen", () => {
  it("toggling a switch sends the patch for my member", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("member"));
    mockApi.updateMyPreferences.mockResolvedValue({});
    await renderWithProviders(<Preferences />);
    const hide = await screen.findByTestId("pref-hide-amounts");
    await fireEvent(hide, "valueChange", true);
    await waitFor(() =>
      expect(mockApi.updateMyPreferences).toHaveBeenCalledWith(expect.anything(), "m1", {
        hide_amounts: true,
      }),
    );
    await fireEvent(screen.getByTestId("pref-haptics"), "valueChange", false);
    await waitFor(() =>
      expect(mockApi.updateMyPreferences).toHaveBeenCalledWith(expect.anything(), "m1", {
        haptics: false,
      }),
    );
  });

  it("shows the app lock picker (off by default)", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("member"));
    await renderWithProviders(<Preferences />);
    expect(await screen.findByTestId("pref-app-lock")).toBeTruthy();
  });
});

describe("admin-only screens", () => {
  it("household settings render for an admin", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("admin"));
    await renderWithProviders(<Household />);
    expect(await screen.findByTestId("household-name")).toBeTruthy();
    expect(screen.queryByText("Only household admins can change this.")).toBeNull();
  });

  it("household settings are blocked for a non-admin", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("member"));
    await renderWithProviders(<Household />);
    expect(await screen.findByText("Only household admins can change this.")).toBeTruthy();
    expect(screen.queryByTestId("household-name")).toBeNull();
  });

  it("members screen lists members for an admin", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("admin"));
    mockApi.listMembers.mockResolvedValue([
      {
        id: "m1",
        displayName: "Asha",
        role: "admin",
        color: "cat-home",
        avatarEmoji: null,
        isActive: true,
        hasLogin: true,
      },
    ]);
    await renderWithProviders(<Members />);
    expect(await screen.findByText("Create invite code")).toBeTruthy();
    expect(screen.getByLabelText("Asha, Admin")).toBeTruthy();
  });

  it("members screen is blocked for a non-admin", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("member"));
    await renderWithProviders(<Members />);
    expect(await screen.findByText("Only household admins can change this.")).toBeTruthy();
    expect(screen.queryByText("Create invite code")).toBeNull();
  });
});

describe("join form", () => {
  it("normalizes input, shows progress, and maps invite errors", async () => {
    await renderWithProviders(<JoinForm defaultName="Asha" />);
    const code = screen.getByLabelText("Invite code");
    await fireEvent.changeText(code, "abc-23");
    expect(code.props.value).toBe("ABC23");
    expect(screen.getByText("5 of 6 characters")).toBeTruthy();

    await fireEvent.changeText(code, "abc234");
    mockApi.joinHousehold.mockRejectedValue({ code: "invite_expired" });
    await fireEvent.press(screen.getByRole("button", { name: "Join household" }));
    expect(await screen.findByText("That code has expired. Ask for a new one.")).toBeTruthy();
    expect(mockApi.joinHousehold).toHaveBeenCalledWith(expect.anything(), "ABC234", "Asha");
  });
});
