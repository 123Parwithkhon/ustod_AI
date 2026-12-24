import { setLocale } from "@/i18n/actions";
import { locales, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

const names: Record<Locale, string> = { ru: "Русский", tg: "Тоҷикӣ" };

export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  return (
    <form action={setLocale} role="group" aria-label={label} className="flex rounded-lg bg-muted p-0.5">
      {locales.map((locale) => (
        <button
          key={locale}
          type="submit"
          name="locale"
          value={locale}
          lang={locale}
          aria-pressed={locale === current}
          className={cn(
            "min-h-9 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            locale === current && "bg-background text-foreground shadow-sm",
          )}
        >
          {names[locale]}
        </button>
      ))}
    </form>
  );
}
