import { en as messages } from "@home-money/backend/i18n";
import { getRequestConfig } from "next-intl/server";

// English only for now; add locale resolution here when more languages ship.
export default getRequestConfig(async () => ({ locale: "en", messages }));
