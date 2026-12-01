/** Normalizes what a person types into the code box: uppercase, no spaces, max 6. Zod-free (client safe). */
export function normalizeCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}
