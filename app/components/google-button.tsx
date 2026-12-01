import { useState } from "react";
import { useTranslation } from "react-i18next";
import { signInWithGoogle } from "../lib/auth/oauth";
import { Button } from "./button";

/** Big "Continue with Google" button; the route guard reacts to the resulting session. */
export function GoogleButton({ onError }: { onError: (message: string | null) => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const press = async () => {
    onError(null);
    setBusy(true);
    try {
      if ((await signInWithGoogle()) === "cancelled")
        onError(t("mobile.auth.errors.oauthCancelled"));
    } catch {
      onError(t("mobile.auth.errors.generic"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      variant="secondary"
      label={t("mobile.auth.google")}
      onPress={press}
      loading={busy}
      className="min-h-16"
    />
  );
}
