"use client";

import { useRouter } from "@/lib/router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { request, type Method } from "@/lib/api/client";
import { openPage } from "@/lib/open-page";
import { useTexts } from "./text-provider";

type Props = {
  label: string;
  method: Method;
  path: string;
  body?: object;
  /** Вопрос, который задаётся перед действием */
  confirm?: string;
  redirectTo?: string;
  variant?: "default" | "outline" | "destructive" | "ghost";
};

export function ActionButton({ label, method, path, body, confirm, redirectTo, variant = "outline" }: Props) {
  const { ui, errorText } = useTexts();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    const result = await request(method, path, body);
    if (result.ok && redirectTo) {
      openPage(redirectTo);
      return;
    }
    setBusy(false);
    setAsking(false);
    if (result.ok) router.refresh();
    else setError(errorText(result.code));
  };

  return (
    <div className="max-w-full">
      {asking ? (
        <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
          <p className="max-w-sm">{confirm}</p>
          <Button variant="destructive" className="h-10 px-4" disabled={busy} onClick={run} autoFocus>
            {busy ? ui.saving : ui.yes}
          </Button>
          <Button variant="ghost" className="h-10 px-4" disabled={busy} onClick={() => setAsking(false)}>
            {ui.cancel}
          </Button>
        </div>
      ) : (
        <Button variant={variant} className="h-10 px-4" disabled={busy} onClick={confirm ? () => setAsking(true) : run}>
          {busy ? ui.saving : label}
        </Button>
      )}
      {error && (
        <p role="alert" className="mt-1.5 max-w-sm text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
