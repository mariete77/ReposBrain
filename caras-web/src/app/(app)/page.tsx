import Link from "next/link";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { buscarFotos, contarValores, leerFiltros } from "@/lib/filtros";
import { Galeria } from "@/componentes/galeria";
import { PanelFiltros } from "@/componentes/panel-filtros";

export default async function Buscar({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const defs = await rasgosActivos();
  const filtros = leerFiltros(sp, defs);
  const [fotos, { cuenta, total }, proyectos] = await Promise.all([
    buscarFotos(filtros, defs),
    contarValores(defs, filtros.proyecto),
    db.select({ id: schema.proyectos.id, nombre: schema.proyectos.nombre }).from(schema.proyectos).orderBy(asc(schema.proyectos.nombre)),
  ]);

  if (!proyectos.length) {
    return (
      <div className="tarjeta mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Empieza creando un proyecto</h1>
        <p className="mt-2 text-sm text-suave">Un proyecto agrupa fotos (por ejemplo, una asignatura o una práctica).</p>
        <Link href="/proyectos" className="boton mt-4">Crear proyecto</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[280px_1fr]">
      <PanelFiltros defs={defs} cuenta={cuenta} proyectos={proyectos} />
      <section>
        <h1 className="mb-3 text-xl font-semibold">
          {fotos.length} de {total} foto{total === 1 ? "" : "s"}
        </h1>
        <Galeria fotos={fotos} defs={defs} mostrarProyecto />
      </section>
    </div>
  );
}
