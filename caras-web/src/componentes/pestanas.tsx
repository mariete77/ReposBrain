import Link from "next/link";

/**
 * Pestañas Fotos / Sujetos / Mapa de un proyecto. Las dos primeras conservan
 * los filtros de la URL (lo único que cambia es `?ver=sujetos`); el mapa es
 * otra ruta y no lleva filtros.
 */
export function Pestanas({
  ruta,
  ver,
  query,
  nSujetos,
}: {
  ruta: string;
  ver: "fotos" | "sujetos" | "mapa";
  /** Query actual sin `ver` (p. ej. `r.gafas=graduadas&q=ana`). */
  query: string;
  nSujetos?: number;
}) {
  const href = (v: "fotos" | "sujetos" | "mapa") => {
    if (v === "mapa") return `${ruta}/mapa`;
    const p = new URLSearchParams(query);
    if (v === "sujetos") p.set("ver", "sujetos");
    else p.delete("ver");
    const s = p.toString();
    return s ? `${ruta}?${s}` : ruta;
  };
  const clase = (activo: boolean) =>
    `inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition ${
      activo ? "bg-acento text-acento-texto" : "text-suave hover:bg-chip hover:text-texto"
    }`;

  return (
    <nav aria-label="Vistas del proyecto" className="inline-flex gap-1 rounded-full border border-borde bg-superficie/70 p-1">
      <Link href={href("fotos")} aria-current={ver === "fotos" ? "page" : undefined} className={clase(ver === "fotos")}>
        Fotos
      </Link>
      <Link href={href("sujetos")} aria-current={ver === "sujetos" ? "page" : undefined} className={clase(ver === "sujetos")}>
        Sujetos
        {typeof nSujetos === "number" && nSujetos > 0 && <span className="text-xs opacity-70">{nSujetos}</span>}
      </Link>
      <Link href={href("mapa")} aria-current={ver === "mapa" ? "page" : undefined} className={clase(ver === "mapa")}>
        Mapa
      </Link>
    </nav>
  );
}
