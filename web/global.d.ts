import type messages from "@home-money/backend/i18n/en.json";

declare module "next-intl" {
  interface AppConfig {
    Messages: typeof messages;
  }
}
