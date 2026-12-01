import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { floatingShadow, scrim } from "../lib/theme";

/** Bottom sheet: drag handle, max 90% height, floating shadow (the only layer allowed one). */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel={t("mobile.common.close")}
        onPress={onClose}
        className="flex-1 justify-end"
        style={{ backgroundColor: scrim }}
      >
        {/* Inner Pressable swallows taps so only the scrim closes the sheet. */}
        <Pressable
          accessible={false}
          className="rounded-t-card border border-border bg-surface px-4 pt-2"
          style={{
            maxHeight: height * 0.9,
            minHeight: 200,
            paddingBottom: insets.bottom + 16,
            ...floatingShadow,
          }}
        >
          <View className="mb-2 h-1 w-10 self-center rounded-full bg-border" />
          {title ? (
            <Text className="mb-2 font-inter-semibold text-section text-text">{title}</Text>
          ) : null}
          <View style={{ flexShrink: 1, minHeight: 120 }}>{children}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
