import { useTranslation } from "react-i18next";
import { PlaceholderScreen } from "../../components/placeholder-screen";

export default function Report() {
  const { t } = useTranslation();
  return <PlaceholderScreen title={t("mobile.report.title")} />;
}
