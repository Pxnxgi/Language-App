import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Translator } from "@/features/translate/Translator";
import { AssistTabs } from "@/features/shell/AssistTabs";

export const metadata = { title: "Translate" };

export default async function TranslatePage() {
  const user = await requireUser();
  const history = await db.translationHistory.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 8 });
  return (
    <main className="page flex flex-col gap-3">
      <AssistTabs active="translate" />
      <h1 className="h1">Translate</h1>
      <Translator courseLang={user.activeLangId ?? "es"} history={history} />
    </main>
  );
}
