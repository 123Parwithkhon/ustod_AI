import { ArrowDown } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import type { LandingDictionary } from "@/i18n/landing/ru";
import { cn } from "@/lib/utils";

type HeroProps = {
  t: LandingDictionary["hero"];
  /** Кнопка регистрации. На демо-странице регистрации нет. */
  withStart?: boolean;
};

export function Hero({ t, withStart = true }: HeroProps) {
  return (
    <section className="overflow-hidden bg-navy text-navy-foreground">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-20">
        <div>
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.12]">
            {t.title}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-navy-muted">{t.text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {withStart && (
              <Link href="/register" className={cn(buttonVariants(), "h-12 px-6 text-base")}>
                {t.start}
              </Link>
            )}
            <Link
              href="#materials"
              className={cn(
                buttonVariants({ variant: withStart ? "ghost" : "default" }),
                "h-12 px-6 text-base",
                withStart && "border-white/25 hover:bg-white/10 hover:text-white",
              )}
            >
              {t.primary}
            </Link>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mr-6 rounded-md bg-card px-6 pt-6 pb-20 text-card-foreground shadow-2xl sm:mr-12 sm:px-8 sm:pt-8">
            <p className="text-sm text-muted-foreground">{t.paper.caption}</p>
            <p className="mt-1 text-xl font-bold">{t.paper.title}</p>
            <p className="mt-4 leading-8">
              {t.paper.before} <mark className="hero-mark px-0.5 text-inherit">{t.paper.highlight}</mark>{" "}
              {t.paper.after}
            </p>
          </div>
          <div className="hero-question relative -mt-14 ml-6 rounded-2xl bg-primary p-5 text-primary-foreground shadow-2xl sm:ml-20">
            <p className="text-sm">{t.question.label}</p>
            <p className="mt-1 text-xl leading-snug font-semibold">{t.question.text}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

type Lane = LandingDictionary["lanes"]["lecture"];

export function Lanes({ t }: { t: LandingDictionary["lanes"] }) {
  const lanes: (Lane & { href: string })[] = [
    { ...t.lecture, href: "#materials" },
    { ...t.work, href: "#shield" },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
      <h2 className="text-3xl font-bold tracking-tight">{t.title}</h2>
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {lanes.map((lane) => (
          <article key={lane.href} className="flex flex-col rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
            <h3 className="text-2xl font-bold tracking-tight">{lane.title}</h3>
            <p className="mt-6 text-sm text-muted-foreground">{t.from}</p>
            <p className="mt-1.5 rounded-lg bg-muted px-4 py-3 font-medium">{lane.input}</p>
            <ArrowDown aria-hidden className="mx-auto my-3 size-6 text-primary" />
            <p className="text-sm text-muted-foreground">{t.to}</p>
            <ul className="mt-1.5 grid flex-1 gap-2 sm:grid-cols-2">
              {lane.outputs.map((output) => (
                <li key={output} className="flex items-center rounded-lg bg-accent px-4 py-3 font-medium">
                  {output}
                </li>
              ))}
            </ul>
            <Link
              href={lane.href}
              className="mt-6 self-start font-semibold text-primary underline-offset-4 hover:underline"
            >
              {lane.link}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
