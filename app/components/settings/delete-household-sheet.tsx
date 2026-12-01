import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { settingsErrorKey } from "../../lib/settings-screens/errors";
import { useRequestHouseholdDeletion } from "../../lib/settings-screens/hooks";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";
import { useToast } from "../toast";

/** Admin: type the household name to schedule deletion (7 days, cancellable). */
export function DeleteHouseholdSheet({
  visible,
  name,
  onClose,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const request = useRequestHouseholdDeletion();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setText("");
      setError(null);
    }
  }, [visible]);

  const submit = () =>
    request.mutate(text.trim(), {
      onSuccess: () => {
        toast.show({ message: t("mobileP4.householdDeletion.scheduled") });
        onClose();
      },
      onError: (e) => setError(t(settingsErrorKey(e))),
    });

  return (
    <Sheet visible={visible} onClose={onClose} title={t("mobileP4.householdDeletion.title")}>
      <View className="gap-4 pb-2">
        <Text className="font-sans text-body text-text-muted">
          {t("mobileP4.householdDeletion.body")}
        </Text>
        <TextField
          label={t("mobileP4.householdDeletion.nameLabel")}
          value={text}
          onChangeText={(v) => {
            setText(v);
            setError(null);
          }}
          placeholder={name}
          autoCorrect={false}
          error={error ?? undefined}
          testID="delete-household-name"
        />
        <Button
          variant="danger"
          label={t("mobileP4.householdDeletion.confirm")}
          onPress={submit}
          disabled={text.trim() === ""}
          loading={request.isPending}
        />
      </View>
    </Sheet>
  );
}
