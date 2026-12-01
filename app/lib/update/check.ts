export const RELEASES_API =
  "https://api.github.com/repos/codewithbalaji/home-money/releases/latest";
const RELEASE_PAGE_PREFIX = "https://github.com/codewithbalaji/home-money/";
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface Release {
  tag: string;
  url: string;
}

/** "v1.2.3" / "app-v1.2.3" / "1.2.3" -> [1,2,3]; anything else -> null. Pre-release suffixes are not "newer". */
export function parseVersion(text: string): [number, number, number] | null {
  const m = /^(?:app-)?v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** True when `tag` (a release tag) is strictly newer than the running app version. */
export function isNewerVersion(tag: string, current: string): boolean {
  const a = parseVersion(tag);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return (a[i] as number) > (b[i] as number);
  }
  return false;
}

/** Latest release from GitHub's public API (no token). Null on any failure: it is only a nudge. */
export async function fetchLatestRelease(fetcher: typeof fetch = fetch): Promise<Release | null> {
  try {
    const res = await fetcher(RELEASES_API, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return null;
    const body = (await res.json()) as { tag_name?: unknown; html_url?: unknown };
    if (typeof body.tag_name !== "string" || typeof body.html_url !== "string") return null;
    if (!body.html_url.startsWith(RELEASE_PAGE_PREFIX)) return null;
    return { tag: body.tag_name, url: body.html_url };
  } catch {
    return null;
  }
}

export interface CheckStore {
  get(): Promise<{ at: number; release: Release | null } | null>;
  set(v: { at: number; release: Release | null }): Promise<void>;
}

/**
 * At most one network check per day (the result is remembered, so the banner survives restarts).
 * Returns the release only when it is newer than `current`.
 */
export async function checkForUpdate(
  current: string,
  store: CheckStore,
  now = Date.now(),
  fetcher: typeof fetch = fetch,
): Promise<Release | null> {
  let saved: Awaited<ReturnType<CheckStore["get"]>> = null;
  try {
    saved = await store.get();
  } catch {
    saved = null;
  }
  let release: Release | null;
  if (saved && now - saved.at < CHECK_INTERVAL_MS) {
    release = saved.release;
  } else {
    release = await fetchLatestRelease(fetcher);
    if (release) await store.set({ at: now, release }).catch(() => {});
    else release = saved?.release ?? null; // offline: keep showing what we last learned
  }
  return release && isNewerVersion(release.tag, current) ? release : null;
}
