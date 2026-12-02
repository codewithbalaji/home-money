import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { useSettings } from "../lib/settings";

export type AmountKind = "income" | "expense" | "transfer";
export type AmountSize = "small" | "body" | "stat" | "hero";

const SIZE_CLASS: Record<AmountSize, string> = {
  small: "text-small",
  body: "text-body",
  stat: "text-stat",
  hero: "text-hero",
};
const KIND_CLASS: Record<AmountKind, string> = {
  income: "text-income",
  expense: "text-text",
  transfer: "text-text-muted",
};

/** Sign + colour by kind (never colour alone), tabular figures, honours "hide amounts". */
export function AmountText({
  minor,
  kind,
  size = "body",
  signed = true,
  hidden,
  className = "",
}: {
  minor: bigint;
  kind: AmountKind;
  size?: AmountSize;
  /** Show the +/− sign (lists). Off for plain totals. */
  signed?: boolean;
  /** Override the member's hide-amounts preference. */
  hidden?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const hide = hidden ?? settings.hideAmounts;
  const body = hide
    ? settings.masked()
    : settings.money(minor < 0n ? -minor : minor, { ignoreHide: true });
  const text = hide ? body : `${signed ? SIGN[kind] : ""}${body}`;
  const label = hide
    ? t("mobile.common.hiddenAmount")
    : t(`mobile.amount.${kind}Label`, { amount: text });
  return (
    <Text
      accessibilityLabel={label}
      className={`font-inter-semibold ${SIZE_CLASS[size]} ${KIND_CLASS[kind]} ${className}`}
      style={{ fontVariant: ["tabular-nums"] }}
    >
      {text}
    </Text>
  );
}

const MINUS = "\u2212"; // U+2212, never an ASCII hyphen
const SIGN: Record<AmountKind, string> = { expense: MINUS, income: "+", transfer: "" };
