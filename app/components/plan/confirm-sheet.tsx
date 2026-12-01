import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { Button } from "../button";
import { Sheet } from "../sheet";

/** Destructive confirmation as a bottom sheet. */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  loading,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View className="gap-4">
        <Text className="font-sans text-body text-text">{message}</Text>
        <Button label={confirmLabel} variant="danger" onPress={onConfirm} loading={loading} />
        <Button label={t("mobile.common.cancel")} variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}
