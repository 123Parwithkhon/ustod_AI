import Link from "next/link";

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

const pages = {
  ru: {
    t: ru,
    home: "/",
    name: "Русский",
    notice: "Это демонстрационная страница: здесь показаны примеры. Регистрация и AI работают в полной версии проекта.",
    start: { q: "Как начать?", a: "Здесь можно посмотреть примеры. Работать со своими лекциями можно в полной версии: зарегистрируйтесь там, выберите роль и входите по почте и паролю." },
  },
  tg: {
    t: tg,
    home: "/tg/",
    name: "Тоҷикӣ",
    notice: "Ин саҳифаи намоишӣ аст: дар он намунаҳо нишон дода шудаанд. Сабти ном ва AI дар нусхаи пурраи лоиҳа кор мекунанд.",
    start: { q: "Чӣ тавр оғоз кунам?", a: "Дар ин ҷо намунаҳоро дидан мумкин аст. Бо лексияҳои худ дар нусхаи пурра кор кардан мумкин аст: он ҷо сабти ном шавед, нақшро интихоб кунед ва бо почта ва парол дароед." },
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
      <SiteHeader t={t.nav} home={home} language={language} account={[]} />
      <main className="flex-1">
        <p className="bg-accent px-4 py-3 text-center text-accent-foreground">{notice}</p>
        <Hero t={hero} withStart={false} />
        <Lanes t={lanes} />
        <MaterialsDemo t={materials} />
        <ShieldDemo t={shield} />
        <RoleSteps t={steps} />
        {/* Последний ответ на основном сайте зовёт регистрироваться, здесь он другой */}
        <Faq t={{ ...faq, items: [...faq.items.slice(0, -1), start] }} />
      </main>
      <footer className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground sm:px-6">UstodAI. {t.footer}</p>
      </footer>
      <InstallPrompt t={t.install} basePath={basePath} />
    </div>
  );
}
