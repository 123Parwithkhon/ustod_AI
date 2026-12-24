import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import type { AppDictionary } from "@/i18n/app/ru";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/ru";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

export type NavLink = { href: string; label: string };

type Props = { locale: Locale; t: Dictionary["nav"]; app: AppDictionary["nav"]; signedIn: boolean };

export function SiteHeader({ locale, t, app, signedIn }: Props) {
  const links: NavLink[] = [
    { href: "/#materials", label: t.materials },
    { href: "/#shield", label: t.shield },
    { href: "/#steps", label: t.steps },
    { href: "/#faq", label: t.faq },
  ];
  const account: NavLink[] = signedIn
    ? [{ href: "/dashboard", label: app.cabinet }]
    : [
        { href: "/login", label: app.login },
        { href: "/register", label: app.register },
      ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Logo />
        <nav aria-label={t.label} className="mx-auto hidden gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto lg:ml-0">
          <LanguageSwitcher current={locale} label={t.language} />
        </div>
        <div className="hidden gap-1 lg:flex">
          {account.map((link, index) => (
            <Link
              key={link.href}
              href={link.href}
              className={buttonVariants({
                variant: index === account.length - 1 ? "default" : "ghost",
                className: "h-10 px-4",
              })}
            >
              {link.label}
            </Link>
          ))}
        </div>
        <MobileMenu links={[...account, ...links]} label={t.label} openLabel={t.openMenu} closeLabel={t.closeMenu} />
      </div>
    </header>
  );
}
