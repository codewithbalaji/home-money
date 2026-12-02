import { en } from "@home-money/backend/i18n";
import {
  DATE_FORMAT_OPTIONS,
  GOLD_UNITS,
  NUMBER_SYSTEMS,
  PAYMENT_METHODS,
  START_SCREENS,
  THEMES,
  VISIBILITY,
  WALLET_KINDS,
} from "../lib/settings-screens/options";

function lookup(key: string): unknown {
  return key
    .split(".")
    .reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
}

describe("settings option copy", () => {
  it("has a label for every dynamic option value", () => {
    const keys = [
      ...PAYMENT_METHODS.map((v) => `mobileSettings.payment.${v}`),
      ...THEMES.map((v) => `mobileSettings.theme.${v}`),
      ...START_SCREENS.map((v) => `mobileSettings.startScreen.${v}`),
      ...NUMBER_SYSTEMS.map((v) => `mobileSettings.numberSystem.${v}`),
      ...WALLET_KINDS.map((v) => `mobileSettings.walletKind.${v}`),
      ...GOLD_UNITS.map((v) => `mobileSettings.goldUnit.${v}`),
      ...VISIBILITY.map((v) => `mobileSettings.visibility.${v}`),
      ...["h12", "h24"].map((v) => `mobileSettings.timeFormat.${v}`),
      ...["admin", "member"].map((v) => `mobileSettings.members.role.${v}`),
      ...["monday", "sunday", "saturday"].map((v) => `mobileSettings.weekStart.${v}`),
      ...Array.from({ length: 12 }, (_, i) => `mobileSettings.months.${i + 1}`),
    ];
    expect(keys.filter((k) => typeof lookup(k) !== "string")).toEqual([]);
    expect(DATE_FORMAT_OPTIONS).toHaveLength(5);
  });
});
