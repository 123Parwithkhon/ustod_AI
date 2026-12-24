import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { LandingDictionary } from "@/i18n/landing/ru";
import { cn } from "@/lib/utils";

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-medium text-primary">{label}</p>
      <div className="mt-1 leading-relaxed">{children}</div>
    </div>
  );
}

export function MaterialsDemo({ t }: { t: LandingDictionary["materials"] }) {
  const { summary, test, practicalCase, rubric } = t;
  const tabs: { id: string; label: string; content: ReactNode }[] = [
    {
      id: "summary",
      label: summary.tab,
      content: (
        <div className="space-y-5">
          <Block label={summary.ideaLabel}>
            <p className="text-lg font-semibold">{summary.idea}</p>
          </Block>
          <Block label={summary.termsLabel}>
            <dl className="space-y-1">
              {summary.terms.map(({ term, text }) => (
                <div key={term}>
                  <dt className="inline font-semibold">{term}: </dt>
                  <dd className="inline">{text}</dd>
                </div>
              ))}
            </dl>
          </Block>
          <Block label={summary.conclusionLabel}>{summary.conclusion}</Block>
        </div>
      ),
    },
    {
      id: "test",
      label: test.tab,
      content: (
        <div>
          <p className="text-sm font-medium text-primary">{test.easy}</p>
          <p className="mt-1 text-lg leading-snug font-semibold">{test.question}</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {test.options.map((option, index) => {
              const correct = index === test.correctIndex;
              return (
                <li
                  key={option}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-4 py-2.5",
                    correct && "border-success font-semibold text-success",
                  )}
                >
                  {option}
                  {correct && <Check role="img" aria-label={test.correctLabel} className="size-5" />}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 leading-relaxed">
            <span className="font-semibold">{test.explanationLabel}: </span>
            {test.explanation}
          </p>
          <p className="mt-4 text-muted-foreground">{test.more}</p>
        </div>
      ),
    },
    {
      id: "case",
      label: practicalCase.tab,
      content: (
        <div className="space-y-5">
          <p className="text-lg font-semibold">{practicalCase.title}</p>
          <Block label={practicalCase.situationLabel}>{practicalCase.situation}</Block>
          <Block label={practicalCase.taskLabel}>{practicalCase.task}</Block>
          <Block label={practicalCase.solutionLabel}>{practicalCase.solution}</Block>
        </div>
      ),
    },
    {
      id: "rubric",
      label: rubric.tab,
      content: (
        <div>
          <p>{rubric.text}</p>
          <ul className="mt-5 space-y-4">
            {rubric.items.map(({ name, weight }) => (
              <li key={name}>
                <div className="flex justify-between gap-4 font-medium">
                  <span>{name}</span>
                  <span className="tabular-nums">{weight}%</span>
                </div>
                <div aria-hidden className="mt-1.5 h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${weight}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 font-semibold">{rubric.total}</p>
        </div>
      ),
    },
  ];

  return (
    <section id="materials" className="scroll-mt-16 bg-muted">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <h2 className="text-3xl font-bold tracking-tight text-balance">{t.title}</h2>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t.text}</p>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
          <article className="rounded-md bg-card p-6 shadow-sm sm:p-8">
            <p className="text-sm text-muted-foreground">{t.lectureLabel}</p>
            <h3 className="mt-1 text-xl font-bold">{t.lectureTitle}</h3>
            {t.lecture.map((paragraph) => (
              <p key={paragraph} className="mt-3 leading-relaxed">
                {paragraph}
              </p>
            ))}
          </article>
          <Tabs defaultValue="summary" className="gap-0 overflow-hidden rounded-2xl bg-card shadow-lg">
            <TabsList
              variant="line"
              aria-label={t.tabsLabel}
              className="grid w-full grid-cols-4 gap-0 border-b p-0 group-data-horizontal/tabs:h-auto"
            >
              {tabs.map(({ id, label }) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="h-14 rounded-none px-1 text-[0.8125rem] after:bg-primary group-data-horizontal/tabs:after:bottom-0 data-active:text-primary sm:text-base"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            {tabs.map(({ id, content }) => (
              <TabsContent key={id} value={id} className="p-6 text-base sm:p-8 lg:min-h-[25rem]">
                {content}
              </TabsContent>
            ))}
          </Tabs>
        </div>
        <p className="mt-6 font-medium">{t.note}</p>
      </div>
    </section>
  );
}
