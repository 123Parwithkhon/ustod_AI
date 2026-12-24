import "server-only";
import { connection } from "next/server";
import { z } from "zod";

const backendUrl = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const healthSchema = z.object({
  api: z.literal("ok"),
  database: z.enum(["ok", "schema_missing", "unavailable"]),
});

export type SystemHealth = {
  api: "ok" | "unavailable";
  database: z.infer<typeof healthSchema>["database"] | "unknown";
};

export async function getSystemHealth(): Promise<SystemHealth> {
  await connection(); // проверка выполняется при каждом запросе, а не при сборке
  try {
    const response = await fetch(`${backendUrl}/api/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return healthSchema.parse(await response.json());
  } catch (error) {
    console.error("Health check failed:", error);
    return { api: "unavailable", database: "unknown" };
  }
}
