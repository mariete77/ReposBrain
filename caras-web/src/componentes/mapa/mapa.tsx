"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type Connection,
  type EdgeTypes,
  type NodeChange,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { guardarPosicionSujeto } from "@/app/(app)/acciones";
import { ALTO_NODO, ANCHO_NODO, colorDeTipo, distribuir } from "@/lib/mapa";
import { AristaRelacion } from "./arista-relacion";
import { CtxMapa } from "./contexto";
import { DialogoRelacion } from "./dialogo-relacion";
import { NodoSujeto } from "./nodo-sujeto";
import { PanelArista } from "./panel-arista";
import type { AristaMapa, NodoMapa, RelacionMapa, SujetoMapa, TipoMapa } from "./tipos";
import { VisorFotos } from "./visor-fotos";

const tiposNodo = { sujeto: NodoSujeto } satisfies NodeTypes;
const tiposArista = { relacion: AristaRelacion } satisfies EdgeTypes;

/** Un nodo por sujeto, en la posición guardada o en la que le toque en la espiral. */
function crearNodos(sujetos: SujetoMapa[]): NodoMapa[] {
  const sitio = distribuir(sujetos.map((s) => ({ id: s.id, x: s.x, y: s.y })));
  return sujetos.map((s) => ({
    id: s.id,
    type: "sujeto",
    position: sitio.get(s.id) ?? { x: 0, y: 0 },
    data: { nombre: s.nombre, fotoId: s.fotos[0] ?? null, totalFotos: s.fotos.length },
  }));
}

/** De qué lado sale la línea de cada sujeto, según dónde estén los dos. */
function lados(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: "derecha", targetHandle: "izquierda" }
      : { sourceHandle: "izquierda", targetHandle: "derecha" };
  }
  return dy >= 0
    ? { sourceHandle: "abajo", targetHandle: "arriba" }
    : { sourceHandle: "arriba", targetHandle: "abajo" };
}

function suscribirPequena(alCambiar: () => void) {
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", alCambiar);
  return () => mq.removeEventListener("change", alCambiar);
}

const leerPequena = () => window.matchMedia("(max-width: 639px)").matches;

function suscribirPantallaCompleta(alCambiar: () => void) {
  document.addEventListener("fullscreenchange", alCambiar);
  return () => document.removeEventListener("fullscreenchange", alCambiar);
}

const leerPantallaCompleta = () => Boolean(document.fullscreenElement);

export function MapaProyecto(props: {
  proyectoId: string;
  proyecto: string;
  sujetos: SujetoMapa[];
  relaciones: RelacionMapa[];
  tipos: TipoMapa[];
  foco: string | null;
}) {
  return (
    <ReactFlowProvider>
      <Lienzo {...props} />
    </ReactFlowProvider>
  );
}

function Lienzo({
  proyectoId,
  proyecto,
  sujetos,
  relaciones: relacionesIniciales,
  tipos,
  foco: focoInicial,
}: {
  proyectoId: string;
  proyecto: string;
  sujetos: SujetoMapa[];
  relaciones: RelacionMapa[];
  tipos: TipoMapa[];
  foco: string | null;
}) {
  const router = useRouter();
  const caja = useRef<HTMLDivElement>(null);
  const [nodos, setNodos] = useState<NodoMapa[]>(() => crearNodos(sujetos));
  const alCambiarNodos = useCallback(
    (cambios: NodeChange<NodoMapa>[]) => setNodos((previos) => applyNodeChanges(cambios, previos)),
    [],
  );
  const [relaciones, setRelaciones] = useState<RelacionMapa[]>(relacionesIniciales);
  const [ocultos, setOcultos] = useState<ReadonlySet<number>>(new Set());
  const [conexion, setConexion] = useState<{ a: string; b: string } | null>(null);
  const [aristaSel, setAristaSel] = useState<string | null>(null);
  const [visor, setVisor] = useState<string | null>(null);
  const [foco, setFoco] = useState<string | null>(focoInicial);
  // null = automático: visible en escritorio, oculto en el móvil (tapa las tarjetas).
  const [miniMapaElegido, setMiniMapa] = useState<boolean | null>(null);
  const [falsoCompleto, setFalsoCompleto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const enCompleto = useSyncExternalStore(suscribirPantallaCompleta, leerPantallaCompleta, () => false);
  // En el móvil el minimapa se hace pequeño para no tapar las tarjetas.
  const pantallaPequena = useSyncExternalStore(suscribirPequena, leerPequena, () => false);
  const miniMapa = miniMapaElegido ?? !pantallaPequena;
  const { fitView, getViewport } = useReactFlow();
  const nodosListos = useNodesInitialized();

  const porId = useMemo(() => new Map(sujetos.map((s) => [s.id, s])), [sujetos]);
  const nombres = useMemo(() => new Map(sujetos.map((s) => [s.id, s.nombre])), [sujetos]);

  // Sin tipos de relación no se pueden crear aristas: solo los activos salen en el diálogo.
  const tiposActivos = useMemo(() => tipos.filter((t) => t.activo), [tipos]);

  // Leyenda: solo los tipos que de verdad se usan en este proyecto, con su cuenta.
  const leyenda = useMemo(() => {
    const cuenta = new Map<number, number>();
    for (const r of relaciones) cuenta.set(r.tipoId, (cuenta.get(r.tipoId) ?? 0) + 1);
    return tipos.filter((t) => cuenta.has(t.id)).map((t) => ({ ...t, n: cuenta.get(t.id) ?? 0 }));
  }, [relaciones, tipos]);

  const aristas = useMemo<AristaMapa[]>(() => {
    const sitio = new Map(nodos.map((n) => [n.id, n.position]));
    return relaciones
      .filter((r) => !ocultos.has(r.tipoId) && sitio.has(r.a) && sitio.has(r.b))
      .map((r) => {
        const a = sitio.get(r.a)!;
        const b = sitio.get(r.b)!;
        const { sourceHandle, targetHandle } = lados(
          { x: a.x + ANCHO_NODO / 2, y: a.y + ALTO_NODO / 2 },
          { x: b.x + ANCHO_NODO / 2, y: b.y + ALTO_NODO / 2 },
        );
        return {
          id: r.id,
          type: "relacion" as const,
          source: r.a,
          target: r.b,
          sourceHandle,
          targetHandle,
          data: { tipo: r.tipo, nota: r.nota, color: colorDeTipo(r.color) },
        };
      });
  }, [relaciones, nodos, ocultos]);

  const arista = aristaSel ? relaciones.find((r) => r.id === aristaSel) : undefined;

  /* ── Alto disponible: el lienzo llena la ventana menos la cabecera ── */
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    if (falsoCompleto) {
      el.style.removeProperty("height");
      return;
    }
    const ajustar = () => {
      if (document.fullscreenElement === el) {
        el.style.removeProperty("height");
        return;
      }
      const arriba = el.getBoundingClientRect().top;
      // Hueco para el relleno inferior de <main> (24 px en móvil, 32 px desde sm):
      // así la página no saca barra de scroll vertical.
      const relleno = window.matchMedia("(min-width: 640px)").matches ? 32 : 24;
      el.style.height = `${Math.max(340, Math.round(window.innerHeight - arriba - relleno))}px`;
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    window.addEventListener("orientationchange", ajustar);
    document.addEventListener("fullscreenchange", ajustar);
    return () => {
      window.removeEventListener("resize", ajustar);
      window.removeEventListener("orientationchange", ajustar);
      document.removeEventListener("fullscreenchange", ajustar);
    };
  }, [falsoCompleto]);

  // Encuadre inicial. No basta con el prop `fitView`: si los nodos se miden
  // antes de que el zoom esté montado, React Flow descarta el encuadre. Aquí se
  // lanza cuando los nodos ya están medidos y el lienzo tiene su alto (si el
  // usuario todavía no ha movido la vista).
  useEffect(() => {
    if (!nodosListos || foco) return;
    let intentos = 0;
    let raf = 0;
    const probar = () => {
      const v = getViewport();
      if (v.x !== 0 || v.y !== 0 || v.zoom !== 1) return;
      void fitView({ padding: 0.2, maxZoom: 1.1, duration: 0 });
      // Si el lienzo todavía no tenía tamaño, se reintenta un par de fotogramas.
      if (++intentos < 4) raf = requestAnimationFrame(probar);
    };
    raf = requestAnimationFrame(probar);
    return () => cancelAnimationFrame(raf);
  }, [nodosListos, foco, fitView, getViewport]);

  const abrirFotos = useCallback((id: string) => setVisor(id), []);
  const irAFicha = useCallback((id: string) => router.push(`/sujetos/${id}`), [router]);
  const abrirArista = useCallback((id: string) => {
    setAristaSel(id);
    setConexion(null);
  }, []);
  const ctx = useMemo(
    () => ({ foco, abrirFotos, irAFicha, abrirArista, aristaAbierta: aristaSel }),
    [foco, abrirFotos, irAFicha, abrirArista, aristaSel],
  );

  async function alternarPantallaCompleta() {
    const el = caja.current;
    if (!el) return;
    if (falsoCompleto) {
      setFalsoCompleto(false);
      return;
    }
    if (document.fullscreenElement === el) {
      await document.exitFullscreen();
      return;
    }
    if (typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Algunos navegadores lo prohíben (iframe, permisos): se usa el modo fijo.
      }
    }
    setFalsoCompleto(true);
  }

  const alConectar = (c: Connection) => {
    if (!c.source || !c.target || c.source === c.target) return;
    setAristaSel(null);
    setAviso(null);
    setConexion({ a: c.source, b: c.target });
  };

  return (
    <div ref={caja} className={`Mapa ${falsoCompleto ? "Mapa--fija" : ""}`}>
      <div className="Mapa-barra">
        <ul
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
          aria-label="Tipos de relación en el mapa"
        >
          {leyenda.map((t) => {
            const visible = !ocultos.has(t.id);
            return (
              <li key={t.id}>
                <button
                  type="button"
                  className="chip min-h-11"
                  aria-pressed={visible}
                  data-oculto={!visible || undefined}
                  style={{ "--color-tipo": colorDeTipo(t.color) } as CSSProperties}
                  onClick={() =>
                    setOcultos((prev) => {
                      const nuevo = new Set(prev);
                      if (nuevo.has(t.id)) nuevo.delete(t.id);
                      else nuevo.add(t.id);
                      return nuevo;
                    })
                  }
                  title={visible ? `Ocultar las líneas de ${t.nombre}` : `Mostrar las líneas de ${t.nombre}`}
                >
                  <span aria-hidden className="Mapa-punto" />
                  <span className="max-w-40 truncate">{t.nombre}</span>
                  <span className="text-xs opacity-70">{t.n}</span>
                </button>
              </li>
            );
          })}
          {leyenda.length === 0 && (
            <li className="text-sm text-suave">
              Sin relaciones todavía: arrastra de un punto del borde de una tarjeta hasta otro sujeto.
            </li>
          )}
        </ul>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className="boton-sec min-h-11 min-w-11 px-3"
            aria-pressed={miniMapa}
            onClick={() => setMiniMapa(!miniMapa)}
            title="Mostrar u ocultar el minimapa"
            aria-label={`${miniMapa ? "Ocultar" : "Mostrar"} el minimapa`}
          >
            <span aria-hidden>▣</span>
            <span className="hidden sm:inline">{miniMapa ? "Ocultar minimapa" : "Minimapa"}</span>
          </button>
          <button
            type="button"
            className="boton-sec min-h-11 min-w-11 px-3"
            onClick={alternarPantallaCompleta}
            title="Pantalla completa"
            aria-label={enCompleto || falsoCompleto ? "Salir de pantalla completa" : "Pantalla completa"}
          >
            <span aria-hidden>⛶</span>
            <span className="hidden sm:inline">
              {enCompleto || falsoCompleto ? "Salir de pantalla completa" : "Pantalla completa"}
            </span>
          </button>
        </div>
        {aviso && (
          <p className="w-full text-sm text-suave" role="status">
            {aviso}
          </p>
        )}
      </div>

      <div className="Mapa-lienzo">
        <CtxMapa.Provider value={ctx}>
          <ReactFlow
            nodes={nodos}
            edges={aristas}
            nodeTypes={tiposNodo}
            edgeTypes={tiposArista}
            onNodesChange={alCambiarNodos}
            connectionMode={ConnectionMode.Loose}
            connectionRadius={44}
            onConnect={alConectar}
            isValidConnection={(c) => Boolean(c.source && c.target && c.source !== c.target)}
            onNodeDragStop={(_, n) => {
              void guardarPosicionSujeto(n.id, n.position.x, n.position.y);
            }}
            onEdgeClick={(_, a) => abrirArista(a.id)}
            onPaneClick={() => {
              setAristaSel(null);
              setFoco(null);
            }}
            onInit={(instancia) => {
              // El ?foco= manda: centra ese sujeto; si no, encuadra todo.
              const nodo = foco ? instancia.getNode(foco) : undefined;
              requestAnimationFrame(() => {
                if (nodo) {
                  void instancia.setCenter(nodo.position.x + ANCHO_NODO / 2, nodo.position.y + ALTO_NODO / 2, {
                    zoom: 1.15,
                    duration: 600,
                  });
                } else if (!foco) {
                  void instancia.fitView({ padding: 0.2, maxZoom: 1.1, duration: 0 });
                }
              });
            }}
            minZoom={0.2}
            maxZoom={2.5}
            deleteKeyCode={null}
            connectionLineStyle={{ stroke: "var(--acento)", strokeWidth: 2, strokeDasharray: "7 7" }}
            aria-label={`Mapa de relaciones de ${proyecto}`}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} color="var(--mapa-punto)" />
            {!arista && <Controls showInteractive={false} position="bottom-left" />}
            {miniMapa && !arista && (
              <MiniMap
                style={{ width: pantallaPequena ? 96 : 132, height: pantallaPequena ? 64 : 92 }}
                pannable
                zoomable
                nodeColor="var(--suave)"
                nodeStrokeColor="var(--superficie)"
                nodeStrokeWidth={2}
                bgColor="var(--fondo-2)"
                maskColor="var(--mapa-mascara)"
                ariaLabel="Minimapa del proyecto"
              />
            )}
          </ReactFlow>
        </CtxMapa.Provider>

        {arista && (
          <PanelArista
            key={arista.id}
            relacion={arista}
            nombres={nombres}
            onCerrar={() => setAristaSel(null)}
            onNota={(id, nota) =>
              setRelaciones((prev) => prev.map((r) => (r.id === id ? { ...r, nota } : r)))
            }
            onQuitada={(id) => {
              setRelaciones((prev) => prev.filter((r) => r.id !== id));
              setAristaSel(null);
              setAviso("Relación quitada.");
            }}
          />
        )}
      </div>

      <p className="Mapa-ayuda">
        Arrastra las tarjetas para colocarlas · del borde de una tarjeta a otro sujeto para crear una relación ·
        pulsa una línea para cambiarla ·{" "}
        <Link href={`/proyectos/${proyectoId}?ver=sujetos`} className="underline">
          ver los sujetos
        </Link>
      </p>

      {conexion && (
        <DialogoRelacion
          par={conexion}
          nombres={nombres}
          tipos={tiposActivos}
          onCerrar={() => setConexion(null)}
          onCreada={({ id, tipoId, nota }) => {
            const tipo = tipos.find((t) => t.id === tipoId);
            setRelaciones((prev) => [
              ...prev,
              {
                id,
                a: conexion.a,
                b: conexion.b,
                tipoId,
                tipo: tipo?.nombre ?? "",
                tipoActivo: true,
                nota,
                color: tipo?.color ?? 0,
              },
            ]);
            setConexion(null);
            setAviso("Relación añadida.");
          }}
        />
      )}

      {visor && porId.has(visor) && (
        <VisorFotos
          sujeto={{ id: visor, nombre: porId.get(visor)!.nombre, fotos: porId.get(visor)!.fotos }}
          onCerrar={() => setVisor(null)}
        />
      )}
    </div>
  );
}
