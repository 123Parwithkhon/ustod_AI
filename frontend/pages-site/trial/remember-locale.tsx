"use client";

import { useEffect } from "react";

import type { Locale } from "@/i18n/config";
import { saveLocale } from "../browser/locale";

/** Кабинет откроется на том же языке, что и лендинг. */
export function RememberLocale({ locale }: { locale: Locale }) {
  useEffect(() => saveLocale(locale), [locale]);
  return null;
}
