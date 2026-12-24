import { z } from "zod";

import { ActionButton } from "@/components/app/action-button";
import { Card, Disclosure, Empty, PageHeader, RowLink } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { TestList } from "@/components/app/test-list";
import { getI18n } from "@/i18n/server";
import { courseSchema, courseStudentSchema, documentSchema, testSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { formatDate, toOptions } from "@/lib/format";

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = `/courses/${encodeURIComponent(id)}`;
  const [{ t }, user, course, allDocuments, allTests] = await Promise.all([
    getI18n(),
    getUser(),
    api(path, courseSchema),
    api("/documents", z.array(documentSchema)),
    api("/tests", z.array(testSchema)),
  ]);
  const teacher = user.role === "teacher";
  const students = teacher ? await api(`${path}/students`, z.array(courseStudentSchema)) : [];
  const documents = allDocuments.filter((item) => item.course_id === course.id);
  const tests = allTests.filter((item) => item.course_id === course.id);
  const { courses: text, labels, enums, ui, auth, materials, tests: testText } = t.app;
  return (
    <>
      <PageHeader title={course.title} text={course.description} />
      {!teacher && <p className="mb-6">{labels.teacher}: {course.teacher_name}</p>}
      {teacher && (
        <Card title={`${labels.students}: ${students.length}`} className="mb-8">
          <EntityForm schema="student" path={`${path}/students`} submitLabel={text.addStudent} fields={[{ name: "email", label: auth.email, type: "email", hint: text.addStudentHint }]} />
          {students.length ? (
            <ul className="mt-6 divide-y border-t">
              {students.map((student) => (
                <li key={student.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{student.full_name}</p>
                    <p className="text-sm break-all text-muted-foreground">{student.email}</p>
                  </div>
                  <ActionButton label={text.remove} method="DELETE" path={`${path}/students/${student.id}`} confirm={text.removeConfirm} variant="ghost" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-muted-foreground">{text.noStudents}</p>
          )}
        </Card>
      )}
      <h2 className="mb-3 text-xl font-semibold">{t.app.nav.materials}</h2>
      {documents.length ? (
        <ul className="space-y-3">
          {documents.map((item) => (
            <RowLink key={item.id} href={`/materials/${item.id}`} title={item.title} meta={formatDate(item.created_at)} />
          ))}
        </ul>
      ) : (
        <Empty>{teacher ? materials.empty : materials.emptyStudent}</Empty>
      )}
      <h2 className="mt-8 mb-3 text-xl font-semibold">{t.app.nav.tests}</h2>
      {tests.length ? <TestList items={tests} t={t.app} teacher={teacher} /> : <Empty>{teacher ? testText.empty : testText.emptyStudent}</Empty>}
      {teacher && (
        <div className="mt-10 flex flex-wrap items-start gap-3 border-t pt-6">
          <Disclosure label={text.settings}>
            <EntityForm
              schema="course"
              method="PUT"
              path={path}
              fields={[
                { name: "title", label: labels.title, value: course.title },
                { name: "description", label: labels.description, type: "textarea", value: course.description },
                { name: "language", label: labels.language, type: "select", value: course.language, options: toOptions(enums.language) },
              ]}
            />
          </Disclosure>
          <ActionButton label={ui.delete} method="DELETE" path={path} confirm={text.deleteConfirm} redirectTo="/courses" variant="destructive" />
        </div>
      )}
    </>
  );
}
