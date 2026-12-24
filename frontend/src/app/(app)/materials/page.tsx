import { z } from "zod";

import { Badge, Disclosure, Empty, PageHeader, RowLink } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { getI18n } from "@/i18n/server";
import { courseSchema, documentSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";
import { formatDate, toOptions } from "@/lib/format";

export default async function MaterialsPage() {
  const [{ locale, t }, user, documents, courses] = await Promise.all([
    getI18n(),
    getUser(),
    api("/documents", z.array(documentSchema)),
    api("/courses", z.array(courseSchema)),
  ]);
  const { nav, materials: text, labels, enums } = t.app;
  const teacher = user.role === "teacher";
  return (
    <>
      <PageHeader title={nav.materials} />
      {teacher && courses.length > 0 && (
        <div className="mb-6">
          <Disclosure label={text.upload} primary>
            <EntityForm
              schema="document"
              path="/documents"
              submitLabel={text.upload}
              fields={[
                { name: "title", label: labels.title },
                { name: "course_id", label: labels.course, type: "select", placeholder: labels.chooseCourse, options: courses.map((course) => ({ value: course.id, label: course.title })) },
                { name: "original_language", label: labels.documentLanguage, type: "select", value: locale, options: toOptions(enums.language) },
                { name: "file", label: labels.file, type: "file" },
              ]}
            />
          </Disclosure>
        </div>
      )}
      {documents.length ? (
        <ul className="space-y-3">
          {documents.map((item) => (
            <RowLink key={item.id} href={`/materials/${item.id}`} title={item.title} meta={`${item.course_title} · ${formatDate(item.created_at)}`}>
              <Badge>{item.file_type.toUpperCase()}</Badge>
              {teacher && <Badge tone={item.is_published ? "good" : "neutral"}>{item.is_published ? text.published : text.hidden}</Badge>}
            </RowLink>
          ))}
        </ul>
      ) : (
        <Empty>{!teacher ? text.emptyStudent : courses.length ? text.empty : text.needCourse}</Empty>
      )}
    </>
  );
}
