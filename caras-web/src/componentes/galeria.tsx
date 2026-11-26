import Link from "next/link";
import type { EstadoFoto, RasgosFoto } from "@/db/schema";
import { etiqueta, NO_VISIBLE, type DefRasgo } from "@/lib/rasgos";
import { RefrescoPendientes } from "./refresco-pendientes";
import { Retrato, RETRATOS } from "./retrato";

type Foto = {
  id: string;
  nombre: string;
  estado: EstadoFoto;
  rasgos: RasgosFoto;
  revisada: boolean;
  proyecto?: string;
};

const TEXTO_ESTADO: Record<EstadoFoto, string> = {
  pendiente: "En cola",
  analizando: "Analizando",
  hecho: "",
  error: "Error",
};

/** Resumen corto de rasgos para la tarjeta. */
function resumen(r: RasgosFoto, defs: DefRasgo[]): string[] {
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

export function Galeria({ fotos, defs, mostrarProyecto }: { fotos: Foto[]; defs: DefRasgo[]; mostrarProyecto?: boolean }) {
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
        {fotos.map((f) => {
          const rasgos = resumen(f.rasgos, defs);
          return (
            <li key={f.id}>
              <Link href={`/fotos/${f.id}`} className="group block">
                <article className="tarjeta overflow-hidden transition duration-300 group-hover:-translate-y-0.5 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-acento">
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/imagen/${f.id}?t=m`} alt="" loading="lazy" decoding="async"
                      className="aspect-[4/5] w-full bg-chip object-cover object-top transition duration-500 group-hover:scale-[1.03]" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent" />
                    <h3 className="absolute inset-x-3 bottom-2.5 truncate font-medium text-white">{f.nombre}</h3>
                    {f.estado !== "hecho" && (
                      <span className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs backdrop-blur ${f.estado === "error" ? "bg-peligro text-white" : "bg-black/55 text-white"}`}>
                        {f.estado !== "error" && <span className="size-1.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" />}
                        {TEXTO_ESTADO[f.estado]}
                      </span>
                    )}
                    {f.revisada && (
                      <span className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-acento text-xs text-acento-texto" title="Revisada">
                        ✓<span className="sr-only">Revisada</span>
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 p-3">
                    {mostrarProyecto && f.proyecto && <p className="truncate text-xs text-suave">{f.proyecto}</p>}
                    <ul className="flex flex-wrap gap-1" aria-label="Rasgos">
                      {rasgos.slice(0, 4).map((r) => (
                        <li key={r} className="rounded-full bg-chip px-2 py-0.5 text-[11px]">{r}</li>
                      ))}
                      {rasgos.length > 4 && <li className="px-1 text-[11px] text-suave">+{rasgos.length - 4}</li>}
                      {!rasgos.length && <li className="text-[11px] text-suave">Sin rasgos todavía</li>}
                    </ul>
                  </div>
                </article>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
