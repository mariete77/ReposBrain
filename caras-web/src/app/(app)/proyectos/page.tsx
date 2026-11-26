import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { FormProyecto } from "@/componentes/form-proyecto";

export default async function Proyectos() {
  const lista = await db
    .select({
      id: schema.proyectos.id,
      nombre: schema.proyectos.nombre,
      descripcion: schema.proyectos.descripcion,
      fotos: count(schema.fotos.id),
    })
    .from(schema.proyectos)
    .leftJoin(schema.fotos, eq(schema.fotos.proyectoId, schema.proyectos.id))
    .groupBy(schema.proyectos.id)
    .orderBy(desc(schema.proyectos.createdAt));

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_320px]">
      <section>
        <h1 className="mb-3 text-xl font-semibold">Proyectos</h1>
        {lista.length === 0 ? (
          <p className="tarjeta p-6 text-suave">Aún no hay proyectos.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {lista.map((p) => (
              <li key={p.id}>
                <Link href={`/proyectos/${p.id}`} className="tarjeta block p-4 transition hover:shadow-md">
                  <p className="font-medium">{p.nombre}</p>
                  {p.descripcion && <p className="mt-1 line-clamp-2 text-sm text-suave">{p.descripcion}</p>}
                  <p className="mt-2 text-xs text-suave">{p.fotos} foto{p.fotos === 1 ? "" : "s"}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <aside className="tarjeta h-fit p-4">
        <h2 className="mb-3 font-medium">Nuevo proyecto</h2>
        <FormProyecto />
      </aside>
    </div>
  );
}
