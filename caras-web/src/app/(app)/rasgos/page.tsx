import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { FormNuevoRasgo, FilaRasgo, BotonReanalizarTodas } from "@/componentes/rasgos";
import { TiposRelacion } from "@/componentes/relaciones";

export default async function Rasgos() {
  const [lista, tipos] = await Promise.all([
    db.select().from(schema.rasgos).orderBy(asc(schema.rasgos.orden), asc(schema.rasgos.id)),
    db
      .select({
        id: schema.tiposRelacion.id,
        clave: schema.tiposRelacion.clave,
        nombre: schema.tiposRelacion.nombre,
        activo: schema.tiposRelacion.activo,
      })
      .from(schema.tiposRelacion)
      .orderBy(asc(schema.tiposRelacion.orden), asc(schema.tiposRelacion.id)),
  ]);
  return (
    <div className="space-y-10">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="flex-1 text-xl font-semibold">Rasgos</h1>
            <BotonReanalizarTodas />
          </div>
          <p className="text-sm text-suave">
            Estos son los rasgos que la IA busca en cada foto y que aparecen como filtros. Puedes añadir nuevos,
            cambiar sus valores o desactivarlos. Las fotos antiguas solo tendrán un rasgo nuevo tras re-analizarlas.
          </p>
          <ul className="space-y-2">
            {lista.map((r) => <FilaRasgo key={r.id} rasgo={r} />)}
          </ul>
        </section>
        <aside className="tarjeta h-fit min-w-0 space-y-3 p-4">
          <h2 className="font-medium">Nuevo rasgo</h2>
          <FormNuevoRasgo />
          <p className="text-xs text-suave">
            Por ley (AI Act y RGPD) no se pueden crear rasgos sobre origen étnico o color de piel, religión,
            orientación sexual, ideología, salud, discapacidad, emociones o juicios de valor.
          </p>
        </aside>
      </div>
      <TiposRelacion tipos={tipos} />
    </div>
  );
}
