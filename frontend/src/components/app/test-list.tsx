import type { AppDictionary } from "@/i18n/app/ru";
import type { Test } from "@/lib/api/schemas";
import { formatScore } from "@/lib/format";
import { Badge, RowLink } from "./blocks";

export function TestList({ items, t, teacher }: { items: Test[]; t: AppDictionary; teacher: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((test) => (
        <RowLink
          key={test.id}
          href={`/tests/${test.id}`}
          title={test.title}
          meta={[
            test.course_title,
            `${t.labels.questions}: ${test.question_count}`,
            teacher && `${t.labels.attempts}: ${test.attempt_count}`,
          ].filter(Boolean).join(" · ")}
        >
          {teacher ? (
            <Badge tone={test.status === "published" ? "good" : "neutral"}>{t.enums.testStatus[test.status]}</Badge>
          ) : test.my_score !== null ? (
            <Badge tone="good">{formatScore(test.my_score)} / 100</Badge>
          ) : (
            <Badge tone="blue">{test.my_status ? t.enums.job[test.my_status] : t.tests.notPassed}</Badge>
          )}
        </RowLink>
      ))}
    </ul>
  );
}
