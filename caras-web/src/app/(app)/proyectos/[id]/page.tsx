import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { buscarFotos, contarValores, leerFiltros } from "@/lib/filtros";
import { Galeria } from "@/componentes/galeria";
import { PanelFiltros } from "@/componentes/panel-filtros";
import { Subidor } from "@/componentes/subidor";
import { AccionesProyecto } from "@/componentes/acciones-proyecto";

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
          <h1 className="text-2xl font-semibold">{proyecto.nombre}</h1>
          {proyecto.descripcion && <p className="mt-1 text-sm text-suave">{proyecto.descripcion}</p>}
        </div>
        <AccionesProyecto proyecto={proyecto} />
      </div>

      <Subidor proyectoId={id} totalActual={total} />

      <div className="grid gap-6 md:grid-cols-[280px_1fr]">
        <PanelFiltros defs={defs} cuenta={cuenta} />
        <section>
          <h2 className="mb-3 font-medium">{fotos.length} de {total} foto{total === 1 ? "" : "s"}</h2>
          {total === 0 ? <p className="tarjeta p-8 text-center text-suave">Sube la primera foto.</p> : <Galeria fotos={fotos} defs={defs} />}
        </section>
      </div>
    </div>
  );
}
