import Link from "next/link";
import type { EstadoFoto, RasgosFoto } from "@/db/schema";
import { etiqueta, NO_VISIBLE, type DefRasgo } from "@/lib/rasgos";
import { RefrescoPendientes } from "./refresco-pendientes";

type Foto = {
  id: string;
  nombre: string;
  estado: EstadoFoto;
  rasgos: RasgosFoto;
  revisada: boolean;
  proyecto?: string;
};

const TEXTO_ESTADO: Record<EstadoFoto, string> = {
  pendiente: "En cola…",
  analizando: "Analizando…",
  hecho: "",
  error: "Error al analizar",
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
  return out.slice(0, 6);
}

export function Galeria({ fotos, defs, mostrarProyecto }: { fotos: Foto[]; defs: DefRasgo[]; mostrarProyecto?: boolean }) {
  const enCurso = fotos.filter((f) => f.estado === "pendiente" || f.estado === "analizando").map((f) => f.id);
  if (!fotos.length) {
    return <p className="tarjeta p-8 text-center text-suave">No hay fotos con esos rasgos.</p>;
  }
  return (
    <>
      <RefrescoPendientes ids={enCurso} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {fotos.map((f) => (
          <li key={f.id}>
            <Link href={`/fotos/${f.id}`} className="tarjeta block overflow-hidden transition hover:shadow-md">
              <div className="relative aspect-square bg-chip">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/imagen/${f.id}?t=m`} alt={f.nombre} loading="lazy" className="h-full w-full object-cover" />
                {f.estado !== "hecho" && (
                  <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs ${f.estado === "error" ? "bg-peligro text-white" : "bg-black/60 text-white"}`}>
                    {TEXTO_ESTADO[f.estado]}
                  </span>
                )}
                {f.revisada && <span className="absolute right-2 top-2 rounded-full bg-acento px-2 py-0.5 text-xs text-acento-texto">revisada</span>}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-medium">{f.nombre}</p>
                {mostrarProyecto && f.proyecto && <p className="truncate text-xs text-suave">{f.proyecto}</p>}
                <p className="mt-1 line-clamp-2 text-xs text-suave">{resumen(f.rasgos, defs).join(" · ") || "—"}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
