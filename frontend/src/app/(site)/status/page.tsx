import type { Metadata } from "next";

import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { getSystemHealth } from "@/lib/api/health";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.status.title} | UstodAI` };
}

export default async function StatusPage() {
  const [{ t }, health] = await Promise.all([getI18n(), getSystemHealth()]);
  const { hints, states } = t.status;

  const databaseHint = {
    ok: null,
    unknown: null,
    unavailable: hints.database,
    schema_missing: hints.schema,
  }[health.database];

  const rows = [
    { name: t.status.api, state: health.api, hint: health.api === "ok" ? null : hints.api },
    { name: t.status.database, state: health.database, hint: databaseHint },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{t.status.title}</h1>
      <p className="mt-3 text-muted-foreground">{t.status.text}</p>
      <ul className="mt-8 divide-y rounded-xl border bg-card shadow-sm">
        {rows.map((row) => (
          <li key={row.name} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{row.name}</span>
              <span className={cn("font-semibold", row.state === "ok" ? "text-success" : "text-destructive")}>
                {states[row.state]}
              </span>
            </div>
            {row.hint && <p className="mt-2 text-sm text-muted-foreground">{row.hint}</p>}
          </li>
        ))}
      </ul>
      {/* Обычная форма GET: перезагружает страницу и повторяет проверку */}
      <form action="/status" className="mt-6">
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-4")}>
          {t.status.refresh}
        </button>
      </form>
    </div>
  );
}
