import type { ReactNode } from "react";
import type { EstadoFoto, RasgosFoto } from "@/db/schema";
import { etiqueta, NO_VISIBLE, type DefRasgo } from "@/lib/rasgos";

export type FotoTarjeta = {
  id: string;
  nombre: string;
  estado: EstadoFoto;
  rasgos: RasgosFoto;
  revisada: boolean;
  proyecto?: string;
  /** Nombre del sujeto al que el usuario la asignó, si tiene uno. */
  sujeto?: string | null;
};

const TEXTO_ESTADO: Record<EstadoFoto, string> = {
  pendiente: "En cola",
  analizando: "Analizando",
  hecho: "",
  error: "Error",
};

/** Resumen corto de rasgos para la tarjeta (y para la de un sujeto). */
export function resumen(r: RasgosFoto, defs: DefRasgo[]): string[] {
  const out: string[] = [];
  for (const d of defs) {
    const v = r[d.clave]?.v;
    if (!v || v === NO_VISIBLE) continue;
    if (Array.isArray(v)) out.push(...v.map(etiqueta));
    else if (d.tipo === "si_no") { if (v === "si") out.push(d.nombre.toLowerCase()); }
    else if (!["ninguna", "ninguno"].includes(v)) out.push(etiqueta(v));
  }
  return out;
}

/**
 * Tarjeta de una foto. Es solo presentación: el enlace (o la casilla del modo
 * selección) lo pone quien la usa, y `casilla` se pinta sobre la imagen.
 */
export function TarjetaFoto({
  foto,
  defs,
  mostrarProyecto,
  casilla,
}: {
  foto: FotoTarjeta;
  defs: DefRasgo[];
  mostrarProyecto?: boolean;
  casilla?: ReactNode;
}) {
  const rasgos = resumen(foto.rasgos, defs);
  return (
    <article className="tarjeta overflow-hidden transition duration-300 group-hover:-translate-y-0.5 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-acento">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/imagen/${foto.id}?t=m`} alt="" loading="lazy" decoding="async"
          className="aspect-[4/5] w-full bg-chip object-cover object-top transition duration-500 group-hover:scale-[1.03]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent" />
        <h3 className="absolute inset-x-3 bottom-2.5 truncate font-medium text-white">{foto.nombre}</h3>
        {foto.estado !== "hecho" && (
          <span className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs backdrop-blur ${foto.estado === "error" ? "bg-peligro text-white" : "bg-black/55 text-white"}`}>
            {foto.estado !== "error" && <span className="size-1.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" />}
            {TEXTO_ESTADO[foto.estado]}
          </span>
        )}
        {foto.revisada && !casilla && (
          <span className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-acento text-xs text-acento-texto" title="Revisada">
            ✓<span className="sr-only">Revisada</span>
          </span>
        )}
        {casilla}
      </div>
      <div className="space-y-2 p-3">
        {mostrarProyecto && foto.proyecto && <p className="truncate text-xs text-suave">{foto.proyecto}</p>}
        <ul className="flex flex-wrap gap-1" aria-label="Rasgos">
          {rasgos.slice(0, 4).map((r) => (
            <li key={r} className="rounded-full bg-chip px-2 py-0.5 text-[11px]">{r}</li>
          ))}
          {rasgos.length > 4 && <li className="px-1 text-[11px] text-suave">+{rasgos.length - 4}</li>}
          {!rasgos.length && <li className="text-[11px] text-suave">Sin rasgos todavía</li>}
        </ul>
        {foto.sujeto && (
          <p className="inline-flex max-w-full items-center gap-1 rounded-full border border-acento/40 bg-acento/10 px-2 py-0.5 text-[11px] text-acento">
            <span aria-hidden>◉</span> Sujeto: <span className="truncate">{foto.sujeto}</span>
          </p>
        )}
      </div>
    </article>
  );
}
