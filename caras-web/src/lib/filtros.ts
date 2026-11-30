import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { RasgosFoto } from "@/db/schema";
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

/** Condiciones JSONB comunes a fotos y sujetos (misma semántica de filtros). */
function condicionesRasgos(
  rasgos: typeof schema.fotos.rasgos | typeof schema.sujetos.rasgos,
  f: Filtros,
  tipos: Map<string, string>,
): SQL[] {
  const conds: SQL[] = [];
  for (const [clave, vals] of Object.entries(f.rasgos)) {
    const arr = sql`array[${sql.join(vals.map((v) => sql`${v}`), sql`, `)}]::text[]`;
    if (tipos.get(clave) === "multiple") {
      // tiene AL MENOS uno de los valores elegidos
      conds.push(sql`jsonb_exists_any(${rasgos} -> ${clave} -> 'v', ${arr})`);
    } else {
      conds.push(sql`(${rasgos} -> ${clave} ->> 'v') = any(${arr})`);
    }
  }
  return conds;
}

function patronTexto(texto: string) {
  return `%${texto.replace(/[%_\\]/g, "\\$&")}%`;
}

export async function buscarFotos(f: Filtros, defs: DefRasgo[], limite = 200) {
  const tipos = new Map(defs.map((d) => [d.clave, d.tipo]));
  const conds: SQL[] = [];
  if (f.proyecto) conds.push(eq(schema.fotos.proyectoId, f.proyecto));
  if (f.revisadas) conds.push(eq(schema.fotos.revisada, f.revisadas === "si"));
  if (f.texto) {
    const patron = patronTexto(f.texto);
    conds.push(or(ilike(schema.fotos.nombre, patron), ilike(schema.fotos.descripcion, patron), ilike(schema.fotos.notas, patron))!);
  }
  conds.push(...condicionesRasgos(schema.fotos.rasgos, f, tipos));
  return db
    .select({
      id: schema.fotos.id,
      nombre: schema.fotos.nombre,
      estado: schema.fotos.estado,
      rasgos: schema.fotos.rasgos,
      revisada: schema.fotos.revisada,
      proyectoId: schema.fotos.proyectoId,
      proyecto: schema.proyectos.nombre,
      sujetoId: schema.fotos.sujetoId,
      sujeto: schema.sujetos.nombre,
    })
    .from(schema.fotos)
    .innerJoin(schema.proyectos, eq(schema.proyectos.id, schema.fotos.proyectoId))
    .leftJoin(schema.sujetos, eq(schema.sujetos.id, schema.fotos.sujetoId))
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
  return contarRasgos(filas, defs);
}

function contarRasgos(filas: { rasgos: RasgosFoto }[], defs: DefRasgo[]) {
  const cuenta: Record<string, Record<string, number>> = {};
  for (const d of defs) cuenta[d.clave] = {};
  let total = 0;
  for (const { rasgos } of filas) {
    if (!rasgos) continue;
    total++;
    for (const d of defs) {
      const v = rasgos[d.clave]?.v;
      const lista = Array.isArray(v) ? v : v ? [v] : [];
      for (const x of lista) cuenta[d.clave][x] = (cuenta[d.clave][x] ?? 0) + 1;
    }
  }
  return { cuenta, total };
}

/* ─────────────── Sujetos ─────────────── */

export type SujetoDeLista = {
  id: string;
  nombre: string;
  notas: string | null;
  rasgos: RasgosFoto;
  proyectoId: string;
  proyecto: string;
  /** Ids de hasta 4 fotos del sujeto (para el mosaico de miniaturas). */
  fotos: string[];
  /** Total de fotos del sujeto. */
  totalFotos: number;
  /** Cuántas relaciones tiene con otros sujetos (suma de ambos lados). */
  totalRelaciones: number;
};

/** Igual que `buscarFotos`, pero sobre los rasgos combinados de cada sujeto. */
export async function buscarSujetos(f: Filtros, defs: DefRasgo[], limite = 200): Promise<SujetoDeLista[]> {
  const tipos = new Map(defs.map((d) => [d.clave, d.tipo]));
  const conds: SQL[] = [];
  if (f.proyecto) conds.push(eq(schema.sujetos.proyectoId, f.proyecto));
  if (f.texto) {
    const patron = patronTexto(f.texto);
    conds.push(or(ilike(schema.sujetos.nombre, patron), ilike(schema.sujetos.notas, patron))!);
  }
  conds.push(...condicionesRasgos(schema.sujetos.rasgos, f, tipos));
  const filas = await db
    .select({
      id: schema.sujetos.id,
      nombre: schema.sujetos.nombre,
      notas: schema.sujetos.notas,
      rasgos: schema.sujetos.rasgos,
      proyectoId: schema.sujetos.proyectoId,
      proyecto: schema.proyectos.nombre,
    })
    .from(schema.sujetos)
    .innerJoin(schema.proyectos, eq(schema.proyectos.id, schema.sujetos.proyectoId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.sujetos.createdAt))
    .limit(limite);
  if (!filas.length) return [];

  const fotos = await db
    .select({ id: schema.fotos.id, sujetoId: schema.fotos.sujetoId })
    .from(schema.fotos)
    .where(inArray(schema.fotos.sujetoId, filas.map((s) => s.id)))
    .orderBy(asc(schema.fotos.createdAt));
  const porSujeto = new Map<string, string[]>();
  for (const fo of fotos) {
    if (!fo.sujetoId) continue;
    const lista = porSujeto.get(fo.sujetoId) ?? [];
    lista.push(fo.id);
    porSujeto.set(fo.sujetoId, lista);
  }
  // Una sola consulta extra: las relaciones se guardan con sujetoA < sujetoB,
  // pero un sujeto puede estar en cualquiera de los dos lados.
  const pares = await db
    .select({ a: schema.relaciones.sujetoA, b: schema.relaciones.sujetoB })
    .from(schema.relaciones)
    .where(
      or(
        inArray(schema.relaciones.sujetoA, filas.map((s) => s.id)),
        inArray(schema.relaciones.sujetoB, filas.map((s) => s.id)),
      ),
    );
  const relaciones = new Map<string, number>();
  for (const p of pares) {
    relaciones.set(p.a, (relaciones.get(p.a) ?? 0) + 1);
    relaciones.set(p.b, (relaciones.get(p.b) ?? 0) + 1);
  }
  return filas.map((s) => {
    const ids = porSujeto.get(s.id) ?? [];
    return { ...s, fotos: ids.slice(0, 4), totalFotos: ids.length, totalRelaciones: relaciones.get(s.id) ?? 0 };
  });
}

/** Número de sujetos con cada valor de rasgo (chips de la pestaña Sujetos). */
export async function contarValoresSujetos(defs: DefRasgo[], proyecto?: string) {
  const filas = await db
    .select({ rasgos: schema.sujetos.rasgos })
    .from(schema.sujetos)
    .where(proyecto ? eq(schema.sujetos.proyectoId, proyecto) : undefined);
  return contarRasgos(filas, defs);
}
