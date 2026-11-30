/**
 * Aplica las migraciones y carga el catálogo inicial de rasgos (solo los que falten).
 *   npm run migrar      (usa DATABASE_URL: Neon o el Postgres local)
 */
import "./cargar-env";
import { migrate as migrarNeon } from "drizzle-orm/neon-serverless/migrator";
import { migrate as migrarPg } from "drizzle-orm/node-postgres/migrator";
import * as schema from "../src/db/schema";
import { RASGOS_INICIALES } from "../src/lib/rasgos";
import { TIPOS_RELACION_INICIALES } from "../src/lib/relaciones-catalogo";

async function main() {
  const { crearDb, esNeon } = await import("../src/db");
  const url = process.env.DATABASE_URL ?? "";
  const { db, cerrar } = crearDb(url);
  const carpeta = { migrationsFolder: "./drizzle" };
  if (esNeon(url)) await migrarNeon(db, carpeta);
  else await migrarPg(db as never, carpeta);
  console.log(`✓ Migraciones aplicadas (${esNeon(url) ? "Neon" : "Postgres local"})`);

  const insertados = await db
    .insert(schema.rasgos)
    .values(RASGOS_INICIALES)
    .onConflictDoNothing({ target: schema.rasgos.clave })
    .returning({ clave: schema.rasgos.clave });
  console.log(`✓ Rasgos iniciales: ${insertados.length} nuevos`);

  const tipos = await db
    .insert(schema.tiposRelacion)
    .values(TIPOS_RELACION_INICIALES)
    .onConflictDoNothing({ target: schema.tiposRelacion.clave })
    .returning({ clave: schema.tiposRelacion.clave });
  console.log(`✓ Tipos de relación iniciales: ${tipos.length} nuevos`);
  await cerrar();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
