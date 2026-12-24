import { z } from "zod";

import { Empty, PageHeader } from "@/components/app/blocks";
import { CaseCard } from "@/components/app/case-card";
import { getI18n } from "@/i18n/server";
import { caseSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";

export default async function CasesPage() {
  const [{ t }, user, cases] = await Promise.all([getI18n(), getUser(), api("/cases", z.array(caseSchema))]);
  const teacher = user.role === "teacher";
  return (
    <>
      <PageHeader title={t.app.nav.cases} />
      <div className="space-y-5">
        {cases.map((item) => <CaseCard key={item.id} item={item} t={t.app} teacher={teacher} />)}
        {!cases.length && <Empty>{teacher ? t.app.cases.empty : t.app.cases.emptyStudent}</Empty>}
      </div>
    </>
  );
}
