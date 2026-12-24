/** Замена @/lib/api/client: запрос выполняется в браузере и в сеть не уходит. */
import { handle } from "../trial/backend";
import { TrialError } from "../trial/error";

export type Method = "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiResult = { ok: true; data: unknown } | { ok: false; code: string };

export async function request(method: Method, path: string, body?: FormData | object): Promise<ApiResult> {
  try {
    return { ok: true, data: await handle(method, path, body) };
  } catch (error) {
    if (error instanceof TrialError) return { ok: false, code: error.code };
    console.error(error);
    return { ok: false, code: "internal_error" };
  }
}
