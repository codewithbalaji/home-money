import { todayIn } from "@home-money/backend/dates";
import { currencyDecimals } from "@home-money/backend/money";
import { getTranslations } from "next-intl/server";

import { csvLine, plainAmount } from "@/lib/csv";
import { getAppContext, getSupabase } from "@/lib/session";
import { fetchTxnPage, type TxnCursor } from "@/lib/transactions";

export const dynamic = "force-dynamic";

/**
 * Every transaction the signed-in member can see, all time, as CSV (same columns as the Transactions
 * export, so the file can be imported back). Streams 500 rows at a time; RLS applies.
 */
export async function GET() {
  const app = await getAppContext();
  if (!app.my) return new Response(null, { status: 401 });
  const t = await getTranslations("webTransactions");
  const client = await getSupabase();
  const decimals = currencyDecimals(app.my.household.currency_code);
  const today = todayIn(app.my.household.timezone);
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
      const page = await fetchTxnPage(client, {}, cursor, 500);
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
      "Content-Disposition": `attachment; filename="transactions-all-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
