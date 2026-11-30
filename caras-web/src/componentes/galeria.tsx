import Link from "next/link";
import type { DefRasgo } from "@/lib/rasgos";
import { RefrescoPendientes } from "./refresco-pendientes";
import { Retrato, RETRATOS } from "./retrato";
import { TarjetaFoto, type FotoTarjeta } from "./tarjeta-foto";

export { resumen, type FotoTarjeta } from "./tarjeta-foto";

export function Galeria({ fotos, defs, mostrarProyecto }: { fotos: FotoTarjeta[]; defs: DefRasgo[]; mostrarProyecto?: boolean }) {
  const enCurso = fotos.filter((f) => f.estado === "pendiente" || f.estado === "analizando").map((f) => f.id);
  if (!fotos.length) {
    return (
      <div className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="w-24 opacity-80"><Retrato r={RETRATOS[3].r} /></div>
        <p className="titulo-display text-xl">Ninguna foto tiene esos rasgos</p>
        <p className="max-w-sm text-sm text-suave">Prueba a quitar algún filtro o elegir varios valores del mismo rasgo.</p>
      </div>
    );
  }
  return (
    <>
      <RefrescoPendientes ids={enCurso} />
      <ul className="escalonado grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {fotos.map((f) => (
          <li key={f.id}>
            <Link href={`/fotos/${f.id}`} className="group block">
              <TarjetaFoto foto={f} defs={defs} mostrarProyecto={mostrarProyecto} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
