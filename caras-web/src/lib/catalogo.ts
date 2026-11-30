import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { DefRasgo } from "./rasgos";

/**
 * Rasgos activos del catálogo, en su orden de pantalla.
 * Vive aparte de `analisis.ts` para poder usar el catálogo (sujetos, filtros…)
 * sin arrastrar `sharp` ni el cliente de visión.
 */
export async function rasgosActivos(): Promise<DefRasgo[]> {
  return db
    .select({
      clave: schema.rasgos.clave,
      nombre: schema.rasgos.nombre,
      tipo: schema.rasgos.tipo,
      opciones: schema.rasgos.opciones,
      ayuda: schema.rasgos.ayuda,
    })
    .from(schema.rasgos)
    .where(eq(schema.rasgos.activo, true))
    .orderBy(asc(schema.rasgos.orden), asc(schema.rasgos.id));
}
