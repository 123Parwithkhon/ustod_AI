import Link from "@/lib/link";
import { z } from "zod";

import { Badge, Disclosure, Empty, inputClass, PageHeader, RowLink } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { adminUserPageSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";
import { formatDate, toOptions } from "@/lib/format";
import { cn } from "@/lib/utils";

// Адрес может быть любым: неверные значения заменяются значениями по умолчанию
const filterSchema = z.object({
  q: z.string().max(200).catch(""),
  role: z.enum(["teacher", "student", "admin"]).or(z.literal("")).catch(""),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale, t }, admin, params] = await Promise.all([getI18n(), requireRole("admin"), searchParams]);
  const { q, role, page } = filterSchema.parse(params);
  const query = (number: number) =>
    new URLSearchParams({ ...(q && { q }), ...(role && { role }), page: String(number) }).toString();
  const { items, total, page_count } = await api(`/admin/users?${query(page)}`, adminUserPageSchema);
  const { admin: text, nav, auth, enums, labels, ui } = t.app;
  const pageLink = cn(buttonVariants({ variant: "outline" }), "h-10 px-4");
  return (
    <>
      <PageHeader title={nav.users} text={text.usersText} />
      <div className="mb-6">
        <Disclosure label={text.create} primary>
          <p className="mb-4 text-muted-foreground">{text.createHint}</p>
          <EntityForm
            schema="adminUser"
            path="/admin/users"
            submitLabel={text.create}
            extra={{ preferred_language: locale }}
            fields={[
              { name: "role", label: labels.role, type: "select", placeholder: labels.chooseRole, options: toOptions(enums.role) },
              { name: "full_name", label: auth.fullName, autoComplete: "off" },
              { name: "email", label: auth.email, type: "email", autoComplete: "off" },
              { name: "password", label: auth.password, type: "password", hint: auth.passwordHint, autoComplete: "new-password" },
            ]}
          />
        </Disclosure>
      </div>
      <form action="/admin/users" className="mb-4 flex flex-wrap gap-3">
        <input key={`q-${q}`} type="search" name="q" defaultValue={q} maxLength={200} aria-label={text.search} placeholder={text.search} className={cn(inputClass, "sm:w-72")} />
        <select key={`role-${role}`} name="role" defaultValue={role} aria-label={labels.role} className={cn(inputClass, "sm:w-52")}>
          <option value="">{text.allRoles}</option>
          {toOptions(enums.role).map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-12 px-5 text-base")}>{text.find}</button>
      </form>
      <p className="mb-3 text-muted-foreground">{text.found}: {total}</p>
      {items.length ? (
        <ul className="space-y-3">
          {items.map((user) => (
            <RowLink
              key={user.id}
              href={`/admin/users/${user.id}`}
              title={user.full_name}
              meta={<><span className="break-all">{user.email}</span>, {formatDate(user.created_at)}</>}
            >
              {user.id === admin.id && <Badge tone="good">{text.you}</Badge>}
              {!user.is_active && <Badge tone="bad">{text.blocked}</Badge>}
              <Badge tone={user.role === "admin" ? "blue" : "neutral"}>{enums.role[user.role]}</Badge>
            </RowLink>
          ))}
        </ul>
      ) : (
        <Empty>{text.emptyUsers}</Empty>
      )}
      {page_count > 1 && (
        <nav aria-label={text.page} className="mt-6 flex flex-wrap items-center gap-3">
          {page > 1 && <Link href={`/admin/users?${query(Math.min(page - 1, page_count))}`} className={pageLink}>{ui.back}</Link>}
          <span>{text.page} {page} / {page_count}</span>
          {page < page_count && <Link href={`/admin/users?${query(page + 1)}`} className={pageLink}>{ui.next}</Link>}
        </nav>
      )}
    </>
  );
}
