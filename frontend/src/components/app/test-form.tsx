"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { AppDictionary } from "@/i18n/app/ru";
import { request } from "@/lib/api/client";
import type { Question } from "@/lib/api/schemas";
import { inputClass } from "./blocks";
import { useTexts } from "./text-provider";

type Answers = Record<string, number[] | string>;

export function TestForm({ testId, questions, t }: { testId: string; questions: Question[]; t: AppDictionary["tests"] }) {
  const { ui, errorText } = useTexts();
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>({});
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = questions.filter(({ id }) => {
    const answer = answers[id];
    return !answer || (typeof answer === "string" ? !answer.trim() : !answer.length);
  }).length;

  const toggle = (question: Question, index: number) =>
    setAnswers((now) => {
      const current = now[question.id];
      const chosen = Array.isArray(current) ? current : [];
      const next =
        question.question_type === "single_choice"
          ? [index]
          : chosen.includes(index)
            ? chosen.filter((item) => item !== index)
            : [...chosen, index];
      return { ...now, [question.id]: next };
    });

  const send = async () => {
    setBusy(true);
    const result = await request("POST", `/tests/${testId}/attempt`, { answers });
    setBusy(false);
    setAsking(false);
    if (result.ok) router.refresh();
    else setError(errorText(result.code));
  };

  return (
    <div className="space-y-4">
      {questions.map((question, number) => (
        <fieldset key={question.id} className="rounded-xl border bg-card p-5 shadow-sm sm:p-6">
          <legend className="sr-only">{question.question_text}</legend>
          <p aria-hidden className="font-semibold">
            {number + 1}. {question.question_text}
          </p>
          {question.question_type === "open_answer" ? (
            <textarea
              rows={4}
              maxLength={4000}
              aria-label={t.yourAnswer}
              value={typeof answers[question.id] === "string" ? String(answers[question.id]) : ""}
              onChange={(event) => setAnswers((now) => ({ ...now, [question.id]: event.target.value }))}
              className={`${inputClass} mt-3`}
            />
          ) : (
            <div className="mt-3 space-y-1">
              {question.options.map((option, index) => {
                const chosen = answers[question.id];
                return (
                  <label key={index} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted">
                    <input
                      type={question.question_type === "single_choice" ? "radio" : "checkbox"}
                      name={question.id}
                      checked={Array.isArray(chosen) && chosen.includes(index)}
                      onChange={() => toggle(question, index)}
                      className="size-5 shrink-0 accent-primary"
                    />
                    {option}
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>
      ))}
      {missing > 0 && <p className="text-muted-foreground">{t.unanswered}: {missing}</p>}
      {asking ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-medium">{t.finishConfirm}</p>
          <Button className="h-11 px-5 text-base" disabled={busy} onClick={send}>{busy ? ui.saving : ui.submit}</Button>
          <Button variant="ghost" className="h-11 px-5" disabled={busy} onClick={() => setAsking(false)}>{ui.cancel}</Button>
        </div>
      ) : (
        <Button className="h-11 px-5 text-base" onClick={() => setAsking(true)}>{t.finish}</Button>
      )}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
  );
}
