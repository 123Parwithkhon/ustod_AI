import { ActionButton } from "@/components/app/action-button";
import { Badge, Card, PageHeader } from "@/components/app/blocks";
import { EntityForm, type Field } from "@/components/app/entity-form";
import { getI18n } from "@/i18n/server";
import { adminUserDetailSchema } from "@/lib/api/schemas";
import { api, requireRole } from "@/lib/api/server";
import { formatDate, toOptions } from "@/lib/format";

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ t }, admin, { id }] = await Promise.all([getI18n(), requireRole("admin"), params]);
  const path = `/admin/users/${encodeURIComponent(id)}`;
  const user = await api(path, adminUserDetailSchema);
  const { admin: text, auth, enums, labels } = t.app;
  const facts = [
    { name: labels.role, value: enums.role[user.role] },
    { name: text.joined, value: formatDate(user.created_at) },
    ...(user.role === "admin" ? [] : [{ name: text.courses, value: user.course_count }]),
    ...(user.role === "student"
      ? [{ name: text.works, value: user.work_count }, { name: text.tests, value: user.attempt_count }]
      : []),
  ];
  const editFields: Field[] = [{ name: "full_name", label: auth.fullName, value: user.full_name, autoComplete: "off" }];
  if (!user.has_data) {
    editFields.push({ name: "role", label: labels.role, type: "select", value: user.role, options: toOptions(enums.role) });
  }
  return (
    <>
      <PageHeader title={user.full_name} text={user.email}>
        <Badge tone={user.is_active ? "good" : "bad"}>{user.is_active ? text.active : text.blocked}</Badge>
      </PageHeader>
      <div className="space-y-6">
        <Card title={text.data}>
          <dl className="grid gap-4 sm:grid-cols-3">
            {facts.map((fact) => (
              <div key={fact.name}>
                <dt className="text-sm text-muted-foreground">{fact.name}</dt>
                <dd className="font-medium">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {user.id === admin.id ? (
          <p className="text-muted-foreground">{text.self}</p>
        ) : (
          <>
            <Card title={text.edit}>
              <EntityForm key={`${user.role}-${user.has_data}`} schema="adminEdit" method="PATCH" path={path} fields={editFields} />
              {user.has_data && <p className="mt-4 text-sm text-muted-foreground">{text.roleLocked}</p>}
            </Card>
            <Card title={text.password}>
              <EntityForm
                schema="adminPassword"
                path={`${path}/password`}
                fields={[{ name: "new_password", label: text.password, type: "password", hint: `${auth.passwordHint}. ${text.passwordHint}`, autoComplete: "new-password" }]}
              />
            </Card>
            <Card title={text.access}>
              <p className="mb-4 text-muted-foreground">{text.accessText}</p>
              <div className="flex flex-wrap items-start gap-3">
                {user.is_active ? (
                  <ActionButton key="block" label={text.block} method="PATCH" path={path} body={{ is_active: false }} confirm={text.blockConfirm} />
                ) : (
                  <ActionButton key="unblock" label={text.unblock} method="PATCH" path={path} body={{ is_active: true }} variant="default" />
                )}
                {!user.has_data && (
                  <ActionButton label={text.delete} method="DELETE" path={path} confirm={text.deleteConfirm} redirectTo="/admin/users" variant="destructive" />
                )}
              </div>
              {user.has_data && <p className="mt-4 text-sm text-muted-foreground">{text.deleteLocked}</p>}
            </Card>
          </>
        )}
      </div>
    </>
  );
}
