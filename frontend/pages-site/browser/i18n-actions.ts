/** Замена @/i18n/actions. */
import { isLocale } from "@/i18n/config";
import { readLocale, saveLocale } from "./locale";
import { refreshPage } from "./location";

export async function setLocale(formData: FormData): Promise<void> {
  const locale = formData.get("locale");
  if (!isLocale(locale) || locale === readLocale()) return;
  saveLocale(locale);
  refreshPage();
}
