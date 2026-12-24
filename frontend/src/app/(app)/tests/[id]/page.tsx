import { Check } from "lucide-react";

import { ActionButton } from "@/components/app/action-button";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Badge, Card, Disclosure, PageHeader } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { QuestionEditor } from "@/components/app/question-editor";
import { TestForm } from "@/components/app/test-form";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { testDetailSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { formatDate, formatScore } from "@/lib/format";
import { cn } from "@/lib/utils";

export default async function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = `/tests/${encodeURIComponent(id)}`;
  const [{ t }, user, { test, questions, attempts }] = await Promise.all([getI18n(), getUser(), api(path, testDetailSchema)]);
  const { tests: text, ui, enums, labels, errors } = t.app;
  const header = <PageHeader title={test.title} text={test.description || test.course_title} />;

  if (user.role === "student") {
    const attempt = attempts[0];
    if (!attempt) {
      return (
        <>
          {header}
          <TestForm testId={test.id} questions={questions} t={text} />
        </>
      );
    }
    if (attempt.processing_status === "failed") {
      return (
        <>
          {header}
          <Card>
            <p className="mb-4 text-destructive">{errors[attempt.processing_error ?? ""] ?? errors.internal_error}</p>
            <ActionButton label={ui.retry} method="POST" path={`${path}/attempt/retry`} />
          </Card>
        </>
      );
    }
    if (attempt.score === null || !attempt.results) {
      return (
        <>
          <AutoRefresh />
          {header}
          <Card><p role="status">{text.grading}</p></Card>
        </>
      );
    }
    const results = attempt.results;
    return (
      <>
        {header}
        <Card className="mb-6">
          <p className="text-muted-foreground">{text.score}</p>
          <p className="text-4xl font-bold text-primary">{formatScore(attempt.score)} <span className="text-lg font-normal text-muted-foreground">/ 100</span></p>
        </Card>
        <ol className="space-y-3">
          {questions.map((question, number) => {
            const answer = attempt.answers[question.id];
            const shown = Array.isArray(answer) ? answer.map((index) => question.options[index]).join(", ") : answer;
            const result = results[question.id];
            return (
              <li key={question.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-semibold">{number + 1}. {question.question_text}</p>
                  {result && <Badge tone={result.score >= 75 ? "good" : result.score >= 50 ? "blue" : "bad"}>{result.score} / 100</Badge>}
                </div>
                <p className="mt-2 break-words"><span className="text-muted-foreground">{text.yourAnswer}:</span> {shown || text.noAnswer}</p>
                {result?.feedback && <p className="mt-2 text-muted-foreground">{result.feedback}</p>}
              </li>
            );
          })}
        </ol>
      </>
    );
  }

  const locked = attempts.length > 0;
  const published = test.status === "published";
  return (
    <>
      <PageHeader title={test.title} text={test.description || test.course_title}>
        <Badge tone={published ? "good" : "neutral"}>{enums.testStatus[test.status]}</Badge>
        <ActionButton
          label={published ? text.unpublish : text.publish}
          method="PUT"
          path={path}
          body={{ title: test.title, description: test.description ?? "", status: published ? "draft" : "published" }}
          variant={published ? "outline" : "default"}
        />
      </PageHeader>
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <span className="mr-1 font-medium">{text.export}:</span>
        {([["xml", "Moodle XML"], ["docx", "Word"], ["xlsx", "Excel"]] as const).map(([format, label]) => (
          <a key={format} href={`/api/v1${path}/export/${format}`} className={buttonVariants({ variant: "outline", className: "h-10 px-4" })}>{label}</a>
        ))}
      </div>
      <Card title={text.attempts} className="mb-8">
        {locked ? (
          <ul className="divide-y">
            {attempts.map((attempt) => (
              <li key={attempt.id} className="flex flex-wrap justify-between gap-3 py-2.5">
                <span>{attempt.student_name} <span className="text-sm text-muted-foreground">{formatDate(attempt.created_at)}</span></span>
                <span className="font-semibold">{attempt.score !== null ? `${formatScore(attempt.score)} / 100` : enums.job[attempt.processing_status]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{text.noAttempts}</p>
        )}
      </Card>
      <h2 className="mb-3 text-xl font-semibold">{text.questions}: {questions.length}</h2>
      {locked && <p className="mb-4 text-muted-foreground">{text.locked}</p>}
      <ol className="space-y-4">
        {questions.map((question, number) => (
          <li key={question.id} className="rounded-xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-2 flex flex-wrap gap-2">
              <Badge tone="blue">{enums.difficulty[question.difficulty]}</Badge>
              <Badge>{enums.questionType[question.question_type]}</Badge>
            </div>
            <p className="font-semibold">{number + 1}. {question.question_text}</p>
            {question.options.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {question.options.map((option, index) => {
                  const correct = question.correct_indexes?.includes(index);
                  return (
                    <li key={index} className={cn("flex items-center gap-2 pl-7", correct && "pl-0 font-medium text-success")}>
                      {correct && <Check role="img" aria-label={text.correct} className="size-5 shrink-0" />}
                      {option}
                    </li>
                  );
                })}
              </ul>
            )}
            {question.reference_answer && <p className="mt-3"><span className="font-medium">{text.reference}:</span> {question.reference_answer}</p>}
            {question.explanation && <p className="mt-3 text-muted-foreground"><span className="font-medium">{text.explanation}:</span> {question.explanation}</p>}
            {!locked && (
              <div className="mt-4 flex flex-wrap items-start gap-3">
                <Disclosure label={ui.edit}><QuestionEditor testId={test.id} question={question} t={text} /></Disclosure>
                <ActionButton label={ui.delete} method="DELETE" path={`${path}/questions/${question.id}`} confirm={text.deleteQuestion} variant="destructive" />
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-start gap-3 border-t pt-6">
        <Disclosure label={text.settings}>
          <EntityForm
            schema="test"
            method="PUT"
            path={path}
            extra={{ status: test.status }}
            fields={[
              { name: "title", label: labels.title, value: test.title },
              { name: "description", label: `${labels.description} (${ui.optional})`, type: "textarea", value: test.description },
            ]}
          />
        </Disclosure>
        {!locked && <ActionButton label={ui.delete} method="DELETE" path={path} confirm={text.deleteConfirm} redirectTo="/tests" variant="destructive" />}
      </div>
    </>
  );
}
