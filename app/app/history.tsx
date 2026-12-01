import { useTranslation } from "react-i18next";
import { PlaceholderScreen } from "../components/placeholder-screen";

export default function History() {
  const { t } = useTranslation();
  return <PlaceholderScreen title={t("mobile.history.title")} />;
}
