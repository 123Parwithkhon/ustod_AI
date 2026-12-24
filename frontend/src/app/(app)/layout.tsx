import type { ReactNode } from "react";

import { Shell, type NavItem } from "@/components/app/shell";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { getI18n } from "@/i18n/server";
import type { User } from "@/lib/api/schemas";
import { getUser } from "@/lib/api/server";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [{ locale, t }, user] = await Promise.all([getI18n(), getUser()]);
  const { nav, enums } = t.app;
  const menus: Record<User["role"], NavItem[]> = {
    admin: [
      { href: "/dashboard", label: nav.dashboard, icon: "home" },
      { href: "/admin/users", label: nav.users, icon: "users" },
      { href: "/admin/courses", label: nav.allCourses, icon: "courses" },
      { href: "/settings", label: nav.settings, icon: "settings" },
    ],
    teacher: [
      { href: "/dashboard", label: nav.dashboard, icon: "home" },
      { href: "/courses", label: nav.courses, icon: "courses" },
      { href: "/materials", label: nav.materials, icon: "materials" },
      { href: "/tests", label: nav.generator, icon: "tests" },
      { href: "/cases", label: nav.cases, icon: "cases" },
      { href: "/works", label: nav.works, icon: "works" },
      { href: "/shield", label: nav.shield, icon: "shield" },
      { href: "/analytics", label: nav.analytics, icon: "analytics" },
      { href: "/settings", label: nav.settings, icon: "settings" },
    ],
    student: [
      { href: "/dashboard", label: nav.dashboard, icon: "home" },
      { href: "/courses", label: nav.courses, icon: "courses" },
      { href: "/materials", label: nav.materials, icon: "materials" },
      { href: "/tests", label: nav.tests, icon: "tests" },
      { href: "/assignments", label: nav.assignments, icon: "assignments" },
      { href: "/works", label: nav.myWorks, icon: "works" },
      { href: "/check", label: nav.check, icon: "shield" },
      { href: "/results", label: nav.results, icon: "results" },
      { href: "/settings", label: nav.settings, icon: "settings" },
    ],
  };

  return (
    <Shell
      items={menus[user.role]}
      userName={user.full_name}
      roleName={enums.role[user.role]}
      texts={{ nav: t.nav.label, open: t.nav.openMenu, close: t.nav.closeMenu, logout: nav.logout, skip: nav.skip }}
      language={<LanguageSwitcher current={locale} label={t.nav.language} />}
    >
      {children}
    </Shell>
  );
}
