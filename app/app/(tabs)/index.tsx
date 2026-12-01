import { useTranslation } from "react-i18next";
import { PlaceholderScreen } from "../../components/placeholder-screen";

export default function Home() {
  const { t } = useTranslation();
  return <PlaceholderScreen title={t("mobile.home.title")} />;
}
