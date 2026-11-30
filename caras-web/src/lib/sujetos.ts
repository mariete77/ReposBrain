import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { rasgosActivos } from "./catalogo";
import { combinarRasgos } from "./combinar";

export { combinarRasgos, C_MINIMA_MULTIPLE, textoValor } from "./combinar";

const esUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/**
 * Recalcula los rasgos combinados de un sujeto a partir de sus fotos y los guarda.
 * Se llama cada vez que cambia una foto del sujeto o sus rasgos.
 */
export async function recalcularSujeto(sujetoId: string): Promise<void> {
  if (!esUuid(sujetoId)) return;
  const [sujeto] = await db
    .select({ id: schema.sujetos.id })
    .from(schema.sujetos)
    .where(eq(schema.sujetos.id, sujetoId));
  if (!sujeto) return;
  const fotos = await db
    .select({ rasgos: schema.fotos.rasgos })
    .from(schema.fotos)
    .where(eq(schema.fotos.sujetoId, sujetoId));
  const defs = await rasgosActivos();
  const rasgos = combinarRasgos(
    fotos.map((f) => f.rasgos).filter((r) => r && Object.keys(r).length > 0),
    defs,
  );
  await db.update(schema.sujetos).set({ rasgos }).where(eq(schema.sujetos.id, sujetoId));
}

/** Recalcula los sujetos indicados (sin repetir). */
export async function recalcularSujetos(ids: (string | null | undefined)[]): Promise<void> {
  for (const id of new Set(ids.filter((x): x is string => !!x))) await recalcularSujeto(id);
}
