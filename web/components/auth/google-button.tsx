"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function GoogleButton() {
  const t = useTranslations("webAuth");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    setError(false);
    // Lazy: keeps supabase-js (~70 KB gzip) out of the login first-load JS budget.
    const { createClient } = await import("@/lib/supabase/client");
    const { error: err } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (err) {
      setError(true);
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" size="lg" onClick={onClick} disabled={pending}>
        {t("google")}
      </Button>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {t("errors.googleFailed")}
        </p>
      ) : null}
    </div>
  );
}
