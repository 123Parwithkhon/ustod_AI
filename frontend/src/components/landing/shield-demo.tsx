import type { LandingDictionary } from "@/i18n/landing/ru";

export function ShieldDemo({ t }: { t: LandingDictionary["shield"] }) {
  return (
    <section id="shield" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 lg:py-20">
      <h2 className="max-w-3xl text-3xl font-bold tracking-tight text-balance">{t.title}</h2>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">{t.text}</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-4">
          <div className="mr-6 rounded-2xl rounded-bl-sm bg-primary p-5 text-primary-foreground sm:mr-16 sm:p-6">
            <p className="text-sm">{t.questionLabel}</p>
            <p className="mt-1 text-lg leading-snug font-semibold">{t.question}</p>
          </div>
          <div className="ml-6 rounded-2xl rounded-br-sm bg-muted p-5 sm:ml-16 sm:p-6">
            <p className="text-sm text-muted-foreground">{t.answerLabel}</p>
            <p className="mt-1 text-lg leading-relaxed">{t.answer}</p>
          </div>
          <div className="mr-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl rounded-bl-sm border bg-card p-5 shadow-sm sm:mr-16 sm:p-6">
            <p className="shrink-0">
              <span className="text-5xl font-bold tracking-tight text-primary">{t.score}</span>{" "}
              <span className="text-muted-foreground">{t.scoreOf}</span>
            </p>
            <div className="min-w-48 flex-1">
              <p className="text-sm text-muted-foreground">{t.scoreLabel}</p>
              <p className="mt-1 leading-relaxed">{t.feedback}</p>
            </div>
          </div>
        </div>

        <aside className="flex flex-col rounded-2xl bg-navy p-6 text-navy-foreground sm:p-8">
          <h3 className="text-xl font-bold">{t.reportTitle}</h3>
          <dl className="mt-5 divide-y divide-white/15">
            {t.report.map(({ label, text }) => (
              <div key={label} className="py-3.5 first:pt-0">
                <dt className="text-sm text-navy-muted">{label}</dt>
                <dd className="mt-0.5 text-lg font-medium">{text}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      <div className="mt-8 rounded-2xl bg-accent p-6 sm:p-8">
        <h3 className="text-xl font-bold">{t.verdictTitle}</h3>
        <p className="mt-2 max-w-3xl text-lg leading-relaxed">{t.verdict}</p>
      </div>
    </section>
  );
}
