"use client";

import { memo, useContext, useMemo, useRef, type MouseEvent } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ALTO_NODO, ANCHO_NODO, rotacion, semilla } from "@/lib/mapa";
import { CtxMapa } from "./contexto";
import type { NodoMapa } from "./tipos";
import { trazoRect } from "./trazo";

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

/**
 * Tarjeta de un sujeto: papel con borde dibujado a mano, su primera foto y el
 * nombre en manuscrita. El giro y el trazo salen de una semilla fija por
 * sujeto, así que no cambian entre renders.
 */
export const NodoSujeto = memo(function NodoSujeto({ id, data }: NodeProps<NodoMapa>) {
  const { foco, abrirFotos, irAFicha } = useContext(CtxMapa);
  const resaltado = foco === id;
  const apagado = Boolean(foco) && !resaltado;
  const marco = useMemo(() => trazoRect(ANCHO_NODO, ALTO_NODO, semilla(`${id}:marco`)), [id]);
  const giro = useMemo(() => rotacion(id), [id]);
  // Para que arrastrar la tarjeta no cuente como pulsación: si el dedo se movió, nada.
  const desde = useRef<{ x: number; y: number } | null>(null);
  const esToque = (e: MouseEvent) =>
    !desde.current || Math.hypot(e.clientX - desde.current.x, e.clientY - desde.current.y) < 8;
  const n = data.totalFotos;

  return (
    <div className="nodo-mapa" data-resaltado={resaltado || undefined} data-apagado={apagado || undefined}>
      <div className="nodo-mapa-hoja" style={{ transform: `rotate(${giro}deg)` }}>
        <svg
          className="nodo-mapa-marco"
          width={ANCHO_NODO}
          height={ALTO_NODO}
          viewBox={`0 0 ${ANCHO_NODO} ${ALTO_NODO}`}
          aria-hidden
        >
          {marco.map((t, i) => (
            <path
              key={i}
              d={t.d}
              fill="none"
              stroke={t.stroke}
              strokeWidth={resaltado ? 2.2 : t.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>

        <button
          type="button"
          className="nodo-mapa-foto"
          onPointerDown={(e) => {
            desde.current = { x: e.clientX, y: e.clientY };
          }}
          onClick={(e) => {
            if (esToque(e)) abrirFotos(id);
          }}
          title={n ? `Ver las ${n} foto${n === 1 ? "" : "s"} de ${data.nombre}` : "Este sujeto no tiene fotos"}
        >
          {data.fotoId ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={`/api/imagen/${data.fotoId}?t=m`} alt="" loading="lazy" decoding="async" draggable={false} />
          ) : (
            <span className="nodo-mapa-sin-foto" aria-hidden>
              {iniciales(data.nombre) || "?"}
            </span>
          )}
          {n > 0 && <span className="nodo-mapa-lupa" aria-hidden>⤢</span>}
        </button>

        <div className="nodo-mapa-pie">
          <button
            type="button"
            className="nodo-mapa-nombre manuscrita"
            onPointerDown={(e) => {
              desde.current = { x: e.clientX, y: e.clientY };
            }}
            onClick={(e) => {
              // En táctil no hay doble clic: un toque en el nombre abre la ficha.
              if (e.detail === 1 && window.matchMedia("(pointer: coarse)").matches && esToque(e)) irAFicha(id);
            }}
            onDoubleClick={(e) => {
              if (esToque(e)) irAFicha(id);
            }}
            title="Doble clic para abrir la ficha"
          >
            {data.nombre}
          </button>
          <span className="nodo-mapa-cuenta">
            {n === 0 ? "sin fotos" : `${n} foto${n === 1 ? "" : "s"}`}
          </span>
        </div>
      </div>

      {/* Asas para arrastrar una relación hasta otro sujeto (modo "loose"):
          cualquiera de las cuatro sirve de salida y de llegada. */}
      <Handle type="source" id="arriba" position={Position.Top} className="asa-mapa" />
      <Handle type="source" id="derecha" position={Position.Right} className="asa-mapa" />
      <Handle type="source" id="abajo" position={Position.Bottom} className="asa-mapa" />
      <Handle type="source" id="izquierda" position={Position.Left} className="asa-mapa" />
    </div>
  );
});
