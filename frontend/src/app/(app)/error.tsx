"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

import { useTexts } from "@/components/app/text-provider";
import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const { ui } = useTexts();
  const router = useRouter();
  return (
    <div role="alert" className="py-12">
      <h1 className="text-2xl font-bold">{ui.errorTitle}</h1>
      <p className="mt-2 text-muted-foreground">{ui.errorText}</p>
      <Button
        className="mt-5 h-11 px-5"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        {ui.retry}
      </Button>
    </div>
  );
}
