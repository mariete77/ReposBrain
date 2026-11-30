"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { etiqueta, NO_VISIBLE, type DefRasgo } from "@/lib/rasgos";

type Props = {
  defs: DefRasgo[];
  cuenta: Record<string, Record<string, number>>;
  proyectos?: { id: string; nombre: string }[];
  /** La pestaña Sujetos no filtra por «revisada» (es cosa de cada foto). */
  mostrarRevision?: boolean;
  /** Texto de ayuda del buscador. */
  buscandoEn?: string;
};

/** Chips de filtro. Guarda todo en la URL (?r.barba=barba_corta&r.color_ojos=azul) para poder compartir/volver. */
export function PanelFiltros({ defs, cuenta, proyectos, mostrarRevision = true, buscandoEn }: Props) {
  const router = useRouter();
  const ruta = usePathname();
  const sp = useSearchParams();
  const [pendiente, startTransition] = useTransition();
  const [texto, setTexto] = useState(sp.get("q") ?? "");
  const uid = useId();

  function navegar(cambiar: (p: URLSearchParams) => void) {
    const p = new URLSearchParams(sp.toString());
    cambiar(p);
    startTransition(() => router.replace(`${ruta}?${p.toString()}`, { scroll: false }));
  }

  function alternar(clave: string, valor: string) {
    navegar((p) => {
      const k = `r.${clave}`;
      const actuales = new Set((p.get(k) ?? "").split(",").filter(Boolean));
      if (actuales.has(valor)) actuales.delete(valor);
      else actuales.add(valor);
      if (actuales.size) p.set(k, [...actuales].join(","));
      else p.delete(k);
    });
  }

  const activos =
    [...sp.keys()].filter((k) => k.startsWith("r.")).length +
    (sp.get("q") ? 1 : 0) +
    (mostrarRevision && sp.get("rev") ? 1 : 0);

  return (
    <div className={`space-y-6 transition-opacity ${pendiente ? "opacity-60" : ""}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navegar((p) => (texto.trim() ? p.set("q", texto.trim()) : p.delete("q")));
        }}
      >
        <label className="etiqueta" htmlFor={`${uid}-q`}>{buscandoEn ?? "Buscar en nombre, descripción o notas"}</label>
        <input id={`${uid}-q`} type="search" className="campo" placeholder="p. ej. Foto 1, cicatriz…" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </form>

      {proyectos && proyectos.length > 0 && (
        <div>
          <label className="etiqueta" htmlFor={`${uid}-p`}>Proyecto</label>
          <select id={`${uid}-p`} className="campo" value={sp.get("p") ?? ""}
            onChange={(e) => navegar((p) => (e.target.value ? p.set("p", e.target.value) : p.delete("p")))}>
            <option value="">Todos</option>
            {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
      )}

      {defs.map((d) => {
        const elegidos = new Set((sp.get(`r.${d.clave}`) ?? "").split(",").filter(Boolean));
        const valores = d.tipo === "si_no" ? ["si", "no"] : d.opciones;
        return (
          <fieldset key={d.clave}>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-suave">{d.nombre}</legend>
            <div className="flex flex-wrap gap-2">
              {valores.map((v) => {
                const n = cuenta[d.clave]?.[v] ?? 0;
                const on = elegidos.has(v);
                return (
                  <button key={v} type="button" aria-pressed={on} onClick={() => alternar(d.clave, v)}
                    className={`chip ${on ? "chip-activo" : ""} ${!on && n === 0 ? "opacity-50" : ""}`}>
                    {etiqueta(v)} <span className="text-xs opacity-70">{n}</span>
                  </button>
                );
              })}
              {d.tipo !== "multiple" && elegidos.has(NO_VISIBLE) && (
                <button type="button" className="chip chip-activo" onClick={() => alternar(d.clave, NO_VISIBLE)}>no visible</button>
              )}
            </div>
          </fieldset>
        );
      })}

      {mostrarRevision && (
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-suave">Revisión</legend>
          <div className="flex gap-2">
            {(["si", "no"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={sp.get("rev") === v}
                className={`chip ${sp.get("rev") === v ? "chip-activo" : ""}`}
                onClick={() => navegar((p) => (p.get("rev") === v ? p.delete("rev") : p.set("rev", v)))}>
                {v === "si" ? "revisadas" : "sin revisar"}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {activos > 0 && (
        <button type="button" className="boton-sec w-full"
          onClick={() => { setTexto(""); navegar((p) => { for (const k of [...p.keys()]) if (k !== "p" || !proyectos) p.delete(k); }); }}>
          Quitar filtros ({activos})
        </button>
      )}
    </div>
  );
}
