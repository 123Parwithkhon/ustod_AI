import Link from "@/lib/link";

import { Faq } from "@/components/landing/faq";
import { Hero, Lanes } from "@/components/landing/hero";
import { MaterialsDemo } from "@/components/landing/materials-demo";
import { RoleSteps } from "@/components/landing/role-steps";
import { ShieldDemo } from "@/components/landing/shield-demo";
import { InstallPrompt } from "@/components/layout/install-prompt";
import { SiteHeader } from "@/components/layout/site-header";
import type { Locale } from "@/i18n/config";
import { ru } from "@/i18n/ru";
import { tg } from "@/i18n/tg";
import { cn } from "@/lib/utils";
import { basePath } from "./base-path";
import { RememberLocale } from "./trial/remember-locale";

const pages = {
  ru: {
    t: ru,
    home: "/",
    name: "Русский",
    notice: "Платформу можно попробовать прямо здесь: зарегистрируйтесь или войдите в готовый пример. Данные хранятся только в вашем браузере, вместо AI работает простая программа.",
    start: { q: "Как начать?", a: "Нажмите «Регистрация» и выберите роль. Или нажмите «Войти» и откройте готовый пример одной кнопкой. Это пробный режим: преподаватель и студент должны входить в одном и том же браузере, по очереди. В полной версии каждый работает со своего устройства." },
  },
  tg: {
    t: tg,
    home: "/tg/",
    name: "Тоҷикӣ",
    notice: "Платформаро ҳамин ҷо санҷидан мумкин аст: сабти ном шавед ё ба намунаи тайёр дароед. Маълумот танҳо дар браузери шумо нигоҳ дошта мешавад, ба ҷойи AI барномаи оддӣ кор мекунад.",
    start: { q: "Чӣ тавр оғоз кунам?", a: "«Сабти ном»-ро пахш карда, нақшро интихоб кунед. Ё «Даромадан»-ро пахш карда, намунаи тайёрро бо як тугма кушоед. Ин реҷаи санҷишӣ аст: омӯзгор ва донишҷӯ бояд бо навбат дар ҳамон як браузер дароянд. Дар нусхаи пурра ҳар кас аз дастгоҳи худ кор мекунад." },
  },
};

export function Showcase({ locale }: { locale: Locale }) {
  const { t, home, notice, start } = pages[locale];
  const { hero, lanes, materials, shield, steps, faq } = t.landing;
  const language = (
    <div role="group" aria-label={t.nav.language} className="flex rounded-lg bg-muted p-0.5">
      {(["ru", "tg"] as const).map((item) => (
        <Link
          key={item}
          href={pages[item].home}
          lang={item}
          aria-current={item === locale ? "page" : undefined}
          className={cn(
            "flex min-h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground",
            item === locale && "bg-background text-foreground shadow-sm",
          )}
        >
          {pages[item].name}
        </Link>
      ))}
    </div>
  );

  return (
    <div lang={locale} className="flex min-h-screen flex-col">
      <SiteHeader t={t.nav} home={home} language={language} account={[{ href: "/login", label: t.app.nav.login }, { href: "/register", label: t.app.nav.register }]} />
      <main className="flex-1">
        <p className="bg-accent px-4 py-3 text-center text-accent-foreground">{notice}</p>
        <Hero t={hero} />
        <Lanes t={lanes} />
        <MaterialsDemo t={materials} />
        <ShieldDemo t={shield} />
        <RoleSteps t={steps} />
        {/* Последний ответ объясняет пробный режим */}
        <Faq t={{ ...faq, items: [...faq.items.slice(0, -1), start] }} />
      </main>
      <footer className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground sm:px-6">UstodAI. {t.footer}</p>
      </footer>
      <RememberLocale locale={locale} />
      <InstallPrompt t={t.install} basePath={basePath} />
    </div>
  );
}
