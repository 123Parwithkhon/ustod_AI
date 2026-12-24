"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { AppDictionary } from "@/i18n/app/ru";
import { request } from "@/lib/api/client";
import { inputClass } from "./blocks";
import { useTexts } from "./text-provider";

type Props = {
  submissionId: string;
  questions: { id: string; text: string }[];
  t: AppDictionary["shield"];
};

export function AnswersForm({ submissionId, questions, t }: Props) {
  const { ui, errorText } = useTexts();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const question = questions[step];
  const isAnswered = (id: string) => Boolean(answers[id]?.trim());
  const answered = questions.filter(({ id }) => isAnswered(id)).length;
  const last = step === questions.length - 1;

  const send = async () => {
    setBusy(true);
    const result = await request("POST", `/submissions/${submissionId}/answers`, {
      answers: questions.map(({ id }) => ({ question_id: id, answer_text: answers[id] })),
    });
    setBusy(false);
    setAsking(false);
    if (result.ok) router.refresh();
    else setError(errorText(result.code));
  };

  return (
    <div>
      <p className="font-medium text-primary">
        {t.question} {step + 1} {t.of} {questions.length}
      </p>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {questions.map(({ id }, index) => (
          <button
            key={id}
            type="button"
            onClick={() => setStep(index)}
            aria-label={`${t.question} ${index + 1}`}
            aria-current={index === step ? "step" : undefined}
            className="rounded py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className={`block h-2 rounded-full ${index === step ? "bg-primary" : isAnswered(id) ? "bg-primary/50" : "bg-border"}`} />
          </button>
        ))}
      </div>
      <label className="mt-4 block text-xl leading-snug font-semibold">
        {question.text}
        <textarea
          key={question.id}
          rows={7}
          maxLength={4000}
          placeholder={t.answerPlaceholder}
          value={answers[question.id] ?? ""}
          onChange={(event) => setAnswers((now) => ({ ...now, [question.id]: event.target.value }))}
          className={`${inputClass} mt-4 font-normal`}
        />
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" className="h-11 px-5" disabled={step === 0} onClick={() => setStep(step - 1)}>{ui.back}</Button>
        {!last && <Button className="h-11 px-5 text-base" onClick={() => setStep(step + 1)}>{ui.next}</Button>}
        {last && !asking && (
          <Button className="h-11 px-5 text-base" disabled={answered < questions.length} onClick={() => setAsking(true)}>{ui.submit}</Button>
        )}
        {last && answered < questions.length && <p className="text-muted-foreground">{t.fillAll}</p>}
      </div>
      {asking && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border p-4">
          <p className="font-medium">{t.sendConfirm}</p>
          <Button className="h-10 px-4" disabled={busy} onClick={send}>{busy ? ui.saving : ui.submit}</Button>
          <Button variant="ghost" className="h-10 px-4" disabled={busy} onClick={() => setAsking(false)}>{ui.cancel}</Button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
    </div>
  );
}
