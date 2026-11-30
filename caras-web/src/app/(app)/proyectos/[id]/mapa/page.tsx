import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Caveat } from "next/font/google";
import { db, schema } from "@/db";
import { registrar } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/sesion";
import { Pestanas } from "@/componentes/pestanas";
import { MapaProyecto } from "@/componentes/mapa/mapa";
import type { RelacionMapa, SujetoMapa, TipoMapa } from "@/componentes/mapa/tipos";

/** Manuscrita solo para el mapa (etiquetas y nombres de las tarjetas). */
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["400", "500", "600"] });

const esUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export default async function Mapa({ params, searchParams }: PageProps<"/proyectos/[id]/mapa">) {
  const u = await exigirUsuario();
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const [proyecto] = await db.select().from(schema.proyectos).where(eq(schema.proyectos.id, id));
  if (!proyecto) notFound();

  const [sujetos, fotos, filasRel, tipos] = await Promise.all([
    db
      .select({
        id: schema.sujetos.id,
        nombre: schema.sujetos.nombre,
        mapaX: schema.sujetos.mapaX,
        mapaY: schema.sujetos.mapaY,
      })
      .from(schema.sujetos)
      .where(eq(schema.sujetos.proyectoId, id))
      .orderBy(asc(schema.sujetos.nombre)),
    db
      .select({ id: schema.fotos.id, sujetoId: schema.fotos.sujetoId })
      .from(schema.fotos)
      .innerJoin(schema.sujetos, eq(schema.sujetos.id, schema.fotos.sujetoId))
      .where(eq(schema.sujetos.proyectoId, id))
      .orderBy(asc(schema.fotos.createdAt)),
    db
      .select({
        id: schema.relaciones.id,
        a: schema.relaciones.sujetoA,
        b: schema.relaciones.sujetoB,
        tipoId: schema.relaciones.tipoId,
        nota: schema.relaciones.nota,
      })
      .from(schema.relaciones)
      .where(eq(schema.relaciones.proyectoId, id)),
    db
      .select({
        id: schema.tiposRelacion.id,
        nombre: schema.tiposRelacion.nombre,
        activo: schema.tiposRelacion.activo,
      })
      .from(schema.tiposRelacion)
      .orderBy(asc(schema.tiposRelacion.orden), asc(schema.tiposRelacion.id)),
  ]);

  await registrar({ userId: u.id, accion: "ver_mapa", objeto: id, detalle: { sujetos: sujetos.length } });

  // Fotos de cada sujeto (la primera es la que se ve en la tarjeta y todas van al visor).
  const fotosPorSujeto = new Map<string, string[]>();
  for (const f of fotos) {
    if (!f.sujetoId) continue;
    const lista = fotosPorSujeto.get(f.sujetoId) ?? [];
    lista.push(f.id);
    fotosPorSujeto.set(f.sujetoId, lista);
  }

  // La paleta de colores va por el orden del catálogo, así que un tipo siempre
  // se dibuja del mismo color aunque se desactiven otros.
  const tiposMapa: TipoMapa[] = tipos.map((t, i) => ({ id: t.id, nombre: t.nombre, activo: t.activo, color: i % 6 }));
  const tipoPorId = new Map(tiposMapa.map((t) => [t.id, t]));

  const sujetosMapa: SujetoMapa[] = sujetos.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    fotos: fotosPorSujeto.get(s.id) ?? [],
    x: s.mapaX,
    y: s.mapaY,
  }));
  const ids = new Set(sujetosMapa.map((s) => s.id));

  const relaciones: RelacionMapa[] = filasRel
    .filter((r) => ids.has(r.a) && ids.has(r.b))
    .map((r) => {
      const tipo = tipoPorId.get(r.tipoId);
      return {
        id: r.id,
        a: r.a,
        b: r.b,
        tipoId: r.tipoId,
        tipo: tipo?.nombre ?? "Relación",
        tipoActivo: tipo?.activo ?? false,
        nota: r.nota,
        color: tipo?.color ?? 0,
      };
    });

  const sp = await searchParams;
  const focoBruto = Array.isArray(sp.foco) ? sp.foco[0] : sp.foco;
  const foco = focoBruto && ids.has(focoBruto) ? focoBruto : null;

  return (
    <div className="space-y-4">
      <nav className="text-sm text-suave">
        <Link href={`/proyectos/${id}?ver=sujetos`} className="hover:underline">
          ← {proyecto.nombre}
        </Link>
      </nav>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="titulo-display text-3xl sm:text-4xl">Mapa de relaciones</h1>
          <p className="mt-1 text-sm text-suave">
            {sujetos.length} {sujetos.length === 1 ? "sujeto" : "sujetos"} · {relaciones.length}{" "}
            {relaciones.length === 1 ? "relación" : "relaciones"} · las relaciones las pones tú a mano
          </p>
        </div>
        <Pestanas ruta={`/proyectos/${id}`} ver="mapa" query="" nSujetos={sujetos.length} />
      </div>

      {sujetos.length === 0 ? (
        <div className="tarjeta space-y-3 p-8 text-center">
          <p className="titulo-display text-xl">Todavía no hay sujetos que poner en el mapa</p>
          <p className="mx-auto max-w-xl text-sm text-suave">
            El mapa se dibuja con los sujetos del proyecto y las relaciones que creas entre ellos. Empieza
            agrupando fotos en la pestaña Sujetos.
          </p>
          <p>
            <Link href={`/proyectos/${id}?ver=sujetos`} className="boton min-h-11">
              Ir a Sujetos
            </Link>
          </p>
        </div>
      ) : (
        <div className={caveat.variable}>
          <MapaProyecto
            key={foco ?? "mapa"}
            proyectoId={id}
            proyecto={proyecto.nombre}
            sujetos={sujetosMapa}
            relaciones={relaciones}
            tipos={tiposMapa}
            foco={foco}
          />
        </div>
      )}
    </div>
  );
}
