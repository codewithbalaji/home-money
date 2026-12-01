import { Link } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { Button } from "../../components/button";
import { GoogleButton } from "../../components/google-button";
import { Screen } from "../../components/screen";
import { TextField } from "../../components/text-field";
import {
  type FieldErrors,
  fieldErrors,
  MIN_PASSWORD_LENGTH,
  signUpSchema,
} from "../../lib/auth/schemas";
import { getSupabase } from "../../lib/supabase";

export default function SignUp() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setFormError(null);
    setNotice(null);
    const parsed = signUpSchema.safeParse({ email, password, confirm });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    const { data, error } = await getSupabase().auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setBusy(false);
    if (error) return setFormError(error.message);
    // With email confirmation on there is no session yet; otherwise the guard takes over.
    if (!data.session) setNotice(t("mobile.auth.checkEmail"));
  };

  const err = (key: string) =>
    errors[key] ? t(errors[key], { min: MIN_PASSWORD_LENGTH }) : undefined;
  return (
    <Screen title={t("mobile.auth.signUpTitle")}>
      <Text className="font-sans text-body text-text-muted">{t("mobile.auth.signUpSubtitle")}</Text>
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
          autoComplete="new-password"
        />
        <TextField
          label={t("mobile.auth.confirmPassword")}
          value={confirm}
          onChangeText={setConfirm}
          error={err("confirm")}
          secureTextEntry
          autoComplete="new-password"
        />
        {formError ? (
          <Text accessibilityRole="alert" className="font-sans text-small text-danger">
            {formError}
          </Text>
        ) : null}
        {notice ? <Text className="font-sans text-small text-text">{notice}</Text> : null}
        <Button label={t("mobile.auth.signUp")} onPress={submit} loading={busy} />
      </View>
      <Link href="/sign-in" className="min-h-12 py-3 font-inter-medium text-body text-primary">
        {t("mobile.auth.haveAccount")}
      </Link>
    </Screen>
  );
}
