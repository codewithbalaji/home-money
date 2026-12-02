import { exportHousehold } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";

import { getAppContext, getSupabase } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Full JSON backup of the household (one `export_household` RPC; RLS decides what the caller sees).
 * Money stays in minor units. The body is streamed in slices so a big household does not sit in one chunk.
 */
export async function GET() {
  const app = await getAppContext();
  if (!app.my) return new Response(null, { status: 401 });
  let bytes: Uint8Array;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(await exportHousehold(await getSupabase())));
  } catch {
    return new Response(null, { status: 500 });
  }
  const today = todayIn(app.my.household.timezone);
  const SLICE = 256 * 1024;
  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(bytes.slice(offset, offset + SLICE));
      offset += SLICE;
      if (offset >= bytes.length) controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="home-money-backup-${today}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
