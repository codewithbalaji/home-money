import { Text, View } from "react-native";
import { Button } from "./button";

/** One sentence + one action. No illustration. */
export function EmptyState({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="items-start gap-3 py-6">
      <Text className="font-sans text-body text-text">{message}</Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
    </View>
  );
}
