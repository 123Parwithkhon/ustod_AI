import type { AppDictionary } from "@/i18n/app/ru";
import type { Submission } from "@/lib/api/schemas";
import { formatDate, formatScore } from "@/lib/format";
import { Badge, RowLink, type Tone } from "./blocks";

const levelTone: Record<NonNullable<Submission["understanding_level"]>, Tone> = { low: "bad", medium: "blue", high: "good" };

export function LevelBadge({ level, t }: { level: Submission["understanding_level"]; t: AppDictionary }) {
  return level && <Badge tone={levelTone[level]}>{t.enums.level[level]}</Badge>;
}

export function SubmissionList({ items, t, showStudent }: { items: Submission[]; t: AppDictionary; showStudent: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <RowLink
          key={item.id}
          href={`/works/${item.id}`}
          title={showStudent ? item.student_name : item.assignment_title}
          meta={[showStudent && item.assignment_title, item.course_title, formatDate(item.created_at)].filter(Boolean).join(" · ")}
        >
          {item.total_score !== null && <Badge>{formatScore(item.total_score)} / 100</Badge>}
          <LevelBadge level={item.understanding_level} t={t} />
          {item.review_status ? (
            <Badge tone={item.review_status === "reviewed" ? "good" : item.review_status === "flagged" ? "bad" : "blue"}>
              {t.enums.review[item.review_status]}
            </Badge>
          ) : (
            <Badge tone={item.state.endsWith("failed") ? "bad" : "blue"}>{t.enums.state[item.state]}</Badge>
          )}
        </RowLink>
      ))}
    </ul>
  );
}
