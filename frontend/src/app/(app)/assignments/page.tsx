import Link from "@/lib/link";
import { z } from "zod";

import { Badge, Card, Disclosure, Empty, PageHeader } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { assignmentSchema, submissionSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";
import { formatDate } from "@/lib/format";

export default async function AssignmentsPage() {
  await requireRole("student");
  const [{ t }, assignments, submissions] = await Promise.all([
    getI18n(),
    api("/assignments", z.array(assignmentSchema)),
    api("/submissions", z.array(submissionSchema)),
  ]);
  const { works: text, nav, labels, enums } = t.app;
  const now = new Date();
  return (
    <>
      <PageHeader title={nav.assignments} />
      <div className="space-y-4">
        {assignments.map((item) => {
          const mine = submissions.find((submission) => submission.id === item.my_submission_id);
          const open = item.status === "published" && (!item.deadline || new Date(item.deadline) > now);
          const canUpload = open && (!mine || mine.state === "analysis_failed");
          return (
            <Card key={item.id} title={item.title}>
              <p className="-mt-3 text-sm text-muted-foreground">
                {item.course_title} · {enums.assignmentType[item.assignment_type]} · {labels.deadline}: {item.deadline ? formatDate(item.deadline) : labels.noDeadline}
              </p>
              {item.description && <p className="mt-3 leading-relaxed break-words whitespace-pre-line">{item.description}</p>}
              <div className="mt-4 flex flex-wrap items-start gap-3">
                {mine && (
                  <>
                    <Link href={`/works/${mine.id}`} className={buttonVariants({ variant: "outline", className: "h-10 px-4" })}>{text.viewSubmission}</Link>
                    <span className="self-center"><Badge tone={mine.state.endsWith("failed") ? "bad" : "blue"}>{enums.state[mine.state]}</Badge></span>
                  </>
                )}
                {canUpload && (
                  <Disclosure label={text.upload} primary={!mine}>
                    <EntityForm schema="submission" path="/submissions" extra={{ assignment_id: item.id }} submitLabel={text.upload} redirectTo="/works" fields={[{ name: "file", label: labels.file, type: "file", hint: text.uploadHint }]} />
                  </Disclosure>
                )}
                {!mine && !open && <Badge>{text.closed}</Badge>}
              </div>
            </Card>
          );
        })}
        {!assignments.length && <Empty>{text.noAssignmentsStudent}</Empty>}
      </div>
    </>
  );
}
