"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import type { AppDictionary } from "@/i18n/app/ru";
import { request } from "@/lib/api/client";
import type { Question } from "@/lib/api/schemas";
import { inputClass } from "./blocks";
import { useTexts } from "./text-provider";

export function QuestionEditor({ testId, question, t }: { testId: string; question: Question; t: AppDictionary["tests"] }) {
  const { ui, errorText } = useTexts();
  const router = useRouter();
  const [correct, setCorrect] = useState(question.correct_indexes ?? []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const isOpen = question.question_type === "open_answer";
  const single = question.question_type === "single_choice";

  const toggle = (index: number) =>
    setCorrect((now) =>
      single ? [index] : now.includes(index) ? now.filter((item) => item !== index) : [...now, index],
    );

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const result = await request("PUT", `/tests/${testId}/questions/${question.id}`, {
      question_text: form.get("question_text"),
      options: form.getAll("option"),
      correct_indexes: correct,
      reference_answer: form.get("reference_answer") ?? "",
      explanation: form.get("explanation"),
    });
    setBusy(false);
    setMessage(result.ok ? { error: false, text: ui.saved } : { error: true, text: errorText(result.code) });
    if (result.ok) router.refresh();
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <label className="block font-medium">
        {t.questionText}
        <textarea name="question_text" required rows={2} defaultValue={question.question_text} className={`${inputClass} mt-1.5 font-normal`} />
      </label>
      {isOpen ? (
        <label className="block font-medium">
          {t.reference}
          <textarea name="reference_answer" required rows={3} defaultValue={question.reference_answer ?? ""} className={`${inputClass} mt-1.5 font-normal`} />
        </label>
      ) : (
        <fieldset className="space-y-2">
          <legend className="mb-1.5 font-medium">{t.optionsHint}</legend>
          {question.options.map((option, index) => (
            <div key={index} className="flex items-center gap-3">
              <input
                type={single ? "radio" : "checkbox"}
                name="correct"
                checked={correct.includes(index)}
                onChange={() => toggle(index)}
                aria-label={`${t.correct}: ${t.option} ${index + 1}`}
                className="size-5 shrink-0 accent-primary"
              />
              <input name="option" required maxLength={255} defaultValue={option} aria-label={`${t.option} ${index + 1}`} className={inputClass} />
            </div>
          ))}
        </fieldset>
      )}
      <label className="block font-medium">
        {t.explanation}
        <textarea name="explanation" rows={2} defaultValue={question.explanation ?? ""} className={`${inputClass} mt-1.5 font-normal`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy} className="h-10 px-4">{busy ? ui.saving : ui.save}</Button>
        <p role="status" className={message?.error ? "text-destructive" : "text-success"}>{message?.text}</p>
      </div>
    </form>
  );
}
