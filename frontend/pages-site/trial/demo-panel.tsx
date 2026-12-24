"use client";

import { useState } from "react";

import { Card } from "@/components/app/blocks";
import { useTexts } from "@/components/app/text-provider";
import { Button } from "@/components/ui/button";
import { openPage, refreshPage } from "../browser/location";
import { enterDemo, resetTrial } from "./backend";
import { TrialError } from "./error";
import { DEMO_PASSWORD } from "./seed";
import type { trialTexts } from "./texts";

const ROLES = ["teacher", "student", "admin"] as const;

export function DemoPanel({ t, roles }: { t: (typeof trialTexts)["ru"]; roles: Record<(typeof ROLES)[number], string> }) {
  const { errorText } = useTexts();
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>, after: () => void) => {
    setError(null);
    try {
      await action();
      after();
    } catch (reason) {
      if (!(reason instanceof TrialError)) console.error(reason);
      setError(errorText(reason instanceof TrialError ? reason.code : "internal_error"));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pb-16">
      <Card title={t.demoTitle}>
        <p className="mb-4 text-muted-foreground">{t.demoText} <span className="font-medium text-foreground">{DEMO_PASSWORD}</span></p>
        <div className="grid gap-2">
          {ROLES.map((role) => (
            <Button key={role} variant="outline" className="h-11 text-base" onClick={() => run(() => enterDemo(role), () => openPage("/dashboard"))}>
              {roles[role]}
            </Button>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
        <p className="mt-5 text-sm text-muted-foreground">{t.privacy}</p>
        <Button
          variant="link"
          className="mt-2 h-auto p-0 text-sm text-muted-foreground"
          onClick={() => {
            if (window.confirm(t.resetConfirm)) void run(resetTrial, refreshPage);
          }}
        >
          {t.reset}
        </Button>
      </Card>
    </div>
  );
}
