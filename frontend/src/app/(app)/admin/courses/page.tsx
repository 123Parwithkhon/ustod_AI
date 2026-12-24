import Link from "@/lib/link";
import { z } from "zod";

import { Badge, Card, Empty, PageHeader } from "@/components/app/blocks";
import { getI18n } from "@/i18n/server";
import { adminCourseSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";
import { formatDate } from "@/lib/format";

export default async function AdminCoursesPage() {
  const [{ t }] = await Promise.all([getI18n(), requireRole("admin")]);
  const courses = await api("/admin/courses", z.array(adminCourseSchema));
  const { admin: text, nav, enums, labels } = t.app;
  return (
    <>
      <PageHeader title={nav.allCourses} text={text.coursesText} />
      {courses.length ? (
        <ul className="space-y-3">
          {courses.map((course) => (
            <li key={course.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold break-words">{course.title}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {labels.teacher}:{" "}
                      <Link href={`/admin/users/${course.teacher_id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                        {course.teacher_name}
                      </Link>
                      , {formatDate(course.created_at)}
                    </p>
                  </div>
                  <Badge>{enums.language[course.language]}</Badge>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [labels.students, course.student_count],
                    [text.materials, course.material_count],
                    [text.tests, course.test_count],
                    [text.assignments, course.assignment_count],
                  ].map(([name, value]) => (
                    <div key={name}>
                      <dt className="text-sm text-muted-foreground">{name}</dt>
                      <dd className="text-xl font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{text.emptyCourses}</Empty>
      )}
    </>
  );
}
