import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { LandingDictionary } from "@/i18n/landing/ru";

export function RoleSteps({ t }: { t: LandingDictionary["steps"] }) {
  const roles = [
    { id: "teacher", ...t.teacher },
    { id: "student", ...t.student },
  ];

  return (
    <section id="steps" className="scroll-mt-16 bg-muted">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <Tabs defaultValue="teacher" className="grid gap-8 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">{t.title}</h2>
            <p className="mt-3 text-lg text-muted-foreground">{t.text}</p>
            <TabsList
              aria-label={t.tabsLabel}
              className="mt-6 grid w-full max-w-sm grid-cols-2 rounded-xl bg-card p-1 shadow-sm group-data-horizontal/tabs:h-auto"
            >
              {roles.map(({ id, tab }) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="h-11 rounded-lg px-2 text-sm data-active:bg-primary data-active:text-primary-foreground sm:text-base"
                >
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {roles.map(({ id, items }) => (
            <TabsContent key={id} value={id} className="text-base lg:min-h-[33rem]">
              <ol>
                {items.map((item, index) => (
                  <li key={item.title} className="group relative flex gap-5 pb-8 last:pb-0">
                    <span aria-hidden className="absolute top-10 bottom-0 left-5 w-px bg-primary/30 group-last:hidden" />
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground"
                    >
                      {index + 1}
                    </span>
                    <div className="pt-1.5">
                      <h3 className="text-xl leading-snug font-semibold">{item.title}</h3>
                      <p className="mt-1 leading-relaxed text-muted-foreground">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}
