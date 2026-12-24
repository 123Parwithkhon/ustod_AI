/** Язык хранится в браузере: cookie на готовых страницах прочитать некому. */
import { defaultLocale, isLocale, localeCookie, type Locale } from "@/i18n/config";

export function readLocale(): Locale {
  try {
    const value = localStorage.getItem(localeCookie);
    return isLocale(value) ? value : defaultLocale;
  } catch {
    return defaultLocale;
  }
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(localeCookie, locale);
  } catch {
    // Хранилище запрещено: останется язык по умолчанию
  }
}
