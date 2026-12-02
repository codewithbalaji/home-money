#!/usr/bin/env node
// Bundle budgets (docs/ARCHITECTURE.md section 7, AGENTS.md free-tier limits).
//   (a) every route's first-load JS <= 200 KB gzip, from `next build` (.next/diagnostics/route-bundle-stats.json)
//   (b) Cloudflare worker <= 3 MiB gzip, measured after `opennextjs-cloudflare build`
//       with `wrangler deploy --dry-run` (falls back to gzipping .open-next/worker.js + chunks)
// Usage: node scripts/check-bundle.mjs [--routes] [--worker]   (no flag = routes, plus worker if built)
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const ROUTE_LIMIT = 200 * 1024;
const WORKER_LIMIT = 3 * 1024 * 1024;
const args = new Set(process.argv.slice(2));
const wantRoutes = args.has("--routes") || !args.has("--worker");
const wantWorker =
  args.has("--worker") || (!args.has("--routes") && existsSync(".open-next/worker.js"));

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
let failed = false;

function checkRoutes() {
  const statsPath = ".next/diagnostics/route-bundle-stats.json";
  if (!existsSync(statsPath)) {
    console.error(`${statsPath} not found. Run \`next build\` first.`);
    process.exit(1);
  }
  const stats = JSON.parse(readFileSync(statsPath, "utf8"));
  const cache = new Map();
  const gz = (path) => {
    if (!cache.has(path)) cache.set(path, gzipSync(readFileSync(path)).length);
    return cache.get(path);
  };
  console.log(`First-load JS per route (gzip, limit ${kb(ROUTE_LIMIT)}):`);
  for (const { route, firstLoadChunkPaths } of stats) {
    const size = firstLoadChunkPaths
      .filter((p) => p.endsWith(".js"))
      .reduce((sum, p) => sum + gz(p), 0);
    const ok = size <= ROUTE_LIMIT;
    if (!ok) failed = true;
    console.log(`  ${ok ? "ok  " : "FAIL"} ${route.padEnd(24)} ${kb(size)}`);
  }
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function checkWorker() {
  if (!existsSync(".open-next/worker.js")) {
    console.error("`.open-next/worker.js` not found. Run `pnpm build:cf` first.");
    process.exit(1);
  }
  let size;
  try {
    const out = execFileSync(
      "pnpm",
      ["exec", "wrangler", "deploy", "--dry-run", "--outdir", ".wrangler/dry-run"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const m = /gzip:\s*([\d.]+)\s*KiB/i.exec(out);
    if (m) size = Math.round(Number(m[1]) * 1024);
  } catch (e) {
    console.warn(
      `wrangler dry-run failed (${e.message.split("\n")[0]}); measuring files directly.`,
    );
  }
  if (size === undefined) {
    // Fallback: gzip every JS/WASM file the worker bundles (upper bound; handler lives in .open-next/).
    size = walk(".open-next")
      .filter((p) => /\.(m?js|wasm)$/.test(p) && !p.includes("/assets/"))
      .reduce((sum, p) => sum + gzipSync(readFileSync(p)).length, 0);
  }
  const ok = size <= WORKER_LIMIT;
  if (!ok) failed = true;
  console.log(
    `Worker bundle (gzip): ${ok ? "ok  " : "FAIL"} ${(size / 1024 / 1024).toFixed(2)} MiB / 3 MiB limit`,
  );
}

if (wantRoutes) checkRoutes();
if (wantWorker) checkWorker();
process.exit(failed ? 1 : 0);
