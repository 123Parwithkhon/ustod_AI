import { Card, Empty, PageHeader } from "@/components/app/blocks";
import { ScoreChart } from "@/components/app/score-chart";
import { getI18n } from "@/i18n/server";
import { analyticsSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";
import { formatScore } from "@/lib/format";

export default async function AnalyticsPage() {
  await requireRole("teacher");
  const [{ t }, { levels, courses }] = await Promise.all([getI18n(), api("/analytics", analyticsSchema)]);
  const { analytics: text, nav, enums, labels } = t.app;
  const rows = courses.flatMap((course) =>
    course.average_score === null ? [] : [{ name: course.course_title, score: Number(formatScore(course.average_score)) }],
  );
  const hasData = courses.some((course) => course.checked_works || course.test_attempts);
  const score = (value: number | null) => (value === null ? "–" : formatScore(value));
  if (!hasData) {
    return (
      <>
        <PageHeader title={nav.analytics} />
        <Empty>{text.empty}</Empty>
      </>
    );
  }
  return (
    <>
      <PageHeader title={nav.analytics} />
      <div className="space-y-6">
        <Card title={text.levels}>
          <p className="-mt-3 mb-4 text-muted-foreground">{text.levelsText}</p>
          <dl className="grid grid-cols-3 gap-4">
            {(["high", "medium", "low"] as const).map((level) => (
              <div key={level}>
                <dt className="text-muted-foreground">{enums.level[level]}</dt>
                <dd className="text-3xl font-bold tracking-tight sm:text-4xl">{levels[level]}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {rows.length > 0 && <Card title={text.works}><ScoreChart rows={rows} label={text.worksAverage} /></Card>}
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-lg text-left">
              <thead>
                <tr className="border-b text-sm text-muted-foreground">
                  {[labels.course, text.worksCount, text.worksAverage, text.testsCount, text.testsAverage].map((head) => (
                    <th key={head} scope="col" className="py-2 pr-4 align-bottom font-medium">{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {courses.map((course) => (
                  <tr key={course.course_id} className="border-b last:border-0">
                    <th scope="row" className="py-3 pr-4 font-medium">{course.course_title}</th>
                    <td className="py-3 pr-4">{course.checked_works}</td>
                    <td className="py-3 pr-4">{score(course.average_score)}</td>
                    <td className="py-3 pr-4">{course.test_attempts}</td>
                    <td className="py-3">{score(course.average_test_score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
