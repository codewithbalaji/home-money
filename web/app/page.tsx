import { getTranslations } from "next-intl/server";

import { HelloCard } from "@/components/hello-card";

export default async function HomePage() {
  const t = await getTranslations("hello");
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <HelloCard title={t("title")} body={t("body")} />
    </main>
  );
}
