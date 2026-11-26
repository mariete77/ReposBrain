import { neonConfig, Pool as PoolNeon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PoolPg } from "pg";
import ws from "ws";
import * as schema from "./schema";

/**
 * DATABASE_URL de Neon (*.neon.tech) → driver serverless de Neon (WebSocket, con transacciones).
 * Cualquier otro Postgres → driver normal `pg`. En desarrollo, `npm run db:local`
 * levanta un Postgres embebido (PGlite) en 127.0.0.1:5433 con los datos en .data/pglite.
 */
export type Db = NeonDatabase<typeof schema>;

export function esNeon(url: string) {
  return /\.neon\.tech/i.test(url);
}

export function crearDb(url = process.env.DATABASE_URL): { db: Db; cerrar: () => Promise<void> } {
  if (!url) throw new Error("Falta DATABASE_URL. En local: `npm run db:local` y DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres");
  if (esNeon(url)) {
    neonConfig.webSocketConstructor = ws;
    const pool = new PoolNeon({ connectionString: url });
    return { db: drizzleNeon({ client: pool, schema }), cerrar: () => pool.end() };
  }
  // PGlite atiende de una en una: con 1 conexión no hay esperas raras.
  const pool = new PoolPg({ connectionString: url, max: /:5433\//.test(url) ? 1 : 10 });
  return { db: drizzlePg({ client: pool, schema }) as unknown as Db, cerrar: () => pool.end() };
}

const g = globalThis as unknown as { __carasDb?: Db };
export const db: Db = g.__carasDb ?? (g.__carasDb = crearDb().db);
export { schema };
