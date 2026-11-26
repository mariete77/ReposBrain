"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { etiqueta, type DefRasgo } from "@/lib/rasgos";

/** Fila de filtros aplicados, cada uno con su ✕ para quitarlo. */
export function FiltrosActivos({ defs }: { defs: DefRasgo[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();
  const [, start] = useTransition();
  const nombres = new Map(defs.map((d) => [d.clave, d.nombre]));

  const chips: { clave: string; valor?: string; texto: string }[] = [];
  const q = sp.get("q");
  if (q) chips.push({ clave: "q", texto: `“${q}”` });
  for (const [k, v] of sp.entries()) {
    if (!k.startsWith("r.")) continue;
    const c = k.slice(2);
    for (const val of v.split(",").filter(Boolean)) chips.push({ clave: k, valor: val, texto: `${nombres.get(c) ?? c}: ${etiqueta(val)}` });
  }
  const rev = sp.get("rev");
  if (rev) chips.push({ clave: "rev", texto: rev === "si" ? "Revisadas" : "Sin revisar" });
  if (!chips.length) return null;

  function quitar(clave: string, valor?: string) {
    const p = new URLSearchParams(sp.toString());
    if (valor) {
      const resto = (p.get(clave) ?? "").split(",").filter((x) => x && x !== valor);
      if (resto.length) p.set(clave, resto.join(","));
      else p.delete(clave);
    } else p.delete(clave);
    start(() => router.replace(`${ruta}?${p.toString()}`, { scroll: false }));
  }

  return (
    <ul className="mb-4 flex flex-wrap gap-2" aria-label="Filtros aplicados">
      {chips.map((c) => (
        <li key={c.clave + (c.valor ?? "")}>
          <button type="button" onClick={() => quitar(c.clave, c.valor)}
            className="inline-flex items-center gap-2 rounded-full border border-acento/40 bg-acento/10 py-1 pl-3 pr-2 text-sm text-texto transition hover:bg-acento/20">
            {c.texto}
            <span aria-hidden className="grid size-5 place-items-center rounded-full bg-acento/20 text-xs">✕</span>
            <span className="sr-only">Quitar filtro</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
