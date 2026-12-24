import { z } from "zod";

import { ActionButton } from "@/components/app/action-button";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Badge, Card, Disclosure, Empty, PageHeader } from "@/components/app/blocks";
import { EntityForm, type Field } from "@/components/app/entity-form";
import { SubmissionList } from "@/components/app/submission-list";
import { getI18n } from "@/i18n/server";
import { assignmentSchema, courseSchema, submissionSchema, type Assignment } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { formatDate, toOptions } from "@/lib/format";

export default async function WorksPage() {
  const [{ t }, user, submissions] = await Promise.all([getI18n(), getUser(), api("/submissions", z.array(submissionSchema))]);
  const { works: text, nav, labels, enums, ui } = t.app;
  const busy = submissions.some((item) => item.state === "analysing" || item.state === "grading");

  if (user.role === "student") {
    return (
      <>
        {busy && <AutoRefresh />}
        <PageHeader title={nav.myWorks} />
        {submissions.length ? <SubmissionList items={submissions} t={t.app} showStudent={false} /> : <Empty>{text.noSubmissions}</Empty>}
      </>
    );
  }

  const [assignments, courses] = await Promise.all([
    api("/assignments", z.array(assignmentSchema)),
    api("/courses", z.array(courseSchema)),
  ]);
  const fields = (item?: Assignment): Field[] => [
    { name: "title", label: labels.title, value: item?.title },
    { name: "course_id", label: labels.course, type: "select", placeholder: labels.chooseCourse, value: item?.course_id, options: courses.map((course) => ({ value: course.id, label: course.title })) },
    { name: "assignment_type", label: labels.type, type: "select", value: item?.assignment_type ?? "essay", options: toOptions(enums.assignmentType) },
    { name: "description", label: `${labels.description} (${ui.optional})`, type: "textarea", value: item?.description },
    { name: "deadline", label: `${labels.deadline} (${ui.optional})`, type: "datetime-local", value: item?.deadline },
    { name: "status", label: labels.status, type: "select", value: item?.status ?? "published", options: toOptions(enums.assignmentStatus) },
  ];
  return (
    <>
      <PageHeader title={nav.works} />
      <h2 className="mb-3 text-xl font-semibold">{text.assignments}</h2>
      {courses.length > 0 && (
        <div className="mb-4">
          <Disclosure label={text.createAssignment} primary>
            <EntityForm schema="assignment" path="/assignments" submitLabel={text.createAssignment} fields={fields()} />
          </Disclosure>
        </div>
      )}
      <div className="space-y-4">
        {assignments.map((item) => (
          <Card key={item.id} title={item.title}>
            <div className="-mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
              <Badge tone={item.status === "published" ? "good" : "neutral"}>{enums.assignmentStatus[item.status]}</Badge>
              <span>{item.course_title}</span>
              <span>{labels.deadline}: {item.deadline ? formatDate(item.deadline) : labels.noDeadline}</span>
              <span>{labels.submissions}: {item.submission_count}</span>
            </div>
            <div className="mt-4 flex flex-wrap items-start gap-3">
              <Disclosure label={ui.edit}>
                <EntityForm schema="assignment" method="PUT" path={`/assignments/${item.id}`} fields={fields(item)} />
              </Disclosure>
              {item.submission_count === 0 && <ActionButton label={ui.delete} method="DELETE" path={`/assignments/${item.id}`} confirm={text.deleteConfirm} variant="destructive" />}
            </div>
          </Card>
        ))}
        {!assignments.length && <Empty>{courses.length ? text.noAssignments : t.app.materials.needCourse}</Empty>}
      </div>
      <h2 className="mt-10 mb-3 text-xl font-semibold">{text.submissions}</h2>
      {submissions.length ? <SubmissionList items={submissions} t={t.app} showStudent /> : <Empty>{text.noSubmissions}</Empty>}
    </>
  );
}
