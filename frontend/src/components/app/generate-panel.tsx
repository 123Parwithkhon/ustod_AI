"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { request } from "@/lib/api/client";
import { inputClass } from "./blocks";
import { useTexts } from "./text-provider";

type Kind = "summary" | "test" | "case";
type Props = {
  documentId: string;
  defaultLanguage: Locale;
  languageLabel: string;
  languages: Record<Locale, string>;
  kinds: Record<Kind, string>;
  running: Kind[];
  disabled: boolean;
};

export function GeneratePanel({ documentId, defaultLanguage, languageLabel, languages, kinds, running, disabled }: Props) {
  const { errorText } = useTexts();
  const router = useRouter();
  const [language, setLanguage] = useState<string>(defaultLanguage);
  const [sending, setSending] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = async (kind: Kind) => {
    setSending(kind);
    setError(null);
    const result = await request("POST", `/documents/${documentId}/generate`, { kind, language });
    setSending(null);
    if (!result.ok) setError(errorText(result.code));
    router.refresh();
  };

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="font-medium">
          {languageLabel}
          <select value={language} onChange={(event) => setLanguage(event.target.value)} className={`${inputClass} mt-1.5 font-normal`}>
            {Object.entries(languages).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        {(["summary", "test", "case"] as const).map((kind) => (
          <Button
            key={kind}
            className="h-11 px-5 text-base"
            disabled={disabled || sending !== null || running.includes(kind)}
            onClick={() => start(kind)}
          >
            {kinds[kind]}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
    </div>
  );
}
