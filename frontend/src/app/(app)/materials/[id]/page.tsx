import { ActionButton } from "@/components/app/action-button";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Badge, Card, Disclosure, Empty, PageHeader, RichText } from "@/components/app/blocks";
import { CaseCard } from "@/components/app/case-card";
import { EntityForm } from "@/components/app/entity-form";
import { GeneratePanel } from "@/components/app/generate-panel";
import { TestList } from "@/components/app/test-list";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { documentDetailSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { formatDate } from "@/lib/format";

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = `/documents/${encodeURIComponent(id)}`;
  const [{ t }, user, detail] = await Promise.all([getI18n(), getUser(), api(path, documentDetailSchema)]);
  const { document, summaries, cases, tests, jobs } = detail;
  const { materials: text, ui, enums, labels, errors } = t.app;
  const teacher = user.role === "teacher";
  const running = jobs.filter((job) => ["pending", "processing"].includes(job.processing_status)).map((job) => job.kind);
  return (
    <>
      {running.length > 0 && <AutoRefresh />}
      <PageHeader title={document.title} text={`${document.course_title} · ${formatDate(document.created_at)}`}>
        <a href={`/api/v1${path}/file`} className={buttonVariants({ variant: "outline", className: "h-10 px-4" })}>{ui.download}</a>
        {teacher && (
          <ActionButton
            label={document.is_published ? text.unpublish : text.publish}
            method="PUT"
            path={path}
            body={{ title: document.title, is_published: !document.is_published }}
            variant={document.is_published ? "outline" : "default"}
          />
        )}
      </PageHeader>
      <div className="space-y-8">
        {teacher && (
          <Card title={text.generate}>
            <p className="-mt-2 mb-4 text-muted-foreground">{detail.ai_configured ? text.generateText : errors.ai_not_configured}</p>
            <GeneratePanel
              documentId={document.id}
              defaultLanguage={document.original_language}
              languageLabel={text.generateLanguage}
              languages={enums.language}
              kinds={enums.kind}
              running={running}
              disabled={!detail.ai_configured}
            />
            {jobs.length > 0 && (
              <div className="mt-6 border-t pt-4" aria-live="polite">
                <h3 className="mb-2 font-medium">{text.history}</h3>
                <ul className="space-y-2">
                  {jobs.map((job) => (
                    <li key={job.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>{enums.kind[job.kind]}</span>
                      <Badge tone={job.processing_status === "failed" ? "bad" : job.processing_status === "completed" ? "good" : "blue"}>
                        {enums.job[job.processing_status]}
                      </Badge>
                      <span className="text-sm text-muted-foreground">{formatDate(job.created_at)}</span>
                      {job.processing_error && <span className="basis-full text-sm text-destructive">{errors[job.processing_error] ?? errors.internal_error}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}
        <section>
          <h2 className="mb-3 text-xl font-semibold">{text.summaries}</h2>
          <div className="space-y-4">
            {summaries.map((summary) => (
              <Card key={summary.id}>
                <RichText text={summary.content} />
                {teacher && (
                  <div className="mt-5 flex flex-wrap items-start gap-3">
                    <Disclosure label={ui.edit}>
                      <EntityForm schema="summary" method="PUT" path={`/summaries/${summary.id}`} fields={[{ name: "content", label: labels.content, type: "textarea", rows: 16, value: summary.content, hint: text.summaryHint }]} />
                    </Disclosure>
                    <ActionButton label={ui.delete} method="DELETE" path={`/summaries/${summary.id}`} confirm={text.summaryDelete} variant="destructive" />
                  </div>
                )}
              </Card>
            ))}
            {!summaries.length && <Empty>{text.noSummaries}</Empty>}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-semibold">{text.tests}</h2>
          {tests.length ? <TestList items={tests} t={t.app} teacher={teacher} /> : <Empty>{text.noTests}</Empty>}
        </section>
        <section>
          <h2 className="mb-3 text-xl font-semibold">{text.cases}</h2>
          <div className="space-y-4">
            {cases.map((item) => <CaseCard key={item.id} item={item} t={t.app} teacher={teacher} />)}
            {!cases.length && <Empty>{text.noCases}</Empty>}
          </div>
        </section>
        {teacher && (
          <div className="flex flex-wrap items-start gap-3 border-t pt-6">
            <Disclosure label={text.text}>
              <p className="max-h-96 overflow-y-auto leading-relaxed break-words whitespace-pre-line">{detail.text_preview}</p>
            </Disclosure>
            <Disclosure label={text.rename}>
              <EntityForm schema="documentTitle" method="PUT" path={path} extra={{ is_published: document.is_published }} fields={[{ name: "title", label: labels.title, value: document.title }]} />
            </Disclosure>
            <ActionButton label={ui.delete} method="DELETE" path={path} confirm={text.deleteConfirm} redirectTo="/materials" variant="destructive" />
          </div>
        )}
      </div>
    </>
  );
}
