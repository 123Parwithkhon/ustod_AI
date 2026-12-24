import { z } from "zod";

import { Badge, Disclosure, Empty, PageHeader, RowLink } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { getI18n } from "@/i18n/server";
import { courseSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { toOptions } from "@/lib/format";

export default async function CoursesPage() {
  const [{ locale, t }, user, courses] = await Promise.all([getI18n(), getUser(), api("/courses", z.array(courseSchema))]);
  const { nav, courses: text, labels, enums } = t.app;
  const teacher = user.role === "teacher";
  return (
    <>
      <PageHeader title={nav.courses} />
      {teacher && (
        <div className="mb-6">
          <Disclosure label={text.create} primary>
            <EntityForm
              schema="course"
              path="/courses"
              submitLabel={text.create}
              fields={[
                { name: "title", label: labels.title },
                { name: "description", label: `${labels.description} (${t.app.ui.optional})`, type: "textarea" },
                { name: "language", label: labels.language, type: "select", value: locale, options: toOptions(enums.language) },
              ]}
            />
          </Disclosure>
        </div>
      )}
      {courses.length ? (
        <ul className="space-y-3">
          {courses.map((course) => (
            <RowLink key={course.id} href={`/courses/${course.id}`} title={course.title} meta={teacher ? `${labels.students}: ${course.student_count}` : `${labels.teacher}: ${course.teacher_name}`}>
              <Badge>{enums.language[course.language]}</Badge>
            </RowLink>
          ))}
        </ul>
      ) : (
        <Empty>{teacher ? text.empty : text.emptyStudent}</Empty>
      )}
    </>
  );
}
