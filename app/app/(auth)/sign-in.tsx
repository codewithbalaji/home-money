import { Link } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { Button } from "../../components/button";
import { GoogleButton } from "../../components/google-button";
import { Screen } from "../../components/screen";
import { TextField } from "../../components/text-field";
import { type FieldErrors, fieldErrors, signInSchema } from "../../lib/auth/schemas";
import { getSupabase } from "../../lib/supabase";

export default function SignIn() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setFormError(null);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    const { error } = await getSupabase().auth.signInWithPassword(parsed.data);
    setBusy(false);
    // Guard in app/_layout.tsx moves us on when the session arrives.
    if (error) setFormError(error.message);
  };

  const err = (key: string) => (errors[key] ? t(errors[key]) : undefined);
  return (
    <Screen title={t("mobile.auth.signInTitle")}>
      <Text className="font-sans text-body text-text-muted">{t("mobile.auth.signInSubtitle")}</Text>
      <GoogleButton onError={setFormError} />
      <Text className="text-center font-sans text-small text-text-muted">
        {t("mobile.auth.or")}
      </Text>
      <View className="gap-4">
        <TextField
          label={t("mobile.auth.email")}
          value={email}
          onChangeText={setEmail}
          error={err("email")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <TextField
          label={t("mobile.auth.password")}
          value={password}
          onChangeText={setPassword}
          error={err("password")}
          secureTextEntry
          autoComplete="current-password"
        />
        {formError ? (
          <Text accessibilityRole="alert" className="font-sans text-small text-danger">
            {formError}
          </Text>
        ) : null}
        <Button label={t("mobile.auth.signIn")} onPress={submit} loading={busy} />
      </View>
      <View className="gap-1">
        <Link href="/sign-up" className="min-h-12 py-3 font-inter-medium text-body text-primary">
          {t("mobile.auth.noAccount")}
        </Link>
        <Link href="/join" className="min-h-12 py-3 font-inter-medium text-body text-primary">
          {t("mobile.auth.haveCode")}
        </Link>
      </View>
    </Screen>
  );
}
