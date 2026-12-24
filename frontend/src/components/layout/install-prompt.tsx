"use client";

import { Download, Share } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ru";
import { getInstallMode, hideInstall, install, subscribeInstall } from "@/lib/install";

export function InstallPrompt({ t, basePath = "" }: { t: Dictionary["install"]; basePath?: string }) {
  const mode = useSyncExternalStore(subscribeInstall, getInstallMode, () => "none" as const);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    navigator.serviceWorker?.register(`${basePath}/sw.js`, { updateViaCache: "none" }).catch((error: unknown) => {
      console.error("Service worker registration failed:", error);
    });
  }, [basePath]);

  if (mode === "none" || closed) return null;

  const start = async () => {
    setBusy(true);
    try {
      await install();
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    hideInstall();
    setClosed(true);
  };

  return (
    <section
      aria-labelledby="install-title"
      className="fixed inset-x-3 bottom-3 z-50 rounded-2xl border bg-card p-5 shadow-2xl sm:right-5 sm:bottom-5 sm:left-auto sm:w-96 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4"
    >
      <div className="flex gap-4">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-navy text-navy-foreground">
          {mode === "ios" ? <Share className="size-6" /> : <Download className="size-6" />}
        </span>
        <div>
          <h2 id="install-title" className="text-lg leading-snug font-semibold">{t.title}</h2>
          <p className="mt-1 leading-relaxed text-muted-foreground">{mode === "ios" ? t.ios : t.text}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" className="h-11 px-4 text-base" onClick={close}>
          {mode === "ios" ? t.understood : t.later}
        </Button>
        {mode === "prompt" && (
          <Button className="h-11 px-5 text-base" disabled={busy} onClick={start}>{t.install}</Button>
        )}
      </div>
    </section>
  );
}
