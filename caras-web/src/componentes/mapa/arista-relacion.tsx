"use client";

import { memo, useContext, useMemo } from "react";
import { EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";
import { semilla } from "@/lib/mapa";
import { CtxMapa } from "./contexto";
import type { AristaMapa } from "./tipos";
import { trazoLinea } from "./trazo";

/**
 * Arista entre dos sujetos: línea dibujada a mano, sin punta de flecha (la
 * relación no es dirigida) y con el nombre del tipo en manuscrita sobre una
 * píldora. El trazo usa la misma semilla siempre, así que no tiembla.
 */
export const AristaRelacion = memo(function AristaRelacion({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  selected,
}: EdgeProps<AristaMapa>) {
  const { abrirArista, aristaAbierta } = useContext(CtxMapa);
  const datos = data ?? { tipo: "", nota: null, color: "var(--acento)" };
  const abierta = aristaAbierta === id || Boolean(selected);
  const grosor = abierta ? 2.6 : 2;
  const trazos = useMemo(
    () => trazoLinea([[sourceX, sourceY], [targetX, targetY]], semilla(`${id}:trazo`), { strokeWidth: grosor }),
    [sourceX, sourceY, targetX, targetY, id, grosor],
  );
  const mx = (sourceX + targetX) / 2;
  const my = (sourceY + targetY) / 2;
  const recta = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;

  return (
    <>
      <g style={{ color: datos.color }}>
        {trazos.map((t, i) => (
          <path
            key={i}
            d={t.d}
            fill="none"
            stroke="currentColor"
            strokeWidth={t.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={abierta ? 1 : 0.85}
          />
        ))}
      </g>
      {/* Zona de pulsación ancha e invisible: en móvil una línea de 2 px no se acierta. */}
      <path
        d={recta}
        fill="none"
        stroke="transparent"
        strokeWidth={28}
        style={{ pointerEvents: "stroke", cursor: "pointer" }}
        onClick={(e) => {
          e.stopPropagation();
          abrirArista(id);
        }}
      />

      <EdgeLabelRenderer>
        <button
          type="button"
          className="arista-mapa-etiqueta manuscrita nodrag nopan"
          style={{
            transform: `translate(-50%, -50%) translate(${mx}px, ${my}px)`,
            color: datos.color,
            borderColor: datos.color,
          }}
          data-abierta={abierta || undefined}
          onClick={(e) => {
            e.stopPropagation();
            abrirArista(id);
          }}
          title={datos.nota ? `${datos.tipo}: ${datos.nota}` : datos.tipo}
          aria-label={`Relación ${datos.tipo}${datos.nota ? `: ${datos.nota}` : ""}. Abrir para editarla.`}
        >
          {datos.tipo}
        </button>
      </EdgeLabelRenderer>
    </>
  );
});
