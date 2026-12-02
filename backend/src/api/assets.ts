import type { AssetKind, AssetStatus, HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export interface AssetRecord {
  id: string;
  kind: AssetKind;
  name: string;
  valueMinor: bigint;
  /** Gold only; decimal string with up to 3 decimals ("40.000"). */
  goldGrams: string | null;
  goldPurity: 22 | 24 | null;
  status: AssetStatus;
  rentCategoryId: string | null;
  valuedOn: string;
}

const ASSET_COLUMNS =
  "id, kind, name, value_minor, gold_grams, gold_purity, status, rent_category_id, valued_on";

interface RawAsset {
  id: string;
  kind: AssetKind;
  name: string;
  value_minor: number;
  gold_grams: number | null;
  gold_purity: number | null;
  status: AssetStatus;
  rent_category_id: string | null;
  valued_on: string;
}

function mapAsset(a: RawAsset): AssetRecord {
  return {
    id: a.id,
    kind: a.kind,
    name: a.name,
    valueMinor: fromDb(a.value_minor),
    goldGrams: a.gold_grams === null ? null : a.gold_grams.toFixed(3),
    goldPurity: a.gold_purity === 22 || a.gold_purity === 24 ? a.gold_purity : null,
    status: a.status,
    rentCategoryId: a.rent_category_id,
    valuedOn: a.valued_on,
  };
}

export async function listAssets(
  client: HomeMoneyClient,
  opts: { includeSold?: boolean } = {},
): Promise<AssetRecord[]> {
  let q = client.from("assets").select(ASSET_COLUMNS);
  if (!opts.includeSold) q = q.neq("status", "sold");
  return unwrap(await q.order("kind").order("name")).map(mapAsset);
}

export interface AssetInput {
  kind: AssetKind;
  name: string;
  /** Gold: omit to compute grams x the household gold rate for the purity. */
  valueMinor?: bigint;
  goldGrams?: string | number | null;
  goldPurity?: 22 | 24 | null;
  status?: AssetStatus;
  rentCategoryId?: string | null;
  /** Valuation date; defaults to today. */
  valuedOn?: string;
}

export async function createAsset(
  client: HomeMoneyClient,
  input: AssetInput,
): Promise<AssetRecord> {
  return mapAsset(
    unwrap(
      await client
        .from("assets")
        .insert({
          kind: input.kind,
          name: input.name,
          value_minor: toDb(input.valueMinor),
          gold_grams: input.goldGrams === undefined ? undefined : toGrams(input.goldGrams),
          gold_purity: input.goldPurity,
          status: input.status,
          rent_category_id: input.rentCategoryId ?? null,
          valued_on: input.valuedOn,
        })
        .select(ASSET_COLUMNS)
        .single(),
    ),
  );
}

function toGrams(v: string | number | null): number | null {
  return v === null ? null : Number(v);
}

export type AssetPatch = Partial<AssetInput>;

/** A new value (or valuation date) also records a point in the net-worth history. */
export async function updateAsset(
  client: HomeMoneyClient,
  id: string,
  patch: AssetPatch,
): Promise<AssetRecord> {
  return mapAsset(
    unwrap(
      await client
        .from("assets")
        .update({
          kind: patch.kind,
          name: patch.name,
          value_minor: toDb(patch.valueMinor),
          gold_grams: patch.goldGrams === undefined ? undefined : toGrams(patch.goldGrams),
          gold_purity: patch.goldPurity,
          status: patch.status,
          rent_category_id: patch.rentCategoryId,
          valued_on: patch.valuedOn,
        })
        .eq("id", id)
        .select(ASSET_COLUMNS)
        .single(),
    ),
  );
}

export async function deleteAsset(client: HomeMoneyClient, id: string): Promise<void> {
  unwrap(await client.from("assets").delete().eq("id", id).select("id").single());
}

export interface AssetValuationPoint {
  valuedOn: string;
  valueMinor: bigint;
}

export async function listAssetValuations(
  client: HomeMoneyClient,
  assetId: string,
): Promise<AssetValuationPoint[]> {
  return unwrap(
    await client
      .from("asset_valuations")
      .select("valued_on, value_minor")
      .eq("asset_id", assetId)
      .order("valued_on"),
  ).map((v) => ({ valuedOn: v.valued_on, valueMinor: fromDb(v.value_minor) }));
}

/**
 * Admin only. Stores the gold rates (minor units per gram; omit one to keep it), revalues every
 * non-sold gold asset (grams x rate) and writes today's valuation. Returns how many assets changed.
 */
export async function updateGoldRate(
  client: HomeMoneyClient,
  rates: { rate22kMinorPerG?: bigint; rate24kMinorPerG?: bigint },
): Promise<number> {
  return unwrap(
    await client.rpc("update_gold_rate", {
      p_rate_22k: toDb(rates.rate22kMinorPerG),
      p_rate_24k: toDb(rates.rate24kMinorPerG),
    }),
  );
}

export interface NetWorthPoint {
  month: string; // first day of month; values are as of the month end
  propertyMinor: bigint;
  goldMinor: bigint;
  savingsMinor: bigint;
  investmentMinor: bigint;
  vehicleMinor: bigint;
  otherMinor: bigint;
  assetsMinor: bigint;
  debtsMinor: bigint;
  netMinor: bigint;
}

export async function netWorthSeries(
  client: HomeMoneyClient,
  range: { from: string; to: string },
): Promise<NetWorthPoint[]> {
  return unwrap(await client.rpc("net_worth_series", { p_from: range.from, p_to: range.to })).map(
    (r) => ({
      month: r.month,
      propertyMinor: fromDb(r.property_minor),
      goldMinor: fromDb(r.gold_minor),
      savingsMinor: fromDb(r.savings_minor),
      investmentMinor: fromDb(r.investment_minor),
      vehicleMinor: fromDb(r.vehicle_minor),
      otherMinor: fromDb(r.other_minor),
      assetsMinor: fromDb(r.assets_minor),
      debtsMinor: fromDb(r.debts_minor),
      netMinor: fromDb(r.net_minor),
    }),
  );
}
