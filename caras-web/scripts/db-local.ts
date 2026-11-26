/**
 * Postgres local para desarrollar sin Neon: PGlite servido por el puerto 5433.
 *   npm run db:local     (déjalo abierto en una terminal)
 *   DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres
 * Ciérralo con Ctrl+C para que guarde bien los datos.
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { mkdirSync } from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), ".data", "pglite");
mkdirSync(dir, { recursive: true });

(async () => {
  const db = await PGlite.create(dir);
  const server = new PGLiteSocketServer({ db, port: 5433, host: "127.0.0.1" });
  await server.start();
  console.log("✓ Postgres local en postgres://postgres@127.0.0.1:5433/postgres (Ctrl+C para cerrar)");
  const cerrar = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };
  process.on("SIGINT", cerrar);
  process.on("SIGTERM", cerrar);
})();
