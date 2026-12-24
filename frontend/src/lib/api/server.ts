import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { z } from "zod";

import { userSchema, type User } from "./schemas";

const backendUrl = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";
export const sessionCookie = "ustodai_session";

async function get(path: string): Promise<Response> {
  const session = (await cookies()).get(sessionCookie)?.value;
  return fetch(`${backendUrl}/api/v1${path}`, {
    headers: session ? { Cookie: `${sessionCookie}=${session}` } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
}

/** Запрос от имени пользователя. Ответ проверяется схемой Zod. */
export async function api<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
  const response = await get(path);
  if (response.status === 401) redirect("/login");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`API ${path}: HTTP ${response.status}`);
  return schema.parse(await response.json());
}

export const getUser = cache((): Promise<User> => api("/auth/me", userSchema));

export async function requireRole(role: User["role"]): Promise<User> {
  const user = await getUser();
  if (user.role !== role) redirect("/dashboard");
  return user;
}

/** Для страниц входа: true, только если сессия действительно работает. */
export async function isSignedIn(): Promise<boolean> {
  if (!(await cookies()).has(sessionCookie)) return false;
  try {
    return (await get("/auth/me")).ok;
  } catch {
    return false;
  }
}
