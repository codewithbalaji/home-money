import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, renderHook, screen, waitFor } from "@testing-library/react-native";
import { DeleteAccountSheet } from "../components/settings/delete-account-sheet";
import { DeleteHouseholdSheet } from "../components/settings/delete-household-sheet";
import { DeletionBanner } from "../components/settings/deletion-banner";
import { txKeys } from "../lib/data/optimistic";
import { deletionDate, isDeleteConfirmed } from "../lib/settings-screens/account";
import { settingsErrorKey } from "../lib/settings-screens/errors";
import { useUpdateMember } from "../lib/settings-screens/hooks";
import { makeContext } from "./settings-fixtures";
import { renderWithProviders } from "./test-utils";

const mockApi = {
  getMyContext: jest.fn(),
  getAccountDeletionBlocker: jest.fn(),
  deleteMyAccount: jest.fn(),
  requestHouseholdDeletion: jest.fn(),
  cancelHouseholdDeletion: jest.fn(),
  updateMember: jest.fn(),
};
jest.mock("@home-money/backend/api", () => ({
  ...jest.requireActual("@home-money/backend/api"),
  getMyContext: (...a: unknown[]) => mockApi.getMyContext(...a),
  getAccountDeletionBlocker: (...a: unknown[]) => mockApi.getAccountDeletionBlocker(...a),
  deleteMyAccount: (...a: unknown[]) => mockApi.deleteMyAccount(...a),
  requestHouseholdDeletion: (...a: unknown[]) => mockApi.requestHouseholdDeletion(...a),
  cancelHouseholdDeletion: (...a: unknown[]) => mockApi.cancelHouseholdDeletion(...a),
  updateMember: (...a: unknown[]) => mockApi.updateMember(...a),
}));
jest.mock("../lib/settings-screens/client", () => ({ api: () => ({}) }));
jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));

beforeEach(() => {
  for (const fn of Object.values(mockApi)) fn.mockReset();
});

describe("pure helpers", () => {
  it("maps api error codes to friendly messages", () => {
    expect(settingsErrorKey({ code: "last_admin" })).toBe("mobileP4.errors.lastAdmin");
    expect(settingsErrorKey({ code: "not_admin" })).toBe("mobileP4.errors.notAdmin");
    expect(settingsErrorKey({ code: "name_mismatch" })).toBe("mobileP4.errors.nameMismatch");
  });
  it("needs DELETE typed; household purge is 7 days after the request", () => {
    expect(isDeleteConfirmed("DELETE")).toBe(true);
    expect(isDeleteConfirmed("delete")).toBe(false);
    expect(deletionDate("2026-12-01T10:00:00Z")).toBe("2026-12-08");
  });
  it("note search is part of the history cache key and optional", () => {
    expect(txKeys.history("all", "all")).toEqual(["transactions", "history", "all", "all", ""]);
    expect(txKeys.history("all", "all", "tea")[4]).toBe("tea");
  });
});

describe("delete my account", () => {
  it("last admin: explains they must promote someone and offers no delete", async () => {
    mockApi.getAccountDeletionBlocker.mockResolvedValue("last_admin");
    await renderWithProviders(
      <DeleteAccountSheet visible onClose={() => {}} onDeleted={jest.fn()} />,
    );
    expect(await screen.findByText(/only admin/)).toBeTruthy();
    expect(screen.queryByLabelText("Delete account")).toBeNull();
    expect(mockApi.deleteMyAccount).not.toHaveBeenCalled();
  });
  it("needs DELETE typed, then deletes and signs out", async () => {
    mockApi.getAccountDeletionBlocker.mockResolvedValue(null);
    mockApi.deleteMyAccount.mockResolvedValue(undefined);
    const onDeleted = jest.fn();
    await renderWithProviders(
      <DeleteAccountSheet visible onClose={() => {}} onDeleted={onDeleted} />,
    );
    const field = await screen.findByTestId("delete-account-confirm");
    await waitFor(() => expect(mockApi.getAccountDeletionBlocker).toHaveBeenCalled());
    await fireEvent.changeText(field, "nope");
    expect(screen.getByLabelText("Delete account").props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(field, "DELETE");
    await fireEvent.press(screen.getByLabelText("Delete account"));
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(mockApi.deleteMyAccount).toHaveBeenCalled();
  });
  it("a last_admin error from the server shows the blocked message", async () => {
    mockApi.getAccountDeletionBlocker.mockResolvedValue(null);
    mockApi.deleteMyAccount.mockRejectedValue({ code: "last_admin" });
    await renderWithProviders(
      <DeleteAccountSheet visible onClose={() => {}} onDeleted={jest.fn()} />,
    );
    const field = await screen.findByTestId("delete-account-confirm");
    await waitFor(() => expect(mockApi.getAccountDeletionBlocker).toHaveBeenCalled());
    await fireEvent.changeText(field, "DELETE");
    await fireEvent.press(screen.getByLabelText("Delete account"));
    expect(await screen.findByText(/only admin/)).toBeTruthy();
  });
});

describe("household deletion", () => {
  it("sends the typed name; name_mismatch shows a friendly error", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("admin"));
    mockApi.requestHouseholdDeletion.mockRejectedValue({ code: "name_mismatch" });
    await renderWithProviders(<DeleteHouseholdSheet visible name="Test Home" onClose={() => {}} />);
    await fireEvent.changeText(screen.getByTestId("delete-household-name"), "Wrong");
    await fireEvent.press(screen.getByLabelText("Schedule deletion"));
    expect(await screen.findByText("That name doesn't match the household name.")).toBeTruthy();
    expect(mockApi.requestHouseholdDeletion).toHaveBeenCalledWith(expect.anything(), "Wrong");
  });
  it("banner shows the purge date and lets an admin cancel", async () => {
    mockApi.getMyContext.mockResolvedValue({
      ...makeContext("admin"),
      deletionRequestedAt: "2026-12-01T10:00:00Z",
    });
    mockApi.cancelHouseholdDeletion.mockResolvedValue(undefined);
    await renderWithProviders(<DeletionBanner />);
    expect(await screen.findByText(/Household will be deleted on/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Cancel deletion"));
    await waitFor(() => expect(mockApi.cancelHouseholdDeletion).toHaveBeenCalled());
  });
  it("no banner when nothing is scheduled", async () => {
    mockApi.getMyContext.mockResolvedValue(makeContext("admin"));
    await renderWithProviders(<DeletionBanner />);
    await waitFor(() => expect(mockApi.getMyContext).toHaveBeenCalled());
    expect(screen.queryByTestId("deletion-banner")).toBeNull();
  });
});

describe("member update", () => {
  it("goes through the api updateMember", async () => {
    mockApi.updateMember.mockResolvedValue({});
    const client = new QueryClient();
    const { result } = await renderHook(() => useUpdateMember(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await result.current.mutateAsync({ id: "m1", patch: { displayName: "Mom" } });
    expect(mockApi.updateMember).toHaveBeenCalledWith(expect.anything(), "m1", {
      displayName: "Mom",
    });
  });
});
