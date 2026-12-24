"use client";

import { Fragment, useEffect, useState, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";

import AppLayout from "@/app/(app)/layout";
import AnalyticsPage from "@/app/(app)/analytics/page";
import AdminCoursesPage from "@/app/(app)/admin/courses/page";
import AdminUserPage from "@/app/(app)/admin/users/[id]/page";
import AdminUsersPage from "@/app/(app)/admin/users/page";
import AssignmentsPage from "@/app/(app)/assignments/page";
import CasesPage from "@/app/(app)/cases/page";
import CheckPage from "@/app/(app)/check/page";
import CoursePage from "@/app/(app)/courses/[id]/page";
import CoursesPage from "@/app/(app)/courses/page";
import DashboardPage from "@/app/(app)/dashboard/page";
import MaterialPage from "@/app/(app)/materials/[id]/page";
import MaterialsPage from "@/app/(app)/materials/page";
import ResultsPage from "@/app/(app)/results/page";
import SettingsPage from "@/app/(app)/settings/page";
import ShieldPage from "@/app/(app)/shield/page";
import TestPage from "@/app/(app)/tests/[id]/page";
import TestsPage from "@/app/(app)/tests/page";
import WorkPage from "@/app/(app)/works/[id]/page";
import WorksPage from "@/app/(app)/works/page";
import LoginPage from "@/app/(site)/login/page";
import RegisterPage from "@/app/(site)/register/page";
import { TextProvider } from "@/components/app/text-provider";
import { InstallPrompt } from "@/components/layout/install-prompt";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { SiteHeader } from "@/components/layout/site-header";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/ru";
import { basePath } from "../base-path";
import { getI18n } from "../browser/i18n-server";
import { currentPage, onPageChange, openPage, refreshPage } from "../browser/location";
import { NotFound, Redirect } from "../browser/navigation";
import { download } from "./backend";
import { DemoPanel } from "./demo-panel";
import { TrialError } from "./error";
import { trialTexts } from "./texts";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> };
type Page = (props: Props) => Promise<ReactNode>;

// Страницы основного сайта вызываются как обычные функции: сервера, который бы их собрал, здесь нет
const sitePages: Record<string, Page> = { "/login": LoginPage, "/register": RegisterPage };
const appPages: Record<string, Page> = {
  "/dashboard": DashboardPage, "/courses": CoursesPage, "/courses/:id": CoursePage, "/materials": MaterialsPage, "/materials/:id": MaterialPage,
  "/tests": TestsPage, "/tests/:id": TestPage, "/cases": CasesPage, "/works": WorksPage, "/works/:id": WorkPage, "/shield": ShieldPage,
  "/analytics": AnalyticsPage, "/assignments": AssignmentsPage, "/check": CheckPage, "/results": ResultsPage, "/settings": SettingsPage,
  "/admin/users": AdminUsersPage, "/admin/users/:id": AdminUserPage, "/admin/courses": AdminCoursesPage,
};

type View = { locale: Locale; t: Dictionary; content: ReactNode };

async function render(address: string): Promise<View> {
  const { locale, t } = await getI18n();
  const [path, search] = address.split("?");
  const last = path.slice(path.lastIndexOf("/") + 1);
  const pattern = appPages[path] ? path : `${path.slice(0, path.lastIndexOf("/"))}/:id`;
  const props: Props = { params: Promise.resolve({ id: last }), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(search))) };

  if (sitePages[path]) {
    const page = await sitePages[path](props);
    const content = (
      <div className="flex min-h-screen flex-col">
        <SiteHeader
          t={t.nav}
          language={<LanguageSwitcher current={locale} label={t.nav.language} />}
          account={[{ href: "/login", label: t.app.nav.login }, { href: "/register", label: t.app.nav.register }]}
        />
        <main className="flex-1">
          <Fragment key={path}>{page}</Fragment>
          <DemoPanel t={trialTexts[locale]} roles={t.app.enums.role} />
        </main>
      </div>
    );
    return { locale, t, content };
  }

  let page: ReactNode;
  try {
    if (!appPages[pattern]) throw new NotFound();
    page = await appPages[pattern](props);
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    page = <h1 className="py-12 text-2xl font-bold">{t.notFound.title}</h1>;
  }
  // Ключ с адресом: на новой странице формы начинаются с чистого листа
  return { locale, t, content: await AppLayout({ children: <Fragment key={address}>{page}</Fragment> }) };
}

async function saveToDisk(path: string, errors: Record<string, string>): Promise<void> {
  try {
    const { file, name } = await download(path);
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name.replace(/[\\/:*?"<>|]/g, "_");
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    console.error(error);
    window.alert(errors[error instanceof TrialError ? error.code : "internal_error"] ?? errors.internal_error);
  }
}

export function TrialApp() {
  const [view, setView] = useState<View | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let latest = 0;
    let shown = "";
    const show = async () => {
      latest += 1;
      const number = latest;
      const address = currentPage();
      try {
        const next = await render(address);
        // Пока страница готовилась, могли открыть другую
        if (number !== latest) return;
        setView(next);
        setFailed(false);
        document.documentElement.lang = next.locale;
        if (shown && shown !== address) window.scrollTo(0, 0);
        shown = address;
      } catch (error) {
        if (number !== latest) return;
        if (error instanceof Redirect) {
          window.location.replace(`#${error.path}`);
          return;
        }
        console.error(error);
        setFailed(true);
      }
    };
    const stop = onPageChange(show);
    void show();
    return () => {
      latest = -1;
      stop();
    };
  }, []);

  if (failed) {
    const text = trialTexts[view?.locale ?? "ru"];
    return (
      <main role="alert" className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-2xl font-bold">{text.failed}</h1>
        <p className="mt-2 mb-5 text-muted-foreground">{text.failedText}</p>
        <Button className="h-11 px-5" onClick={refreshPage}>{text.retry}</Button>
      </main>
    );
  }
  if (!view) return <p role="status" className="p-8 text-muted-foreground">Загрузка… / Бор мешавад…</p>;

  const { locale, t, content } = view;

  const onClick = (event: MouseEvent) => {
    const link = (event.target as Element).closest("a");
    const href = link?.getAttribute("href");
    if (!href) return;
    if (href.startsWith("/api/v1/")) {
      event.preventDefault();
      void saveToDisk(href.slice("/api/v1".length), t.app.errors);
    } else if (href.startsWith("#")) {
      // Решётка занята адресами страниц, поэтому к разделу прокручиваем сами
      event.preventDefault();
      const target = document.getElementById(href.slice(1));
      target?.setAttribute("tabindex", "-1");
      target?.focus();
    } else if (locale === "tg" && (href === `${basePath}/` || href.startsWith(`${basePath}/#`))) {
      event.preventDefault();
      window.location.assign(href.replace(`${basePath}/`, `${basePath}/tg/`));
    }
  };

  /** Обычные формы поиска: параметры добавляются к адресу внутри приложения. */
  const onSubmit = (event: SyntheticEvent) => {
    const form = event.target as HTMLFormElement;
    const action = form.getAttribute("action");
    if (!action?.startsWith("/")) return;
    event.preventDefault();
    const values = [...new FormData(form)].map(([name, value]) => [name, String(value)]);
    openPage(`${action}?${new URLSearchParams(values)}`);
  };

  return (
    <TextProvider texts={{ ui: t.app.ui, errors: t.app.errors }}>
      <div lang={locale} className="[--notice:2.5rem]" onClickCapture={onClick} onSubmitCapture={onSubmit}>
        {/* На компьютере полоса закреплена, меню и шапка стоят под ней (--notice) */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-accent px-4 py-2 text-center text-sm text-accent-foreground lg:sticky lg:top-0 lg:z-50 lg:h-(--notice) lg:flex-nowrap">
          <p>{trialTexts[locale].notice}</p>
          <a href={`${basePath}${locale === "tg" ? "/tg/" : "/"}`} className={buttonVariants({ variant: "link", className: "h-auto p-0" })}>{trialTexts[locale].about}</a>
        </div>
        {content}
      </div>
      <InstallPrompt t={t.install} basePath={basePath} />
    </TextProvider>
  );
}
