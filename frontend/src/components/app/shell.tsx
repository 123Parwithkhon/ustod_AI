"use client";

import {
  BarChart3, BookOpen, ClipboardList, FileText, GraduationCap, Home, LogOut, Menu, ListChecks,
  Puzzle, Settings, ShieldCheck, Trophy, Users, X, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { request } from "@/lib/api/client";
import { cn } from "@/lib/utils";

const icons = {
  home: Home, courses: GraduationCap, materials: BookOpen, tests: ListChecks, cases: Puzzle,
  assignments: ClipboardList, works: FileText, shield: ShieldCheck, analytics: BarChart3,
  results: Trophy, settings: Settings, users: Users,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof icons };

type Props = {
  items: NavItem[];
  userName: string;
  roleName: string;
  texts: { nav: string; open: string; close: string; logout: string; skip: string };
  language: ReactNode;
  children: ReactNode;
};

export function Shell({ items, userName, roleName, texts, language, children }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await request("POST", "/auth/logout");
    // Полная перезагрузка стирает страницы прошлого пользователя из памяти
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-muted/60 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 bg-background p-3 focus:not-sr-only focus:absolute">
        {texts.skip}
      </a>
      <aside className="sticky top-0 z-40 bg-navy text-navy-foreground lg:flex lg:h-screen lg:flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Link href="/dashboard" className="text-xl font-bold tracking-tight">
            Ustod<span className="text-marker">AI</span>
          </Link>
          <Button
            variant="ghost"
            className="size-10 hover:bg-white/10 hover:text-white aria-expanded:bg-white/10 aria-expanded:text-white lg:hidden"
            aria-expanded={open}
            aria-controls="app-nav"
            aria-label={open ? texts.close : texts.open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
        <div
          id="app-nav"
          className={cn(
            "max-h-[calc(100dvh-4rem)] flex-1 flex-col overflow-y-auto px-3 pb-4 lg:flex lg:max-h-none",
            open ? "flex" : "hidden",
          )}
        >
          <nav aria-label={texts.nav} className="flex-1 space-y-0.5">
            {items.map(({ href, label, icon }) => {
              const Icon = icons[icon];
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-navy-muted transition-colors hover:bg-white/10 hover:text-white",
                    active && "bg-primary font-medium text-white hover:bg-primary",
                  )}
                >
                  <Icon aria-hidden className="size-5 shrink-0" />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 border-t border-white/15 px-3 pt-4">
            <p className="font-medium break-words">{userName}</p>
            <p className="text-sm text-navy-muted">{roleName}</p>
            <button
              type="button"
              onClick={logout}
              className="mt-2 flex min-h-10 items-center gap-2 text-navy-muted hover:text-white"
            >
              <LogOut aria-hidden className="size-4" />
              {texts.logout}
            </button>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex justify-end px-4 pt-4 sm:px-8">{language}</div>
        <main id="content" className="mx-auto max-w-5xl px-4 pt-4 pb-16 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
