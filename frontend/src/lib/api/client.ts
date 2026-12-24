import { z } from "zod";

export type Method = "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiResult = { ok: true; data: unknown } | { ok: false; code: string };

const errorSchema = z.object({ detail: z.string() });

/** Запрос из браузера. Ошибка возвращается кодом, текст подбирает интерфейс. */
export async function request(
  method: Method,
  path: string,
  body?: FormData | object,
): Promise<ApiResult> {
  try {
    const isForm = body instanceof FormData;
    const response = await fetch(`/api/v1${path}`, {
      method,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
    const text = await response.text();
    if (response.ok) return { ok: true, data: text ? JSON.parse(text) : null };
    if (!response.headers.get("content-type")?.includes("json")) {
      return { ok: false, code: "network" };
    }
    const error = errorSchema.safeParse(JSON.parse(text));
    return { ok: false, code: error.success ? error.data.detail : "internal_error" };
  } catch {
    return { ok: false, code: "network" };
  }
}
