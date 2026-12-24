/** Замена @/lib/api/server для страниц кабинета. */
import type { z } from "zod";

import { userSchema, type User } from "@/lib/api/schemas";
import { handle } from "../trial/backend";
import { TrialError } from "../trial/error";
import { notFound, redirect } from "./navigation";

export async function api<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
  try {
    return schema.parse(await handle("GET", path));
  } catch (error) {
    if (error instanceof TrialError && error.status === 401) redirect("/login");
    if (error instanceof TrialError && error.status === 404) notFound();
    throw error;
  }
}

export const getUser = (): Promise<User> => api("/auth/me", userSchema);

export async function requireRole(role: User["role"]): Promise<User> {
  const user = await getUser();
  if (user.role !== role) redirect("/dashboard");
  return user;
}

export async function isSignedIn(): Promise<boolean> {
  try {
    await handle("GET", "/auth/me");
    return true;
  } catch (error) {
    if (error instanceof TrialError) return false;
    throw error;
  }
}
