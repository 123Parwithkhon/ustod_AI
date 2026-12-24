import { z } from "zod";

import { AutoRefresh } from "@/components/app/auto-refresh";
import { Empty, PageHeader } from "@/components/app/blocks";
import { SubmissionList } from "@/components/app/submission-list";
import { getI18n } from "@/i18n/server";
import { submissionSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";

export default async function CheckPage() {
  await requireRole("student");
  const [{ t }, submissions] = await Promise.all([getI18n(), api("/submissions", z.array(submissionSchema))]);
  const active = submissions.filter((item) => item.state !== "done");
  return (
    <>
      {active.some((item) => item.state === "analysing" || item.state === "grading") && <AutoRefresh />}
      <PageHeader title={t.app.nav.check} text={t.app.shield.studentText} />
      {active.length ? <SubmissionList items={active} t={t.app} showStudent={false} /> : <Empty>{t.app.shield.nothingToAnswer}</Empty>}
    </>
  );
}
