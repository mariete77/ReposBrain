import { asc, count, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { buscarFotos, buscarSujetos, contarValores, contarValoresSujetos, leerFiltros } from "@/lib/filtros";
import { PanelFiltros } from "@/componentes/panel-filtros";
import { Subidor } from "@/componentes/subidor";
import { AccionesProyecto } from "@/componentes/acciones-proyecto";
import { Cajon } from "@/componentes/cajon";
import { FiltrosActivos } from "@/componentes/filtros-activos";
import { GaleriaProyecto } from "@/componentes/galeria-proyecto";
import { Pestanas } from "@/componentes/pestanas";
import { TarjetaSujeto } from "@/componentes/tarjeta-sujeto";
import { NuevoSujeto } from "@/componentes/sujetos";

export default async function Proyecto({ params, searchParams }: PageProps<"/proyectos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [proyecto] = await db.select().from(schema.proyectos).where(eq(schema.proyectos.id, id));
  if (!proyecto) notFound();

  const sp = await searchParams;
  const ver = sp.ver === "sujetos" ? "sujetos" : "fotos";
  const defs = await rasgosActivos();
  const filtros = { ...leerFiltros(sp, defs), proyecto: id };

  const [fotos, { cuenta: cuentaFotos, total }, sujetos, { cuenta: cuentaSujetos }, listaSujetos, [{ nSujetos }]] =
    await Promise.all([
      ver === "fotos" ? buscarFotos(filtros, defs) : Promise.resolve([]),
      contarValores(defs, id),
      ver === "sujetos" ? buscarSujetos(filtros, defs) : Promise.resolve([]),
      ver === "sujetos" ? contarValoresSujetos(defs, id) : Promise.resolve({ cuenta: {}, total: 0 }),
      db
        .select({ id: schema.sujetos.id, nombre: schema.sujetos.nombre })
        .from(schema.sujetos)
        .where(eq(schema.sujetos.proyectoId, id))
        .orderBy(asc(schema.sujetos.nombre)),
      db.select({ nSujetos: count() }).from(schema.sujetos).where(eq(schema.sujetos.proyectoId, id)),
    ]);

  // Filtros actuales sin `ver`, para que las pestañas los conserven.
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (k === "ver" || v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) query.append(k, x);
  }

  const panel =
    ver === "sujetos" ? (
      <PanelFiltros defs={defs} cuenta={cuentaSujetos} mostrarRevision={false} buscandoEn="Buscar en el nombre o las notas" />
    ) : (
      <PanelFiltros defs={defs} cuenta={cuentaFotos} />
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-suave">Proyecto</p>
          <h1 className="titulo-display text-4xl">{proyecto.nombre}</h1>
          {proyecto.descripcion && <p className="mt-1 text-sm text-suave">{proyecto.descripcion}</p>}
        </div>
        <AccionesProyecto proyecto={proyecto} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Pestanas ruta={`/proyectos/${id}`} ver={ver} query={query.toString()} nSujetos={nSujetos} />
        {ver === "sujetos" && <div className="ml-auto"><NuevoSujeto proyectoId={id} /></div>}
      </div>

      {ver === "fotos" && <Subidor proyectoId={id} totalActual={total} />}

      <div className="grid gap-8 lg:grid-cols-[290px_1fr]">
        <aside className="hidden lg:block">
          <div className="tarjeta sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto p-5">
            <h2 className="titulo-display mb-4 text-xl">Filtros</h2>
            {panel}
          </div>
        </aside>
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="titulo-display text-2xl">
              {ver === "sujetos"
                ? `${sujetos.length} de ${nSujetos} sujeto${nSujetos === 1 ? "" : "s"}`
                : `${fotos.length} de ${total} foto${total === 1 ? "" : "s"}`}
            </h2>
            <div className="ml-auto lg:hidden">
              <Cajon titulo="Filtros" etiquetaBoton="Filtros">{panel}</Cajon>
            </div>
          </div>
          <FiltrosActivos defs={defs} />

          {ver === "fotos" ? (
            total === 0 ? (
              <p className="tarjeta p-8 text-center text-suave">Sube la primera foto.</p>
            ) : (
              <GaleriaProyecto fotos={fotos} defs={defs} proyectoId={id} sujetos={listaSujetos} />
            )
          ) : nSujetos === 0 ? (
            <div className="tarjeta space-y-2 p-8 text-center">
              <p className="titulo-display text-xl">Todavía no hay sujetos</p>
              <p className="text-sm text-suave">
                Un sujeto agrupa varias fotos de la misma persona. Los creas tú a mano: márcalas en la pestaña Fotos y pulsa «Crear sujeto».
              </p>
            </div>
          ) : sujetos.length === 0 ? (
            <p className="tarjeta p-8 text-center text-suave">Ningún sujeto tiene esos rasgos.</p>
          ) : (
            <ul className="escalonado grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {sujetos.map((s) => (
                <li key={s.id}><TarjetaSujeto sujeto={s} defs={defs} /></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
