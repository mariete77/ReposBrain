import Link from "next/link";
import type { RasgosFoto } from "@/db/schema";
import type { DefRasgo } from "@/lib/rasgos";
import { Retrato, RETRATOS } from "./retrato";
import { resumen } from "./tarjeta-foto";

export type SujetoTarjeta = {
  id: string;
  nombre: string;
  rasgos: RasgosFoto;
  /** Hasta 4 fotos para el mosaico. */
  fotos: string[];
  totalFotos: number;
  totalRelaciones: number;
  proyecto?: string;
};

/** Mosaico de hasta 4 miniaturas + nombre + resumen de rasgos. */
function Mosaico({ fotos, nombre }: { fotos: string[]; nombre: string }) {
  const n = fotos.length;
  if (!n) {
    return (
      <div className="grid aspect-[4/3] place-items-center bg-chip">
        <div className="w-20 opacity-70"><Retrato r={RETRATOS[1].r} titulo={`Sin fotos: ${nombre}`} /></div>
      </div>
    );
  }
  return (
    <div className={`grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-0.5 bg-chip ${n === 1 ? "grid-cols-1 grid-rows-1" : ""}`}>
      {fotos.map((id, i) => (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={id}
          src={`/api/imagen/${id}?t=m`}
          alt=""
          loading="lazy"
          decoding="async"
          className={`size-full object-cover object-top ${n === 3 && i === 2 ? "col-span-2" : ""}`}
        />
      ))}
    </div>
  );
}

export function TarjetaSujeto({ sujeto, defs }: { sujeto: SujetoTarjeta; defs: DefRasgo[] }) {
  const rasgos = resumen(sujeto.rasgos, defs);
  return (
    <Link href={`/sujetos/${sujeto.id}`}
      className="tarjeta group block overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <Mosaico fotos={sujeto.fotos} nombre={sujeto.nombre} />
      <div className="space-y-2 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="min-w-0 truncate font-medium">{sujeto.nombre}</h3>
          <span className="shrink-0 text-xs text-suave">
            {sujeto.totalFotos} foto{sujeto.totalFotos === 1 ? "" : "s"}
          </span>
        </div>
        {sujeto.totalRelaciones > 0 && (
          <p className="text-xs text-suave">
            {sujeto.totalRelaciones === 1 ? "1 relación" : `${sujeto.totalRelaciones} relaciones`}
          </p>
        )}
        {sujeto.proyecto && <p className="truncate text-xs text-suave">{sujeto.proyecto}</p>}
        <ul className="flex flex-wrap gap-1" aria-label="Rasgos combinados">
          {rasgos.slice(0, 4).map((r) => (
            <li key={r} className="rounded-full bg-chip px-2 py-0.5 text-[11px]">{r}</li>
          ))}
          {rasgos.length > 4 && <li className="px-1 text-[11px] text-suave">+{rasgos.length - 4}</li>}
          {!rasgos.length && <li className="text-[11px] text-suave">Sin rasgos todavía</li>}
        </ul>
      </div>
    </Link>
  );
}
