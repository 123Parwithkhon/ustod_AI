import { z } from "zod";

import { Empty, PageHeader } from "@/components/app/blocks";
import { SubmissionList } from "@/components/app/submission-list";
import { getI18n } from "@/i18n/server";
import { submissionSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";

export default async function ShieldPage() {
  await requireRole("teacher");
  const [{ t }, submissions] = await Promise.all([getI18n(), api("/submissions", z.array(submissionSchema))]);
  const text = t.app.shield;
  const toReview = submissions.filter((item) => item.review_status === "pending");
  const others = submissions.filter((item) => item.review_status !== "pending");
  return (
    <>
      <PageHeader title={t.app.nav.shield} text={text.teacherText} />
      <h2 className="mb-3 text-xl font-semibold">{text.toReview}: {toReview.length}</h2>
      {toReview.length ? <SubmissionList items={toReview} t={t.app} showStudent /> : <Empty>{text.nothingToReview}</Empty>}
      {others.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-xl font-semibold">{text.others}</h2>
          <SubmissionList items={others} t={t.app} showStudent />
        </>
      )}
      <p className="mt-8 text-sm text-muted-foreground">{text.disclaimer}</p>
    </>
  );
}
