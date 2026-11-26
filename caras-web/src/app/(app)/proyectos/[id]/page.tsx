import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { buscarFotos, contarValores, leerFiltros } from "@/lib/filtros";
import { Galeria } from "@/componentes/galeria";
import { PanelFiltros } from "@/componentes/panel-filtros";
import { Subidor } from "@/componentes/subidor";
import { AccionesProyecto } from "@/componentes/acciones-proyecto";
import { Cajon } from "@/componentes/cajon";
import { FiltrosActivos } from "@/componentes/filtros-activos";

export default async function Proyecto({ params, searchParams }: PageProps<"/proyectos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [proyecto] = await db.select().from(schema.proyectos).where(eq(schema.proyectos.id, id));
  if (!proyecto) notFound();

  const defs = await rasgosActivos();
  const filtros = { ...leerFiltros(await searchParams, defs), proyecto: id };
  const [fotos, { cuenta, total }] = await Promise.all([buscarFotos(filtros, defs), contarValores(defs, id)]);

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

      <Subidor proyectoId={id} totalActual={total} />

      <div className="grid gap-8 lg:grid-cols-[290px_1fr]">
        <aside className="hidden lg:block">
          <div className="tarjeta sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto p-5">
            <h2 className="titulo-display mb-4 text-xl">Filtros</h2>
            <PanelFiltros defs={defs} cuenta={cuenta} />
          </div>
        </aside>
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="titulo-display text-2xl">{fotos.length} de {total} foto{total === 1 ? "" : "s"}</h2>
            <div className="ml-auto lg:hidden">
              <Cajon titulo="Filtros" etiquetaBoton="Filtros"><PanelFiltros defs={defs} cuenta={cuenta} /></Cajon>
            </div>
          </div>
          <FiltrosActivos defs={defs} />
          {total === 0 ? <p className="tarjeta p-8 text-center text-suave">Sube la primera foto.</p> : <Galeria fotos={fotos} defs={defs} />}
        </section>
      </div>
    </div>
  );
}
