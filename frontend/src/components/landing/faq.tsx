import { ChevronDown } from "lucide-react";

import type { LandingDictionary } from "@/i18n/landing/ru";

export function Faq({ t }: { t: LandingDictionary["faq"] }) {
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-16 px-4 py-16 sm:px-6 lg:py-20">
      <h2 className="text-3xl font-bold tracking-tight">{t.title}</h2>
      <div className="mt-6 divide-y border-y">
        {t.items.map(({ q, a }) => (
          <details key={q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-5 text-lg font-semibold outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown aria-hidden className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180" />
            </summary>
            <p className="pr-9 pb-5 text-lg leading-relaxed text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
