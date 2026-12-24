"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { request, type Method } from "@/lib/api/client";
import { userSchema } from "@/lib/api/schemas";
import { formSchemas, type FormName } from "@/lib/forms";
import { inputClass } from "./blocks";
import { useTexts } from "./text-provider";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "number" | "textarea" | "select" | "file" | "datetime-local";
  options?: { value: string; label: string }[];
  placeholder?: string;
  value?: string | number | null;
  hint?: string;
  rows?: number;
  autoComplete?: string;
};

type Values = Record<string, unknown>;

type Props = {
  schema: FormName;
  fields: Field[];
  method?: Method;
  path: string;
  submitLabel?: string;
  /** Значения, которых нет в форме, но которые нужны API */
  extra?: Record<string, string | number | boolean | null>;
  redirectTo?: string;
  /** Ответ содержит профиль: язык сайта переключается на язык пользователя */
  syncLocale?: boolean;
};

function initialValue(field: Field): string | number | undefined {
  if (field.type === "file") return undefined;
  if (field.type === "datetime-local" && field.value) {
    // Поле браузера работает в местном времени
    const date = new Date(String(field.value));
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  return field.value ?? "";
}

export function EntityForm({ schema, fields, method = "POST", path, submitLabel, extra, redirectTo, syncLocale }: Props) {
  const { ui, errorText } = useTexts();
  const router = useRouter();
  const formId = useId();
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, Values>({
    resolver: zodResolver(formSchemas[schema] as unknown as z.ZodType<Values, Values>),
    defaultValues: Object.fromEntries(fields.map((field) => [field.name, initialValue(field)])),
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    let body: object = { ...extra, ...values };
    if (fields.some((field) => field.type === "file")) {
      const form = new FormData();
      for (const [key, value] of Object.entries(body)) {
        form.append(key, value instanceof FileList ? value[0] : String(value));
      }
      body = form;
    }
    const result = await request(method, path, body);
    if (!result.ok) {
      setMessage({ error: true, text: errorText(result.code) });
      return;
    }
    if (syncLocale) {
      const locale = new FormData();
      locale.set("locale", userSchema.parse(result.data).preferred_language);
      await setLocale(locale);
    }
    if (redirectTo) {
      // Полная перезагрузка: в кэше не остаётся страниц прошлого пользователя
      window.location.assign(redirectTo);
      return;
    }
    if (method === "POST") reset();
    setMessage({ error: false, text: ui.saved });
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-4">
      {fields.map((field) => {
        const id = `${formId}-${field.name}`;
        const code = errors[field.name]?.message;
        const error = code ? errorText(code) : null;
        const described = [field.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
        const common = {
          id,
          ...register(field.name),
          className: inputClass,
          "aria-invalid": Boolean(error),
          "aria-describedby": described || undefined,
        };
        return (
          <div key={field.name}>
            <label htmlFor={id} className="mb-1.5 block font-medium">
              {field.label}
            </label>
            {field.type === "textarea" ? (
              <textarea rows={field.rows ?? 3} {...common} />
            ) : field.type === "select" ? (
              <select {...common}>
                {field.placeholder && <option value="">{field.placeholder}</option>}
                {field.options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={field.type ?? "text"}
                accept={field.type === "file" ? ".pdf,.docx" : undefined}
                autoComplete={field.autoComplete}
                {...common}
              />
            )}
            {field.hint && (
              <p id={`${id}-hint`} className="mt-1 text-sm text-muted-foreground">
                {field.hint}
              </p>
            )}
            {error && (
              <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting} className="h-11 px-5 text-base">
          {isSubmitting ? ui.saving : (submitLabel ?? ui.save)}
        </Button>
        <p role="status" className={message?.error ? "text-destructive" : "text-success"}>
          {message?.text}
        </p>
      </div>
    </form>
  );
}
