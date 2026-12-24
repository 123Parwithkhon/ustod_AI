import Link from "@/lib/link";
import type { ReactNode } from "react";

import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { SiteHeader } from "@/components/layout/site-header";
import { getI18n } from "@/i18n/server";
import { isSignedIn } from "@/lib/api/server";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [{ locale, t }, signedIn] = await Promise.all([getI18n(), isSignedIn()]);
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        t={t.nav}
        language={<LanguageSwitcher current={locale} label={t.nav.language} />}
        account={
          signedIn
            ? [{ href: "/dashboard", label: t.app.nav.cabinet }]
            : [
                { href: "/login", label: t.app.nav.login },
                { href: "/register", label: t.app.nav.register },
              ]
        }
      />
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-3 px-4 py-8 text-sm text-muted-foreground sm:px-6">
          <p>UstodAI. {t.footer}</p>
          <Link href="/status" className="underline-offset-4 hover:text-foreground hover:underline">
            {t.nav.status}
          </Link>
        </div>
      </footer>
    </div>
  );
}
