import { z } from "zod";

import { Empty, PageHeader } from "@/components/app/blocks";
import { TestList } from "@/components/app/test-list";
import { getI18n } from "@/i18n/server";
import { testSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";

export default async function TestsPage() {
  const [{ t }, user, tests] = await Promise.all([getI18n(), getUser(), api("/tests", z.array(testSchema))]);
  const teacher = user.role === "teacher";
  return (
    <>
      <PageHeader title={teacher ? t.app.nav.generator : t.app.nav.tests} />
      {tests.length ? <TestList items={tests} t={t.app} teacher={teacher} /> : <Empty>{teacher ? t.app.tests.empty : t.app.tests.emptyStudent}</Empty>}
    </>
  );
}
