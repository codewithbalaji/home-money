/** i18n key for an API/settings error (toast copy). */
export function settingsErrorKey(error: unknown): string {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  switch (code) {
    case "currency_locked":
      return "mobileSettings.errors.currencyLocked";
    case "last_admin":
      return "mobileP4.errors.lastAdmin";
    case "name_mismatch":
      return "mobileP4.errors.nameMismatch";
    case "not_admin":
      return "mobileP4.errors.notAdmin";
    case "forbidden":
      return "mobileSettings.errors.notAllowed";
    case "conflict":
      return "mobileSettings.errors.conflict";
    default:
      return "mobileSettings.errors.generic";
  }
}
