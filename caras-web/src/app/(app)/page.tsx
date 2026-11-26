import Link from "next/link";
import { asc, count, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { buscarFotos, contarValores, leerFiltros } from "@/lib/filtros";
import { exigirUsuario } from "@/lib/sesion";
import { Galeria } from "@/componentes/galeria";
import { PanelFiltros } from "@/componentes/panel-filtros";
import { FiltrosActivos } from "@/componentes/filtros-activos";
import { Cajon } from "@/componentes/cajon";
import { Retrato, RETRATOS } from "@/componentes/retrato";

function saludo() {
  const h = Number(new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid", hour: "numeric", hour12: false }));
  return h < 13 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
}

export default async function Buscar({ searchParams }: PageProps<"/">) {
  const u = await exigirUsuario();
  const sp = await searchParams;
  const defs = await rasgosActivos();
  const filtros = leerFiltros(sp, defs);
  const [fotos, { cuenta, total }, proyectos, [{ revisadas }], [{ enCurso }]] = await Promise.all([
    buscarFotos(filtros, defs),
    contarValores(defs, filtros.proyecto),
    db.select({ id: schema.proyectos.id, nombre: schema.proyectos.nombre }).from(schema.proyectos).orderBy(asc(schema.proyectos.nombre)),
    db.select({ revisadas: count() }).from(schema.fotos).where(eq(schema.fotos.revisada, true)),
    db.select({ enCurso: count() }).from(schema.fotos).where(inArray(schema.fotos.estado, ["pendiente", "analizando"])),
  ]);
  const nombre = u.name?.split(" ")[0];
  const hayFiltros = Object.keys(filtros.rasgos).length > 0 || !!filtros.texto || !!filtros.revisadas;

  if (!proyectos.length) {
    return (
      <div className="aparece mx-auto grid max-w-3xl items-center gap-8 py-10 sm:grid-cols-[1fr_220px]">
        <div>
          <p className="text-sm text-suave">{saludo()}{nombre ? `, ${nombre}` : ""}</p>
          <h1 className="titulo-display mt-1 text-4xl sm:text-5xl">Tu catálogo está listo para empezar</h1>
          <p className="mt-3 text-suave">
            Crea un proyecto (por ejemplo, una asignatura), sube las fotos y la IA describirá los rasgos de cada una.
          </p>
          <ol className="mt-6 space-y-2 text-sm">
            {["Crea un proyecto", "Sube fotos y ponles nombre", "Filtra por rasgos: barba, ojos, gafas…"].map((t, i) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid size-7 place-items-center rounded-full bg-acento text-xs text-acento-texto">{i + 1}</span>{t}
              </li>
            ))}
          </ol>
          <Link href="/proyectos" className="boton mt-8 px-6 py-3">Crear mi primer proyecto →</Link>
        </div>
        <div className="tarjeta hidden p-4 sm:block"><Retrato r={RETRATOS[0].r} /></div>
      </div>
    );
  }

  const stats = [
    { n: total, t: filtros.proyecto ? "fotos en el proyecto" : "fotos en total" },
    { n: proyectos.length, t: proyectos.length === 1 ? "proyecto" : "proyectos" },
    { n: revisadas, t: "revisadas" },
    { n: enCurso, t: "analizándose" },
  ];

  const panel = <PanelFiltros defs={defs} cuenta={cuenta} proyectos={proyectos} />;
  const nActivos = Object.keys(filtros.rasgos).length + (filtros.texto ? 1 : 0) + (filtros.revisadas ? 1 : 0);

  return (
    <div className="space-y-8">
      {/* Cabecera */}
      <section className="aparece relative overflow-hidden rounded-3xl border border-borde fondo-halo px-6 py-8 sm:px-10 sm:py-10">
        <div className="relative z-10 max-w-2xl">
          <p className="text-sm text-suave">{saludo()}{nombre ? `, ${nombre}` : ""}</p>
          <h1 className="titulo-display mt-1 text-4xl leading-tight sm:text-5xl">
            ¿Qué rasgos <em className="text-acento">buscas hoy?</em>
          </h1>
          <p className="mt-2 text-suave">Elige rasgos en los filtros y verás al instante todas las fotos que los cumplen.</p>
        </div>
        <dl className="relative z-10 mt-8 grid grid-cols-2 gap-3 sm:max-w-2xl sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.t} className="rounded-2xl border border-borde bg-superficie/80 px-4 py-3 backdrop-blur">
              <dt className="text-xs text-suave">{s.t}</dt>
              <dd className="titulo-display text-3xl">{s.n}</dd>
            </div>
          ))}
        </dl>
        <div className="pointer-events-none absolute bottom-0 right-8 hidden w-64 grid-cols-3 items-end gap-2 opacity-90 lg:grid" aria-hidden>
          {RETRATOS.slice(0, 3).map((p, i) => (
            <div key={i} className={`tarjeta p-2 ${i === 1 ? "mb-8" : "mb-2"}`}><Retrato r={p.r} /></div>
          ))}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[290px_1fr]">
        <aside className="hidden lg:block">
          <div className="tarjeta sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto p-5">
            <h2 className="titulo-display mb-4 text-xl">Filtros</h2>
            {panel}
          </div>
        </aside>

        <section aria-labelledby="resultados" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 id="resultados" className="titulo-display text-2xl">
              {hayFiltros ? `${fotos.length} ${fotos.length === 1 ? "foto coincide" : "fotos coinciden"}` : "Todas las fotos"}
            </h2>
            <div className="ml-auto lg:hidden">
              <Cajon titulo="Filtros" etiquetaBoton={<>Filtros{nActivos ? <span className="rounded-full bg-acento px-2 text-xs text-acento-texto">{nActivos}</span> : null}</>}>
                {panel}
              </Cajon>
            </div>
          </div>
          <FiltrosActivos defs={defs} />
          <Galeria fotos={fotos} defs={defs} mostrarProyecto />
        </section>
      </div>
    </div>
  );
}
