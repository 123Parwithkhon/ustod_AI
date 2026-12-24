import Link from "@/lib/link";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ru";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

export type NavLink = { href: string; label: string };

type Props = {
  t: Dictionary["nav"];
  /** Переключатель языка */
  language: ReactNode;
  /** Кнопки справа, последняя выделена. Может быть пустым */
  account: NavLink[];
  /** Адрес страницы, на которой лежат разделы */
  home?: string;
};

export function SiteHeader({ t, language, account, home = "/" }: Props) {
  const links: NavLink[] = [
    { href: `${home}#materials`, label: t.materials },
    { href: `${home}#shield`, label: t.shield },
    { href: `${home}#steps`, label: t.steps },
    { href: `${home}#faq`, label: t.faq },
  ];

  return (
    <header className="sticky top-0 z-40 lg:top-[var(--notice,0px)] border-b bg-background">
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
          {language}
        </div>
        <div className="hidden gap-1 lg:not-empty:flex">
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
