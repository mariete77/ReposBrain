import Link from "next/link";
import { and, asc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { registrar } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/sesion";
import { etiqueta, NO_VISIBLE, type DefRasgo } from "@/lib/rasgos";
import { AnadirFotos, BorrarSujeto, FormSujeto, FotosSujeto } from "@/componentes/sujetos";
import { Relacionados, type GrupoRelaciones } from "@/componentes/relaciones";
import type { RasgosFoto } from "@/db/schema";

/** Texto legible de un valor combinado y en cuántas fotos aparece. */
function filasCombinadas(rasgos: RasgosFoto, fotos: { rasgos: RasgosFoto }[], defs: DefRasgo[]) {
  const filas: { nombre: string; valor: string; n: number }[] = [];
  for (const d of defs) {
    const combinado = rasgos[d.clave];
    if (!combinado) continue;
    const v = combinado.v;
    const lista = (Array.isArray(v) ? v : [v]).filter((x) => x !== NO_VISIBLE);
    const valor = lista.length ? lista.map(etiqueta).join(", ") : d.tipo === "multiple" ? "Ninguna" : "no visible";
    const objetivo = new Set(lista);
    let n = 0;
    for (const f of fotos) {
      const vf = f.rasgos[d.clave]?.v;
      const lf = Array.isArray(vf) ? vf : vf ? [vf] : [];
      if (lf.some((x) => objetivo.has(x))) n++;
    }
    filas.push({ nombre: d.nombre, valor, n });
  }
  return filas;
}

export default async function Sujeto({ params }: PageProps<"/sujetos/[id]">) {
  const u = await exigirUsuario();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [fila] = await db
    .select({ s: schema.sujetos, proyecto: schema.proyectos.nombre })
    .from(schema.sujetos)
    .innerJoin(schema.proyectos, eq(schema.proyectos.id, schema.sujetos.proyectoId))
    .where(eq(schema.sujetos.id, id));
  if (!fila) notFound();
  const s = fila.s;

  const defs = await rasgosActivos();
  const [fotos, sueltas] = await Promise.all([
    db
      .select({ id: schema.fotos.id, nombre: schema.fotos.nombre, rasgos: schema.fotos.rasgos })
      .from(schema.fotos)
      .where(eq(schema.fotos.sujetoId, id))
      .orderBy(asc(schema.fotos.createdAt)),
    db
      .select({ id: schema.fotos.id, nombre: schema.fotos.nombre })
      .from(schema.fotos)
      .where(and(eq(schema.fotos.proyectoId, s.proyectoId), isNull(schema.fotos.sujetoId)))
      .orderBy(asc(schema.fotos.nombre)),
  ]);
  await registrar({ userId: u.id, accion: "ver_sujeto", objeto: id });

  // Relaciones del sujeto (las crea siempre el usuario) y datos de los otros sujetos.
  const [filasRel, tiposRelacion, otrosSujetos] = await Promise.all([
    db
      .select({
        id: schema.relaciones.id,
        nota: schema.relaciones.nota,
        tipoId: schema.relaciones.tipoId,
        tipo: schema.tiposRelacion.nombre,
        tipoActivo: schema.tiposRelacion.activo,
        a: schema.relaciones.sujetoA,
        b: schema.relaciones.sujetoB,
      })
      .from(schema.relaciones)
      .innerJoin(schema.tiposRelacion, eq(schema.tiposRelacion.id, schema.relaciones.tipoId))
      .where(or(eq(schema.relaciones.sujetoA, id), eq(schema.relaciones.sujetoB, id)))
      .orderBy(asc(schema.tiposRelacion.orden), asc(schema.tiposRelacion.id)),
    db
      .select({ id: schema.tiposRelacion.id, nombre: schema.tiposRelacion.nombre })
      .from(schema.tiposRelacion)
      .where(eq(schema.tiposRelacion.activo, true))
      .orderBy(asc(schema.tiposRelacion.orden), asc(schema.tiposRelacion.id)),
    db
      .select({ id: schema.sujetos.id, nombre: schema.sujetos.nombre })
      .from(schema.sujetos)
      .where(and(eq(schema.sujetos.proyectoId, s.proyectoId), ne(schema.sujetos.id, id)))
      .orderBy(asc(schema.sujetos.nombre)),
  ]);

  const otrosIds = [...new Set(filasRel.map((r) => (r.a === id ? r.b : r.a)))];
  const nombres: { id: string; nombre: string }[] = [];
  const primerasFotos: { sujetoId: string | null; id: string }[] = [];
  if (otrosIds.length) {
    const [n, f] = await Promise.all([
      db
        .select({ id: schema.sujetos.id, nombre: schema.sujetos.nombre })
        .from(schema.sujetos)
        .where(inArray(schema.sujetos.id, otrosIds)),
      db
        .select({ sujetoId: schema.fotos.sujetoId, id: schema.fotos.id })
        .from(schema.fotos)
        .where(inArray(schema.fotos.sujetoId, otrosIds))
        .orderBy(asc(schema.fotos.createdAt)),
    ]);
    nombres.push(...n);
    primerasFotos.push(...f);
  }

  const nombreOtro = new Map(nombres.map((o) => [o.id, o.nombre]));
  const fotoOtro = new Map<string, string>();
  for (const f of primerasFotos) if (f.sujetoId && !fotoOtro.has(f.sujetoId)) fotoOtro.set(f.sujetoId, f.id);

  // Agrupadas por tipo, en el orden del catálogo (los tipos desactivados también salen).
  const grupos: GrupoRelaciones[] = [];
  const porTipo = new Map<number, GrupoRelaciones>();
  for (const r of filasRel) {
    let g = porTipo.get(r.tipoId);
    if (!g) {
      g = { tipoId: r.tipoId, tipo: r.tipo, activo: r.tipoActivo, relaciones: [] };
      porTipo.set(r.tipoId, g);
      grupos.push(g);
    }
    const otroId = r.a === id ? r.b : r.a;
    g.relaciones.push({
      id: r.id,
      nota: r.nota,
      otro: { id: otroId, nombre: nombreOtro.get(otroId) ?? "Sujeto", fotoId: fotoOtro.get(otroId) ?? null },
    });
  }

  const combinados = filasCombinadas(s.rasgos, fotos, defs);

  return (
    <div className="space-y-6">
      <nav className="text-sm text-suave">
        <Link href={`/proyectos/${s.proyectoId}?ver=sujetos`} className="hover:underline">← {fila.proyecto}</Link>
      </nav>

      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-suave">Sujeto</p>
          <h1 className="titulo-display text-4xl">{s.nombre}</h1>
          <p className="mt-1 text-sm text-suave">
            {fotos.length} foto{fotos.length === 1 ? "" : "s"} · agrupadas a mano, sin comparar caras
          </p>
          {s.notas && <p className="mt-2 max-w-2xl text-sm">{s.notas}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/proyectos/${s.proyectoId}/mapa?foco=${s.id}`} className="boton-sec min-h-11">
            Ver en el mapa
          </Link>
          <BorrarSujeto sujeto={{ id: s.id, nombre: s.nombre }} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="min-w-0 space-y-6" aria-labelledby="fotos-sujeto">
          <h2 id="fotos-sujeto" className="titulo-display text-2xl">Fotos del sujeto</h2>
          <FotosSujeto fotos={fotos.map((f) => ({ id: f.id, nombre: f.nombre }))} />
          <div>
            <h2 className="titulo-display mb-3 text-2xl">Añadir fotos</h2>
            <AnadirFotos sujetoId={s.id} fotos={sueltas} />
          </div>
          <Relacionados sujetoId={s.id} grupos={grupos} otros={otrosSujetos} tipos={tiposRelacion} />
        </section>

        <aside className="min-w-0 space-y-4">
          <FormSujeto sujeto={{ id: s.id, nombre: s.nombre, notas: s.notas }} />
          <section className="tarjeta p-4" aria-labelledby="rasgos-combinados">
            <h2 id="rasgos-combinados" className="titulo-display mb-1 text-xl">Rasgos combinados</h2>
            <p className="mb-3 text-xs text-suave">Lo que se ve en sus fotos. Lo corregido a mano manda.</p>
            {combinados.length === 0 ? (
              <p className="text-sm text-suave">Todavía no hay rasgos: las fotos están pendientes de analizar.</p>
            ) : (
              <dl className="divide-y divide-borde">
                {combinados.map((f) => (
                  <div key={f.nombre} className="flex items-baseline justify-between gap-3 py-2">
                    <dt className="text-sm text-suave">{f.nombre}</dt>
                    <dd className="text-right text-sm">
                      {f.valor}
                      <span className="ml-1 text-xs text-suave">
                        {f.n === 0 ? "" : `de ${f.n} foto${f.n === 1 ? "" : "s"}`}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
