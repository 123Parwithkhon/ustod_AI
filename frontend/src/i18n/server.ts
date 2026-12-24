import "server-only";
import { cookies } from "next/headers";
import { defaultLocale, isLocale, localeCookie, type Locale } from "./config";
import { ru, type Dictionary } from "./ru";
import { tg } from "./tg";

const dictionaries: Record<Locale, Dictionary> = { ru, tg };

export async function getI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const value = (await cookies()).get(localeCookie)?.value;
  const locale = isLocale(value) ? value : defaultLocale;
  return { locale, t: dictionaries[locale] };
}
