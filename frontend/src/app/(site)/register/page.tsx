import Link from "next/link";
import { redirect } from "next/navigation";

import { Card } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { getI18n } from "@/i18n/server";
import { isSignedIn } from "@/lib/api/server";

export default async function RegisterPage() {
  if (await isSignedIn()) redirect("/dashboard");
  const { locale, t } = await getI18n();
  const { auth, nav, enums, labels } = t.app;
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight">{auth.registerTitle}</h1>
      <p className="mt-2 mb-6 text-muted-foreground">{auth.registerText}</p>
      <Card>
        <EntityForm
          key={locale}
          schema="register"
          path="/auth/register"
          submitLabel={nav.register}
          redirectTo="/dashboard"
          extra={{ preferred_language: locale }}
          fields={[
            {
              name: "role",
              label: auth.role,
              type: "select",
              placeholder: labels.chooseRole,
              options: [
                { value: "teacher", label: enums.role.teacher },
                { value: "student", label: enums.role.student },
              ],
            },
            { name: "full_name", label: auth.fullName, autoComplete: "name" },
            { name: "email", label: auth.email, type: "email", autoComplete: "email" },
            { name: "password", label: auth.password, type: "password", hint: auth.passwordHint, autoComplete: "new-password" },
          ]}
        />
      </Card>
      <p className="mt-6">
        {auth.hasAccount}{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">{nav.login}</Link>
      </p>
    </div>
  );
}
