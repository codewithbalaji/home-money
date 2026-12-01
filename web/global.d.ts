import type { Messages } from "@home-money/backend/i18n";

declare module "next-intl" {
  interface AppConfig {
    Messages: Messages;
  }
}
