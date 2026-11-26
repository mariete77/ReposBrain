"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Cajón lateral para móvil: <dialog> modal con dos paradas de scroll-snap
 * (abierto/cerrado), de modo que se puede cerrar deslizando, tocando fuera,
 * con el botón o con Escape.
 */
export function Cajon({ etiquetaBoton, titulo, children }: { etiquetaBoton: ReactNode; titulo: string; children: ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const d = dialogo.current!, s = scroller.current!, h = hoja.current!;
    const umbral = 1 / window.innerWidth;
    const obs = new IntersectionObserver(
      (entradas) => {
        const e = entradas.at(-1)!;
        if (e.intersectionRatio < umbral && d.open) {
          d.close();
          boton.current?.setAttribute("aria-expanded", "false");
        }
        if (e.intersectionRatio === 1) boton.current?.setAttribute("aria-expanded", "true");
      },
      { root: d, threshold: [umbral, 1] },
    );
    obs.observe(h);

    const sinTimeline = !CSS.supports("animation-timeline: scroll()");
    const alDesplazar = () => d.style.setProperty("--cajon-fondo", String(1 - s.scrollLeft / h.offsetWidth));
    if (sinTimeline) s.addEventListener("scroll", alDesplazar);
    return () => {
      obs.disconnect();
      if (sinTimeline) s.removeEventListener("scroll", alDesplazar);
    };
  }, []);

  async function abrir() {
    const d = dialogo.current!, s = scroller.current!;
    d.showModal();
    if (!CSS.supports("scroll-initial-target", "nearest")) {
      s.scrollTo({ left: s.offsetWidth, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    s.scrollTo({ left: 0, behavior: "auto" });
  }

  function cerrar() {
    const s = scroller.current!;
    s.scrollTo({ left: s.offsetWidth, behavior: "auto" });
  }

  return (
    <>
      <button ref={boton} type="button" className="boton-sec" aria-expanded="false" aria-controls="cajon" onClick={abrir}>
        {etiquetaBoton}
      </button>
      <dialog
        ref={dialogo}
        id="cajon"
        className="Cajon"
        aria-label={titulo}
        onClick={(e) => { if (!hoja.current?.contains(e.target as Node)) cerrar(); }}
        onCancel={(e) => { if (e.cancelable) { e.preventDefault(); cerrar(); } }}
      >
        <div ref={scroller} className="Cajon-scroller">
          <div ref={hoja} className="Cajon-hoja p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="titulo-display text-xl">{titulo}</h2>
              <button type="button" autoFocus className="boton-sec px-3" onClick={cerrar} aria-label="Cerrar filtros">✕</button>
            </div>
            {children}
          </div>
        </div>
      </dialog>
    </>
  );
}
