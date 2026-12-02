import {
  dehydrate,
  hydrate,
  MutationCache,
  onlineManager,
  QueryClient,
} from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { ConnectionRetry } from "../components/connection-retry";
import { OfflineBanner } from "../components/offline-banner";
import { TransactionRow } from "../components/transaction-row";
import { runSignOut } from "../lib/auth/auth-provider";
import { resolveRoute } from "../lib/auth/route";
import { OFFLINE } from "../lib/offline/keys";
import {
  markQueued,
  onQueueFailure,
  registerOfflineDefaults,
  reportQueueFailure,
  useQueuedTransactionIds,
} from "../lib/offline/queue";
import type { QuickAddInput, QuickAddSource } from "../lib/quick-add/types";
import { renderWithProviders } from "./test-utils";

jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));

const input: QuickAddInput = {
  kind: "expense",
  amountMinor: 15000n,
  memberId: "m1",
  occurredOn: "2026-12-01",
  note: null,
  categoryId: "c1",
  walletId: "w1",
  fromWalletId: null,
  toWalletId: null,
};

function fakeSource() {
  const saved = new Map<string, QuickAddInput>();
  const src: QuickAddSource = {
    load: jest.fn(),
    // Idempotent like the api source: a replayed id is a no-op.
    save: jest.fn(async (i, id) => {
      saved.set(id as string, i);
      return { id: id as string };
    }),
    get: jest.fn(),
    update: jest.fn(async () => {}),
    remove: jest.fn(async () => {}),
    restore: jest.fn(async () => {}),
  };
  return { src, saved };
}

function newClient(src: QuickAddSource) {
  const qc = new QueryClient({ mutationCache: new MutationCache() });
  registerOfflineDefaults(qc, { source: () => src, client: () => ({}) as never });
  qc.mount(); // resumes paused mutations when onlineManager flips back online
  return qc;
}

afterEach(() => onlineManager.setOnline(true));

describe("offline queue", () => {
  it("pauses while offline and replays in order when back online", async () => {
    const { src } = fakeSource();
    const qc = newClient(src);
    onlineManager.setOnline(false);
    const create = qc.getMutationCache().build(qc, { mutationKey: OFFLINE.create });
    const p1 = create.execute({ id: "t1", input });
    const upd = qc.getMutationCache().build(qc, { mutationKey: OFFLINE.update });
    const p2 = upd.execute({ id: "t1", input });
    await act(async () => {});
    expect(src.save).not.toHaveBeenCalled();
    expect(create.state.isPaused).toBe(true);

    onlineManager.setOnline(true);
    await act(async () => {
      await Promise.all([p1, p2]);
    });
    expect(src.save).toHaveBeenCalledWith(input, "t1");
    expect(src.update).toHaveBeenCalledWith("t1", input);
    const order = [
      (src.save as jest.Mock).mock.invocationCallOrder[0],
      (src.update as jest.Mock).mock.invocationCallOrder[0],
    ];
    expect(order[0]).toBeLessThan(order[1] as number);
  });

  it("resumes a persisted (dehydrated) paused mutation after restart, creating once", async () => {
    const { src, saved } = fakeSource();
    const qc = newClient(src);
    onlineManager.setOnline(false);
    const m = qc.getMutationCache().build(qc, { mutationKey: OFFLINE.create });
    void m.execute({ id: "t9", input }).catch(() => {});
    await act(async () => {});

    // "Restart": a fresh client rebuilt from the dehydrated state; only defaults know the function.
    const dehydrated = dehydrate(qc);
    expect(dehydrated.mutations).toHaveLength(1);
    const qc2 = newClient(src);
    hydrate(qc2, dehydrated);
    onlineManager.setOnline(true);
    await act(async () => {
      await qc2.resumePausedMutations();
      // a duplicate replay of the same id stays one row
      await qc2
        .getMutationCache()
        .build(qc2, { mutationKey: OFFLINE.create })
        .execute({ id: "t9", input });
    });
    expect(saved.size).toBe(1);
    expect(saved.get("t9")).toEqual(input);
  });

  it("reports a replay that the server rejected (not network errors)", async () => {
    const failures: unknown[] = [];
    const off = onQueueFailure((f) => failures.push(f));
    const fake = { options: { mutationKey: OFFLINE.create }, state: { variables: { id: "x" } } };
    markQueued(fake as never);
    reportQueueFailure(new Error("network request failed"), fake as never);
    expect(failures).toHaveLength(0);
    reportQueueFailure(new Error("not_found"), fake as never);
    expect(failures).toHaveLength(1);
    off();
  });
});

function Probe() {
  const ids = useQueuedTransactionIds();
  return <Text>{[...ids].join(",") || "none"}</Text>;
}

describe("pending badge and banner", () => {
  const tx = {
    id: "t1",
    kind: "expense" as const,
    amountMinor: 100n,
    category: null,
    note: null,
    memberName: "Mom",
    walletLabel: "UPI",
    occurredOn: "2026-12-01",
    memberId: "m1",
  };
  it("TransactionRow shows a text Pending badge only when queued", async () => {
    await renderWithProviders(<TransactionRow tx={tx} pending />);
    expect(screen.getByText("Pending")).toBeTruthy();
  });
  it("no badge when synced", async () => {
    await renderWithProviders(<TransactionRow tx={tx} />);
    expect(screen.queryByText("Pending")).toBeNull();
  });
  it("lists queued ids and the banner counts them while offline", async () => {
    const { src } = fakeSource();
    const qc = newClient(src);
    onlineManager.setOnline(false);
    const m = qc.getMutationCache().build(qc, { mutationKey: OFFLINE.create });
    void m.execute({ id: "q1", input }).catch(() => {});
    await renderWithProviders(
      <>
        <Probe />
        <OfflineBanner />
      </>,
      { client: qc },
    );
    await waitFor(() => expect(screen.getByText("q1")).toBeTruthy());
    expect(screen.getByText(/You're offline\. 1 entry waits to sync/)).toBeTruthy();
  });
});

describe("sign-out", () => {
  it("unregisters the push token before signing out", async () => {
    const calls: string[] = [];
    await runSignOut({
      unregister: async () => void calls.push("unregister"),
      signOut: async () => void calls.push("signOut"),
      clear: () => calls.push("clear"),
    });
    expect(calls).toEqual(["unregister", "signOut", "clear"]);
  });
  it("still signs out when unregistering fails", async () => {
    const signOut = jest.fn(async () => {});
    await runSignOut({
      unregister: async () => {
        throw new Error("offline");
      },
      signOut,
      clear: () => {},
    });
    expect(signOut).toHaveBeenCalled();
  });
});

describe("offline at launch", () => {
  it("signed in with no cached context and no network routes to the retry screen", () => {
    expect(resolveRoute({ userId: "u" }, undefined, true)).toBe("offline");
    expect(resolveRoute({ userId: "u" }, undefined, false)).toBe("loading");
    expect(resolveRoute({ userId: "u" }, { householdId: "h" }, true)).toBe("(tabs)");
  });
  it("the retry screen offers Try again", async () => {
    const onRetry = jest.fn();
    await renderWithProviders(<ConnectionRetry onRetry={onRetry} onSignOut={() => {}} />);
    expect(screen.getByText("No connection")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Try again"));
    expect(onRetry).toHaveBeenCalled();
  });
});
