import type { ReactNode } from "react";

import { ActionButton } from "@/components/app/action-button";
import { AnswersForm } from "@/components/app/answers-form";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Badge, Card, Disclosure, PageHeader } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { LevelBadge } from "@/components/app/submission-list";
import { buttonVariants } from "@/components/ui/button";
import type { AppDictionary } from "@/i18n/app/ru";
import { getI18n } from "@/i18n/server";
import { submissionDetailSchema, type SubmissionDetail } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { formatDate, formatScore, toOptions } from "@/lib/format";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function ListPart({ title, items }: { title: string; items: string[] | null }) {
  if (!items?.length) return null;
  return (
    <Part title={title}>
      <ul className="list-disc space-y-1 pl-5 leading-relaxed">
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </Part>
  );
}

function Result({ detail, t }: { detail: SubmissionDetail; t: AppDictionary }) {
  const { submission, result } = detail;
  if (!result || submission.total_score === null) return null;
  const text = t.shield;
  return (
    <Card title={text.result}>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <p><span className="text-5xl font-bold tracking-tight text-primary">{formatScore(submission.total_score)}</span> <span className="text-muted-foreground">/ 100</span></p>
        <div>
          <p className="mb-1 text-sm text-muted-foreground">{text.level}</p>
          <LevelBadge level={submission.understanding_level} t={t} />
        </div>
        {submission.review_status && <Badge>{t.enums.review[submission.review_status]}</Badge>}
      </div>
      {submission.review_status !== "reviewed" && <p className="mt-3 text-muted-foreground">{text.preliminary}</p>}
      {result.teacher_comment && (
        <div className="mt-5 rounded-lg bg-accent p-4">
          <Part title={text.comment}><p className="break-words whitespace-pre-line">{result.teacher_comment}</p></Part>
        </div>
      )}
      <p className="mt-5 leading-relaxed">{result.ai_feedback}</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <ListPart title={text.strengths} items={result.strengths} />
        <ListPart title={text.weaknesses} items={result.weaknesses} />
        <ListPart title={text.recommendations} items={result.recommendations} />
      </div>
      <p className="mt-5 border-t pt-4 text-sm text-muted-foreground">{text.disclaimer}</p>
    </Card>
  );
}

function Analysis({ analysis, t }: { analysis: NonNullable<SubmissionDetail["analysis"]>; t: AppDictionary["shield"] }) {
  return (
    <Card title={t.analysis}>
      <div className="space-y-5">
        <Part title={t.topic}><p>{analysis.topic}</p></Part>
        {analysis.problem && <Part title={t.problem}><p>{analysis.problem}</p></Part>}
        <ListPart title={t.theses} items={analysis.theses} />
        <ListPart title={t.arguments} items={analysis.arguments} />
        <ListPart title={t.methods} items={analysis.methods} />
        <ListPart title={t.conclusions} items={analysis.conclusions} />
        <ListPart title={t.concepts} items={analysis.concepts.map(({ term, meaning }) => `${term}: ${meaning}`)} />
      </div>
    </Card>
  );
}

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = `/submissions/${encodeURIComponent(id)}`;
  const [{ t: dictionary }, user, detail] = await Promise.all([getI18n(), getUser(), api(path, submissionDetailSchema)]);
  const t = dictionary.app;
  const text = t.shield;
  const teacher = user.role === "teacher";
  const { submission, analysis, items } = detail;
  const { state } = submission;
  const busy = state === "analysing" || state === "grading";
  const failed = state === "analysis_failed" || state === "grading_failed";
  const showItems = items.length > 0 && (teacher || state !== "awaiting_answers");

  return (
    <>
      {busy && <AutoRefresh />}
      <PageHeader
        title={teacher ? submission.student_name : submission.assignment_title}
        text={[teacher && submission.assignment_title, submission.course_title, formatDate(submission.created_at)].filter(Boolean).join(" · ")}
      >
        <a href={`/api/v1${path}/file`} className={buttonVariants({ variant: "outline", className: "h-10 px-4" })}>{t.ui.download}</a>
      </PageHeader>
      <div className="space-y-6">
        {busy && <Card><p role="status">{state === "analysing" ? text.analysing : text.grading}</p></Card>}
        {failed && (
          <Card title={state === "analysis_failed" ? text.analysisFailed : text.gradingFailed}>
            <p className="mb-4 text-destructive">{t.errors[submission.error ?? ""] ?? t.errors.internal_error}</p>
            <ActionButton label={t.ui.retry} method="POST" path={`${path}/retry`} variant="default" />
          </Card>
        )}
        {state === "awaiting_answers" &&
          (teacher ? (
            <Card><p>{text.waiting}</p></Card>
          ) : (
            <Card>
              <p className="mb-5 text-muted-foreground">{text.studentText}</p>
              <AnswersForm submissionId={submission.id} questions={items.map((item) => ({ id: item.id, text: item.question_text }))} t={text} />
            </Card>
          ))}
        <Result detail={detail} t={t} />
        {teacher && detail.result && submission.total_score !== null && (
          <Card title={text.review}>
            <p className="-mt-2 mb-4 text-muted-foreground">{text.reviewText}</p>
            <EntityForm
              schema="review"
              method="PUT"
              path={`${path}/review`}
              fields={[
                { name: "status", label: t.labels.status, type: "select", value: submission.review_status, options: toOptions(t.enums.review) },
                { name: "total_score", label: t.labels.score, type: "number", value: submission.total_score },
                { name: "comment", label: `${t.labels.comment} (${t.ui.optional})`, type: "textarea", value: detail.result.teacher_comment },
              ]}
            />
          </Card>
        )}
        {showItems && (
          <section>
            <h2 className="mb-3 text-xl font-semibold">{text.questions}</h2>
            <ol className="space-y-4">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border bg-card p-5 shadow-sm sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <p className="font-semibold">{item.position}. {item.question_text}</p>
                    {item.score !== null && <Badge tone={item.score >= 75 ? "good" : item.score >= 50 ? "blue" : "bad"}>{formatScore(item.score)} / 100</Badge>}
                  </div>
                  {item.answer_text && (
                    <div className="mt-3 rounded-lg bg-muted p-4">
                      <p className="text-sm text-muted-foreground">{text.answer}</p>
                      <p className="mt-1 leading-relaxed break-words whitespace-pre-line">{item.answer_text}</p>
                    </div>
                  )}
                  {item.feedback && <p className="mt-3 leading-relaxed">{item.feedback}</p>}
                  {item.expected_answer && (
                    <div className="mt-4">
                      <Disclosure label={text.expected}>
                        <p className="leading-relaxed whitespace-pre-line">{item.expected_answer}</p>
                        <div className="mt-4"><ListPart title={text.criteria} items={item.evaluation_criteria} /></div>
                      </Disclosure>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
        {analysis && <Analysis analysis={analysis} t={text} />}
      </div>
    </>
  );
}
