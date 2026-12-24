import Link from "@/lib/link";

import { Card, PageHeader } from "@/components/app/blocks";
import { getI18n } from "@/i18n/server";
import { dashboardSchema } from "@/lib/api/schemas";
import { api, getUser } from "@/lib/api/server";

const links: Record<string, string> = {
  courses: "/courses",
  students: "/courses",
  materials: "/materials",
  to_review: "/shield",
  assignments: "/assignments",
  tests: "/tests",
  to_answer: "/check",
  teachers: "/admin/users?role=teacher",
  all_students: "/admin/users?role=student",
  all_courses: "/admin/courses",
  all_works: "/admin/courses",
};

export default async function DashboardPage() {
  const [{ t }, user, { counts }] = await Promise.all([getI18n(), getUser(), api("/dashboard", dashboardSchema)]);
  const { dashboard } = t.app;
  const steps = {
    teacher: dashboard.teacherSteps,
    student: dashboard.studentSteps,
    admin: dashboard.adminSteps,
  }[user.role];
  return (
    <>
      <PageHeader title={`${dashboard.hello}, ${user.full_name}`} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(counts).map(([key, value]) => (
          <li key={key}>
            <Link href={links[key]} className="flex h-full flex-col justify-between gap-3 rounded-xl border bg-card p-5 shadow-sm transition-colors outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="text-muted-foreground">{dashboard.counts[key]}</span>
              <span className="text-4xl font-bold tracking-tight">{value}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Card title={dashboard.startTitle} className="mt-6">
        <ol className="space-y-1">
          {steps.map((step, index) => (
            <li key={step.href}>
              <Link href={step.href} className="flex min-h-12 items-center gap-4 rounded-lg px-2 font-medium hover:bg-muted">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">{index + 1}</span>
                {step.text}
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
