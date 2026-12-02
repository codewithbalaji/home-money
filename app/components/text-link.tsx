import { Link, type LinkProps } from "expo-router";
import { Text } from "react-native";

/**
 * Inline text link. expo-router's <Link> isn't a NativeWind css-interop component, so a
 * `className` on it is dropped (default black text). Style a Text child via `asChild` instead.
 */
export function TextLink({ href, label }: { href: LinkProps["href"]; label: string }) {
  return (
    <Link href={href} asChild>
      <Text
        accessibilityRole="link"
        className="min-h-12 py-3 font-inter-medium text-body text-primary"
      >
        {label}
      </Text>
    </Link>
  );
}
