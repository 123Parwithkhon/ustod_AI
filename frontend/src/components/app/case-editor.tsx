"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import type { AppDictionary } from "@/i18n/app/ru";
import { request } from "@/lib/api/client";
import type { PracticalCase } from "@/lib/api/schemas";
import { inputClass } from "./blocks";
import { useTexts } from "./text-provider";

export function CaseEditor({ item, t, titleLabel }: { item: PracticalCase; t: AppDictionary["cases"]; titleLabel: string }) {
  const { ui, errorText } = useTexts();
  const router = useRouter();
  const [criteria, setCriteria] = useState(item.evaluation_criteria);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const total = criteria.reduce((sum, criterion) => sum + criterion.weight, 0);

  const change = (index: number, patch: Partial<(typeof criteria)[number]>) =>
    setCriteria((now) => now.map((criterion, i) => (i === index ? { ...criterion, ...patch } : criterion)));

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (total !== 100) {
      setMessage({ error: true, text: errorText("weights") });
      return;
    }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const result = await request("PUT", `/cases/${item.id}`, {
      title: form.get("title"),
      description: form.get("description"),
      expected_solution: form.get("expected_solution"),
      evaluation_criteria: criteria,
    });
    setBusy(false);
    setMessage(result.ok ? { error: false, text: ui.saved } : { error: true, text: errorText(result.code) });
    if (result.ok) router.refresh();
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <label className="block font-medium">
        {titleLabel}
        <input name="title" required maxLength={255} defaultValue={item.title} className={`${inputClass} mt-1.5 font-normal`} />
      </label>
      <label className="block font-medium">
        {t.condition}
        <textarea name="description" required rows={9} defaultValue={item.description} className={`${inputClass} mt-1.5 font-normal`} />
      </label>
      <label className="block font-medium">
        {t.solution}
        <textarea name="expected_solution" required rows={4} defaultValue={item.expected_solution ?? ""} className={`${inputClass} mt-1.5 font-normal`} />
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 font-medium">{t.criteria}</legend>
        {criteria.map((criterion, index) => (
          <div key={index} className="flex gap-2">
            <input
              required
              maxLength={255}
              aria-label={`${t.criterion} ${index + 1}`}
              value={criterion.name}
              onChange={(event) => change(index, { name: event.target.value })}
              className={inputClass}
            />
            <div className="w-24 shrink-0">
              <input
                type="number"
                min={1}
                max={100}
                required
                aria-label={`${t.weight} ${index + 1}`}
                value={criterion.weight || ""}
                onChange={(event) => change(index, { weight: Number(event.target.value) })}
                className={inputClass}
              />
            </div>
          </div>
        ))}
        <p className={total === 100 ? "text-muted-foreground" : "font-medium text-destructive"}>
          {t.total}: {total}%
        </p>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy} className="h-10 px-4">{busy ? ui.saving : ui.save}</Button>
        <p role="status" className={message?.error ? "text-destructive" : "text-success"}>{message?.text}</p>
      </div>
    </form>
  );
}
