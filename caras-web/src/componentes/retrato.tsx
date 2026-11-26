/**
 * Retratos ilustrados en SVG (trazo fino). Sirven de decoración en el login y en
 * los estados vacíos: nunca se usan fotos reales fuera de la sesión.
 */
export type RasgosRetrato = {
  pelo?: "calvo" | "corto" | "largo" | "entradas" | "mono";
  barba?: "ninguna" | "corta" | "larga" | "bigote";
  gafas?: boolean;
  ojos?: string; // color CSS
  piel?: string; // color CSS de relleno suave
  peloColor?: string;
  pecas?: boolean;
  cicatriz?: boolean;
};

export function Retrato({ r, className, titulo }: { r: RasgosRetrato; className?: string; titulo?: string }) {
  const pelo = r.peloColor ?? "var(--trazo)";
  const piel = r.piel ?? "var(--piel)";
  return (
    <svg viewBox="0 0 120 140" className={className} role={titulo ? "img" : undefined} aria-hidden={titulo ? undefined : true}
      aria-label={titulo} fill="none" stroke="var(--trazo)" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {/* hombros y cuello */}
      <path d="M22 140c2-22 18-32 38-32s36 10 38 32" fill="var(--ropa)" />
      <path d="M50 96v14c0 4 4 7 10 7s10-3 10-7V96" fill={piel} />
      {/* pelo largo por detrás */}
      {r.pelo === "largo" && <path d="M30 58c-4 24-2 44 6 52 4-10 4-22 4-30M90 58c4 24 2 44-6 52-4-10-4-22-4-30" fill={pelo} stroke={pelo} />}
      {/* orejas y cara */}
      <ellipse cx="33" cy="64" rx="5" ry="8" fill={piel} />
      <ellipse cx="87" cy="64" rx="5" ry="8" fill={piel} />
      <path d="M34 52c0-18 11-30 26-30s26 12 26 30v14c0 20-12 34-26 34S34 86 34 66V52Z" fill={piel} />
      {/* pelo */}
      {r.pelo === "corto" && <path d="M33 54c-1-20 11-33 27-33s28 12 27 33c-6-8-14-13-27-13s-21 5-27 13Z" fill={pelo} stroke={pelo} />}
      {r.pelo === "mono" && <path d="M32 56c-2-22 10-35 28-35s30 13 28 35c-3-10-10-16-18-17-8 6-22 8-38 17Z" fill={pelo} stroke={pelo} />}
      {r.pelo === "largo" && <path d="M31 60c-2-24 10-39 29-39s31 15 29 39c-8-12-18-18-29-18S39 48 31 60Z" fill={pelo} stroke={pelo} />}
      {r.pelo === "entradas" && <path d="M34 50c0-6 2-12 6-17 4 4 9 6 13 6M86 50c0-6-2-12-6-17-4 4-9 6-13 6" stroke={pelo} strokeWidth={3} />}
      {r.pelo === "calvo" && <path d="M46 30c4-3 9-4 14-4" opacity={0.5} />}
      {/* cejas, ojos, nariz, boca */}
      <path d="M44 55c3-2 7-2 10 0M66 55c3-2 7-2 10 0" />
      <circle cx="49" cy="63" r="2.6" fill={r.ojos ?? "var(--trazo)"} stroke="none" />
      <circle cx="71" cy="63" r="2.6" fill={r.ojos ?? "var(--trazo)"} stroke="none" />
      <path d="M60 64v10c0 2-2 3-4 3" />
      {r.barba === "corta" && <path d="M36 70c2 18 12 30 24 30s22-12 24-30c-4 8-8 12-12 12-4-4-8-5-12-5s-8 1-12 5c-4 0-8-4-12-12Z" fill={pelo} stroke={pelo} opacity={0.85} />}
      {r.barba === "larga" && <path d="M35 68c0 26 10 46 25 46s25-20 25-46c-4 10-9 14-13 14-4-4-8-5-12-5s-8 1-12 5c-4 0-9-4-13-14Z" fill={pelo} stroke={pelo} opacity={0.85} />}
      {(r.barba === "bigote" || r.barba === "corta" || r.barba === "larga") && <path d="M50 82c4-3 7-3 10-1 3-2 6-2 10 1" stroke={pelo} strokeWidth={3} />}
      {(!r.barba || r.barba === "ninguna" || r.barba === "bigote") && <path d="M52 86c5 3 11 3 16 0" />}
      {r.gafas && (
        <g strokeWidth={1.8}>
          <rect x="40" y="56" width="17" height="13" rx="5" />
          <rect x="63" y="56" width="17" height="13" rx="5" />
          <path d="M57 61c2-1 4-1 6 0M40 60l-6-2M80 60l6-2" />
        </g>
      )}
      {r.pecas && (
        <g fill="var(--trazo)" stroke="none" opacity={0.45}>
          <circle cx="45" cy="73" r="0.9" /><circle cx="49" cy="75" r="0.9" /><circle cx="43" cy="77" r="0.9" />
          <circle cx="75" cy="73" r="0.9" /><circle cx="71" cy="75" r="0.9" /><circle cx="77" cy="77" r="0.9" />
        </g>
      )}
      {r.cicatriz && <path d="M74 44l6 10M75 47l2-1M77 50l2-1" stroke="var(--acento-2)" strokeWidth={1.4} />}
    </svg>
  );
}

/** Plantillas variadas para mosaicos decorativos. */
export const RETRATOS: { r: RasgosRetrato; etiquetas: string[] }[] = [
  { r: { pelo: "calvo", barba: "corta", gafas: true, ojos: "#4a78b5", peloColor: "#b9b4aa" }, etiquetas: ["calvo", "barba", "gafas"] },
  { r: { pelo: "largo", peloColor: "#7a4a2a", ojos: "#4f7f4c", pecas: true }, etiquetas: ["pelo largo", "ojos verdes", "pecas"] },
  { r: { pelo: "corto", barba: "bigote", peloColor: "#2b2724", cicatriz: true }, etiquetas: ["bigote", "cicatriz"] },
  { r: { pelo: "mono", peloColor: "#c9a24a", ojos: "#4a78b5" }, etiquetas: ["rubio", "ojos azules"] },
  { r: { pelo: "entradas", barba: "larga", peloColor: "#8a8378", gafas: true }, etiquetas: ["entradas", "barba larga"] },
  { r: { pelo: "corto", peloColor: "#a2482a", pecas: true, ojos: "#6b4a2b" }, etiquetas: ["pelirrojo", "pecas"] },
];
