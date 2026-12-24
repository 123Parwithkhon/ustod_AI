import { Card, PageHeader } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { getI18n } from "@/i18n/server";
import { getUser } from "@/lib/api/server";
import { toOptions } from "@/lib/format";

export default async function SettingsPage() {
  const [{ t }, user] = await Promise.all([getI18n(), getUser()]);
  const { settings: text, nav, auth, labels, enums } = t.app;
  return (
    <>
      <PageHeader title={nav.settings} text={user.email} />
      <div className="space-y-6">
        <Card title={text.profile}>
          <EntityForm
            schema="profile"
            method="PATCH"
            path="/auth/me"
            syncLocale
            fields={[
              { name: "full_name", label: auth.fullName, value: user.full_name, autoComplete: "name" },
              { name: "preferred_language", label: labels.interfaceLanguage, type: "select", value: user.preferred_language, options: toOptions(enums.language) },
            ]}
          />
        </Card>
        <Card title={text.password}>
          <EntityForm
            schema="password"
            path="/auth/password"
            fields={[
              { name: "current_password", label: text.current, type: "password", autoComplete: "current-password" },
              { name: "new_password", label: text.new, type: "password", hint: auth.passwordHint, autoComplete: "new-password" },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
