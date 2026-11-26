import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { DefRasgo } from "./rasgos";

export type Filtros = {
  proyecto?: string;
  texto?: string;
  revisadas?: "si" | "no";
  /** clave de rasgo → valores elegidos (OR dentro de un rasgo, AND entre rasgos) */
  rasgos: Record<string, string[]>;
};

const RE_CLAVE = /^[a-z0-9_]{1,40}$/;
const RE_UUID = /^[0-9a-f-]{36}$/i;

/** Lee los filtros de la URL: ?p=<proyecto>&q=texto&r.barba=barba_corta,barba_larga */
export function leerFiltros(sp: Record<string, string | string[] | undefined>, defs: DefRasgo[]): Filtros {
  const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const f: Filtros = { rasgos: {} };
  const p = uno(sp.p);
  if (p && RE_UUID.test(p)) f.proyecto = p;
  const q = uno(sp.q)?.trim();
  if (q) f.texto = q.slice(0, 100);
  const rev = uno(sp.rev);
  if (rev === "si" || rev === "no") f.revisadas = rev;
  const claves = new Set(defs.map((d) => d.clave));
  for (const [k, v] of Object.entries(sp)) {
    if (!k.startsWith("r.")) continue;
    const clave = k.slice(2);
    if (!RE_CLAVE.test(clave) || !claves.has(clave)) continue;
    const vals = (uno(v) ?? "").split(",").map((s) => s.trim()).filter((s) => RE_CLAVE.test(s));
    if (vals.length) f.rasgos[clave] = vals;
  }
  return f;
}

export async function buscarFotos(f: Filtros, defs: DefRasgo[], limite = 200) {
  const tipos = new Map(defs.map((d) => [d.clave, d.tipo]));
  const conds: SQL[] = [];
  if (f.proyecto) conds.push(eq(schema.fotos.proyectoId, f.proyecto));
  if (f.revisadas) conds.push(eq(schema.fotos.revisada, f.revisadas === "si"));
  if (f.texto) {
    const patron = `%${f.texto.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(schema.fotos.nombre, patron), ilike(schema.fotos.descripcion, patron), ilike(schema.fotos.notas, patron))!);
  }
  for (const [clave, vals] of Object.entries(f.rasgos)) {
    const arr = sql`array[${sql.join(vals.map((v) => sql`${v}`), sql`, `)}]::text[]`;
    if (tipos.get(clave) === "multiple") {
      // la foto tiene AL MENOS uno de los valores elegidos
      conds.push(sql`jsonb_exists_any(${schema.fotos.rasgos} -> ${clave} -> 'v', ${arr})`);
    } else {
      conds.push(sql`(${schema.fotos.rasgos} -> ${clave} ->> 'v') = any(${arr})`);
    }
  }
  return db
    .select({
      id: schema.fotos.id,
      nombre: schema.fotos.nombre,
      estado: schema.fotos.estado,
      rasgos: schema.fotos.rasgos,
      revisada: schema.fotos.revisada,
      proyectoId: schema.fotos.proyectoId,
      proyecto: schema.proyectos.nombre,
    })
    .from(schema.fotos)
    .innerJoin(schema.proyectos, eq(schema.proyectos.id, schema.fotos.proyectoId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.fotos.createdAt))
    .limit(limite);
}

/** Cuántas fotos tienen cada valor (para mostrar el número en los chips). */
export async function contarValores(defs: DefRasgo[], proyecto?: string) {
  const filas = await db
    .select({ rasgos: schema.fotos.rasgos })
    .from(schema.fotos)
    .where(proyecto ? eq(schema.fotos.proyectoId, proyecto) : undefined);
  const cuenta: Record<string, Record<string, number>> = {};
  for (const d of defs) cuenta[d.clave] = {};
  for (const { rasgos } of filas) {
    for (const d of defs) {
      const v = rasgos[d.clave]?.v;
      const lista = Array.isArray(v) ? v : v ? [v] : [];
      for (const x of lista) cuenta[d.clave][x] = (cuenta[d.clave][x] ?? 0) + 1;
    }
  }
  return { cuenta, total: filas.length };
}
