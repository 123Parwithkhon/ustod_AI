import Link from "next/link";
import { redirect } from "next/navigation";

import { Card } from "@/components/app/blocks";
import { EntityForm } from "@/components/app/entity-form";
import { getI18n } from "@/i18n/server";
import { isSignedIn } from "@/lib/api/server";

export default async function LoginPage() {
  if (await isSignedIn()) redirect("/dashboard");
  const { auth, nav } = (await getI18n()).t.app;
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight">{auth.loginTitle}</h1>
      <p className="mt-2 mb-6 text-muted-foreground">{auth.loginText}</p>
      <Card>
        <EntityForm
          schema="login"
          path="/auth/login"
          submitLabel={nav.login}
          redirectTo="/dashboard"
          syncLocale
          fields={[
            { name: "email", label: auth.email, type: "email", autoComplete: "email" },
            { name: "password", label: auth.password, type: "password", autoComplete: "current-password" },
          ]}
        />
      </Card>
      <p className="mt-6">
        {auth.noAccount}{" "}
        <Link href="/register" className="font-medium text-primary underline-offset-4 hover:underline">{nav.register}</Link>
      </p>
    </div>
  );
}
