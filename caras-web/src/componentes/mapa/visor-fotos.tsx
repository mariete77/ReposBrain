"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const ZOOM_MIN = 1;
const ZOOM_MAX = 6;
const DOBLE_TOQUE_MS = 320;
const UMBRAL_SWIPE = 60;

type Punto = { x: number; y: number };

/**
 * Visor de fotos a pantalla completa de un sujeto: todas sus fotos, flechas o
 * swipe para pasar, rueda / pellizco / doble toque para ampliar y arrastre
 * cuando está ampliada. Se cierra con Esc, con el botón o tocando fuera.
 */
export function VisorFotos({
  sujeto,
  onCerrar,
}: {
  sujeto: { id: string; nombre: string; fotos: string[] };
  onCerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState(0);
  const [escala, setEscala] = useState(1);
  const [desp, setDesp] = useState<Punto>({ x: 0, y: 0 });

  const punteros = useRef(new Map<number, Punto>());
  const gesto = useRef<{
    modo: "ninguno" | "arrastre" | "pellizco";
    inicio: Punto;
    desp: Punto;
    escala: number;
    distancia: number;
    centro: Punto;
    movido: boolean;
  }>({ modo: "ninguno", inicio: { x: 0, y: 0 }, desp: { x: 0, y: 0 }, escala: 1, distancia: 0, centro: { x: 0, y: 0 }, movido: false });
  const ultimoToque = useRef<{ t: number; p: Punto } | null>(null);
  const ultimoPuntero = useRef<string>("mouse");

  const total = sujeto.fotos.length;
  const foto = sujeto.fotos[indice];

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  /** Zoom manteniendo quieto el punto (cx, cy) de la pantalla. */
  function zoomA(nueva: number, cx: number, cy: number) {
    const caja_ = caja.current;
    if (!caja_) return;
    const r = caja_.getBoundingClientRect();
    const objetivo = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, nueva));
    const s = escala;
    if (objetivo === ZOOM_MIN) {
      setEscala(1);
      setDesp({ x: 0, y: 0 });
      return;
    }
    const px = cx - (r.left + r.width / 2);
    const py = cy - (r.top + r.height / 2);
    const k = objetivo / s;
    setEscala(objetivo);
    setDesp({ x: px - k * (px - desp.x), y: py - k * (py - desp.y) });
  }

  // La rueda tiene que poder hacer preventDefault (React la escucha como pasiva).
  useEffect(() => {
    const caja_ = caja.current;
    if (!caja_) return;
    const alRodar = (e: WheelEvent) => {
      e.preventDefault();
      zoomA(escala * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY);
    };
    caja_.addEventListener("wheel", alRodar, { passive: false });
    return () => caja_.removeEventListener("wheel", alRodar);
  });

  function ir(nuevo: number) {
    if (!total) return;
    setIndice(((nuevo % total) + total) % total);
    setEscala(1);
    setDesp({ x: 0, y: 0 });
  }

  function alternarZoom(cx: number, cy: number) {
    if (escala > 1) {
      setEscala(1);
      setDesp({ x: 0, y: 0 });
    } else {
      zoomA(2.5, cx, cy);
    }
  }

  function alBajar(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    ultimoPuntero.current = e.pointerType;
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const puntos = [...punteros.current.values()];
    if (puntos.length === 1) {
      gesto.current = {
        modo: "arrastre",
        inicio: { x: e.clientX, y: e.clientY },
        desp: { ...desp },
        escala,
        distancia: 0,
        centro: { x: e.clientX, y: e.clientY },
        movido: false,
      };
    } else if (puntos.length === 2) {
      const [a, b] = puntos;
      gesto.current = {
        ...gesto.current,
        modo: "pellizco",
        distancia: Math.hypot(a.x - b.x, a.y - b.y),
        centro: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        desp: { ...desp },
        escala,
        movido: true,
      };
    }
  }

  function alMover(e: React.PointerEvent<HTMLDivElement>) {
    if (!punteros.current.has(e.pointerId)) return;
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const puntos = [...punteros.current.values()];
    const g = gesto.current;

    if (g.modo === "pellizco" && puntos.length >= 2) {
      const [a, b] = puntos;
      const distancia = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.distancia > 0) zoomA(g.escala * (distancia / g.distancia), g.centro.x, g.centro.y);
      return;
    }
    if (g.modo === "arrastre") {
      const dx = e.clientX - g.inicio.x;
      const dy = e.clientY - g.inicio.y;
      if (Math.hypot(dx, dy) > 6) g.movido = true;
      if (g.escala > 1) setDesp({ x: g.desp.x + dx, y: g.desp.y + dy });
    }
  }

  function alSoltar(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesto.current;
    const punto = punteros.current.get(e.pointerId) ?? { x: e.clientX, y: e.clientY };
    punteros.current.delete(e.pointerId);
    if (punteros.current.size > 0) {
      // Al levantar un dedo de dos, se sigue con el que queda.
      gesto.current = { ...g, modo: "arrastre", inicio: punto, desp: { ...desp }, escala };
      return;
    }
    gesto.current = { ...g, modo: "ninguno" };

    if (g.modo === "arrastre" && g.escala === 1) {
      const dx = punto.x - g.inicio.x;
      const dy = punto.y - g.inicio.y;
      if (Math.abs(dx) > UMBRAL_SWIPE && Math.abs(dy) < 90) {
        ir(indice + (dx < 0 ? 1 : -1));
        return;
      }
    }
    // Doble toque: en táctil no hay dblclick fiable.
    if (e.pointerType === "touch" && !g.movido) {
      const ahora = Date.now();
      const anterior = ultimoToque.current;
      if (anterior && ahora - anterior.t < DOBLE_TOQUE_MS && Math.hypot(punto.x - anterior.p.x, punto.y - anterior.p.y) < 40) {
        alternarZoom(punto.x, punto.y);
        ultimoToque.current = null;
        return;
      }
      ultimoToque.current = { t: ahora, p: punto };
    }
  }

  return (
    <dialog
      ref={dialogo}
      className="visor-mapa"
      aria-label={`Fotos de ${sujeto.nombre}`}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") ir(indice + 1);
        if (e.key === "ArrowLeft") ir(indice - 1);
      }}
    >
      <div className="visor-mapa-barra">
        <div className="min-w-0">
          <p className="manuscrita truncate text-2xl leading-tight">{sujeto.nombre}</p>
          <p className="text-xs text-suave">
            {total ? `${indice + 1} / ${total}` : "Sin fotos"} · {escala > 1 ? `${escala.toFixed(1)}×` : "doble toque para ampliar"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/sujetos/${sujeto.id}`} className="boton-sec min-h-11">
            Abrir ficha
          </Link>
          <button type="button" className="boton-sec min-h-11 min-w-11 px-3" onClick={onCerrar} aria-label="Cerrar el visor">
            ✕
          </button>
        </div>
      </div>

      <div
        ref={caja}
        className="visor-mapa-foto"
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onDoubleClick={(e) => {
          if (ultimoPuntero.current === "touch") return;
          e.preventDefault();
          alternarZoom(e.clientX, e.clientY);
        }}
      >
        {foto ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            key={foto}
            src={`/api/imagen/${foto}`}
            alt={`Foto ${indice + 1} de ${sujeto.nombre}`}
            draggable={false}
            className="visor-mapa-imagen"
            style={{ transform: `translate(${desp.x}px, ${desp.y}px) scale(${escala})` }}
          />
        ) : (
          <p className="text-sm text-suave">Este sujeto todavía no tiene fotos.</p>
        )}

        {total > 1 && (
          <>
            <button
              type="button"
              className="visor-mapa-flecha visor-mapa-flecha--antes"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => ir(indice - 1)}
              aria-label="Foto anterior"
            >
              ‹
            </button>
            <button
              type="button"
              className="visor-mapa-flecha visor-mapa-flecha--despues"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => ir(indice + 1)}
              aria-label="Foto siguiente"
            >
              ›
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
