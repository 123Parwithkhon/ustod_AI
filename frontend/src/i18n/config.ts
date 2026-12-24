export const locales = ["ru", "tg"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ru";
export const localeCookie = "ustodai_locale";

export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value);
}
