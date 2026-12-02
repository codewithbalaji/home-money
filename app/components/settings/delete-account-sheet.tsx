import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import {
  accountDeletionBlocker,
  DELETE_WORD,
  deleteAccount,
  isDeleteConfirmed,
} from "../../lib/settings-screens/account";
import { settingsErrorKey } from "../../lib/settings-screens/errors";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";

/**
 * Delete my account: checks the blocker first (the only admin must promote someone), then needs
 * DELETE typed. `onDeleted` signs out locally.
 */
export function DeleteAccountSheet({
  visible,
  onClose,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setBlocked(null);
    setText("");
    setError(null);
    accountDeletionBlocker()
      .then((b) => setBlocked(b === "last_admin"))
      .catch(() => setBlocked(false)); // the delete call re-checks on the server
  }, [visible]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      await onDeleted();
    } catch (e) {
      const key = settingsErrorKey(e);
      setBlocked(key === "mobileP4.errors.lastAdmin" ? true : blocked);
      setError(t(key === "mobileSettings.errors.generic" ? "mobileP4.deleteAccount.failed" : key));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t("mobileP4.deleteAccount.title")}>
      <View className="gap-4 pb-2">
        {blocked ? (
          <Text accessibilityRole="alert" className="font-sans text-body text-text">
            {t("mobileP4.deleteAccount.blocked")}
          </Text>
        ) : (
          <>
            <Text className="font-sans text-body text-text-muted">
              {t("mobileP4.deleteAccount.body")}
            </Text>
            <TextField
              label={t("mobileP4.deleteAccount.typeToConfirm", { word: DELETE_WORD })}
              value={text}
              onChangeText={setText}
              autoCapitalize="characters"
              autoCorrect={false}
              testID="delete-account-confirm"
            />
            {error ? (
              <Text accessibilityRole="alert" className="font-sans text-small text-danger">
                {error}
              </Text>
            ) : null}
            <Button
              variant="danger"
              label={t("mobileP4.deleteAccount.confirm")}
              onPress={submit}
              disabled={blocked === null || !isDeleteConfirmed(text)}
              loading={busy}
            />
          </>
        )}
        <Button variant="ghost" label={t("mobileP4.deleteAccount.cancel")} onPress={onClose} />
      </View>
    </Sheet>
  );
}
