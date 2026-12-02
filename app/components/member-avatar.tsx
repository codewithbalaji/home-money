import { Text, View } from "react-native";

/** Initial (or the member's chosen emoji) on a neutral circle. Keep the name nearby. */
export function MemberAvatar({
  name,
  emoji,
  size = 32,
}: {
  name: string;
  emoji?: string | null | undefined;
  size?: 24 | 32 | 40;
}) {
  const glyph = emoji || name.trim().charAt(0).toUpperCase();
  return (
    <View
      accessibilityLabel={name}
      className="items-center justify-center rounded-full bg-surface-muted"
      style={{ width: size, height: size }}
    >
      <Text className="font-inter-semibold text-text" style={{ fontSize: size * 0.45 }}>
        {glyph}
      </Text>
    </View>
  );
}
