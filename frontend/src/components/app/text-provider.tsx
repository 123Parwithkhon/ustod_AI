"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { AppDictionary } from "@/i18n/app/ru";

type ClientTexts = Pick<AppDictionary, "ui" | "errors">;

const TextContext = createContext<ClientTexts | null>(null);

export function TextProvider({ texts, children }: { texts: ClientTexts; children: ReactNode }) {
  return <TextContext value={texts}>{children}</TextContext>;
}

export function useTexts() {
  const texts = useContext(TextContext);
  if (!texts) throw new Error("TextProvider is missing");
  const errorText = (code: string) => texts.errors[code] ?? texts.errors.internal_error;
  return { ui: texts.ui, errorText };
}
