import { currencyDecimals } from "@home-money/backend/money";
import { getTranslations } from "next-intl/server";
import { csvLine, plainAmount } from "@/lib/csv";
import { loadPageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";
import { fetchTxnPage, filterFromParams, type TxnCursor } from "@/lib/transactions";

export const dynamic = "force-dynamic";

/** Streams every transaction matching the page filters as CSV, using the signed-in user's session (RLS applies). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const query: Record<string, string> = Object.fromEntries(url.searchParams);
  const ctx = await loadPageContext(Promise.resolve(query));
  const t = await getTranslations("webTransactions");
  const client = await getSupabase();
  const filter = filterFromParams({
    range: ctx.range,
    member: ctx.memberId,
    category: ctx.params.category,
    wallet: ctx.params.wallet,
    kind: ctx.params.kind,
    q: ctx.params.q,
  });
  const decimals = currencyDecimals(ctx.currency);
  const header = csvLine([
    t("date"),
    t("kind"),
    t("category"),
    t("note"),
    t("member"),
    t("wallet"),
    t("toWallet"),
    t("paymentMethod"),
    t("amount"),
  ]);

  let cursor: TxnCursor | null = null;
  let started = false;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!started) {
        started = true;
        controller.enqueue(encoder.encode(`﻿${header}`));
      }
      const page = await fetchTxnPage(client, filter, cursor, 500);
      let out = "";
      for (const r of page.items) {
        out += csvLine(
          [
            r.occurredOn,
            r.kind,
            r.categoryName,
            r.note,
            r.memberName,
            r.walletName,
            r.toWalletName,
            r.paymentMethod,
            plainAmount(r.amountMinor, decimals),
          ],
          [2, 3, 4, 5, 6],
        );
      }
      if (out) controller.enqueue(encoder.encode(out));
      cursor = page.nextCursor;
      if (!cursor) controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions-${ctx.range.start}_${ctx.range.end}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
