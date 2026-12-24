import { z } from "zod";

import { Empty, PageHeader } from "@/components/app/blocks";
import { SubmissionList } from "@/components/app/submission-list";
import { TestList } from "@/components/app/test-list";
import { getI18n } from "@/i18n/server";
import { submissionSchema, testSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";

export default async function ResultsPage() {
  await requireRole("student");
  const [{ t }, submissions, tests] = await Promise.all([
    getI18n(),
    api("/submissions", z.array(submissionSchema)),
    api("/tests", z.array(testSchema)),
  ]);
  const works = submissions.filter((item) => item.state === "done");
  const passed = tests.filter((item) => item.my_score !== null);
  const text = t.app.results;
  return (
    <>
      <PageHeader title={t.app.nav.results} />
      {!works.length && !passed.length && <Empty>{text.empty}</Empty>}
      {works.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-semibold">{text.works}</h2>
          <SubmissionList items={works} t={t.app} showStudent={false} />
        </section>
      )}
      {passed.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">{text.tests}</h2>
          <TestList items={passed} t={t.app} teacher={false} />
        </section>
      )}
    </>
  );
}
