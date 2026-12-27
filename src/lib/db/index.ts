import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DrizzleClient = ReturnType<typeof drizzle<typeof schema>>;

let cachedClient: DrizzleClient | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Returns a pooled Drizzle Postgres client when DATABASE_URL is configured.
 * Uses `prepare: false` for compatibility with Supabase PgBouncer transaction pooling.
 */
export function getDb(): DrizzleClient {
  if (!cachedClient) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is not configured. Use the repository layer for local dev fallback mode."
      );
    }
    const queryClient = postgres(connectionString, {
      prepare: false,
      max: 10,
      idle_timeout: 20,
    });
    cachedClient = drizzle(queryClient, { schema });
  }
  return cachedClient;
}
