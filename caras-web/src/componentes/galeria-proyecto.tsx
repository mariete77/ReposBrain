"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { asignarFotos, crearSujeto } from "@/app/(app)/acciones";
import type { DefRasgo } from "@/lib/rasgos";
import { RefrescoPendientes } from "./refresco-pendientes";
import { Retrato, RETRATOS } from "./retrato";
import { TarjetaFoto, type FotoTarjeta } from "./tarjeta-foto";

/**
 * Galería del proyecto con modo selección: el usuario marca fotos y las agrupa
 * en un sujeto (o las añade a uno que ya exista). Nunca se agrupa nada solo.
 */
export function GaleriaProyecto({
  fotos,
  defs,
  proyectoId,
  sujetos,
}: {
  fotos: FotoTarjeta[];
  defs: DefRasgo[];
  proyectoId: string;
  sujetos: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [seleccionando, setSeleccionando] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const enCurso = fotos.filter((f) => f.estado === "pendiente" || f.estado === "analizando").map((f) => f.id);

  function alternar(id: string) {
    setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  function salir() {
    setSeleccionando(false);
    setCreando(false);
    setNombre("");
    setMarcadas([]);
    setAviso(null);
  }

  if (!fotos.length) {
    return (
      <div className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="w-24 opacity-80"><Retrato r={RETRATOS[3].r} /></div>
        <p className="titulo-display text-xl">Ninguna foto tiene esos rasgos</p>
        <p className="max-w-sm text-sm text-suave">Prueba a quitar algún filtro o elegir varios valores del mismo rasgo.</p>
      </div>
    );
  }

  return (
    <>
      <RefrescoPendientes ids={enCurso} />
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        {aviso && <p className="mr-auto text-sm text-suave">{aviso}</p>}
        <button type="button" className="boton-sec min-h-11" aria-pressed={seleccionando}
          onClick={() => (seleccionando ? salir() : setSeleccionando(true))}>
          {seleccionando ? "Dejar de seleccionar" : "Seleccionar"}
        </button>
      </div>

      <ul className={`escalonado grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 ${seleccionando ? "pb-40" : ""}`}>
        {fotos.map((f) => {
          if (!seleccionando) {
            return (
              <li key={f.id}>
                <Link href={`/fotos/${f.id}`} className="group block">
                  <TarjetaFoto foto={f} defs={defs} />
                </Link>
              </li>
            );
          }
          const marcada = marcadas.includes(f.id);
          return (
            <li key={f.id}>
              <label className="group block cursor-pointer rounded-2xl has-[:checked]:ring-2 has-[:checked]:ring-acento has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento">
                <input type="checkbox" className="sr-only" checked={marcada} onChange={() => alternar(f.id)}
                  aria-label={`Seleccionar ${f.nombre}`} />
                <TarjetaFoto
                  foto={f}
                  defs={defs}
                  casilla={
                    <span aria-hidden
                      className={`absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-full border text-sm backdrop-blur transition ${marcada ? "border-acento bg-acento text-acento-texto" : "border-white/80 bg-black/40 text-transparent"}`}>
                      ✓
                    </span>
                  }
                />
              </label>
            </li>
          );
        })}
      </ul>

      {seleccionando && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-superficie/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {creando ? (
              <form
                className="flex w-full flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nombre.trim() || !marcadas.length) return;
                  start(async () => { await crearSujeto(proyectoId, nombre, marcadas); });
                }}
              >
                <label className="etiqueta mb-0 sr-only" htmlFor="nombre-sujeto">Nombre del sujeto</label>
                <input id="nombre-sujeto" className="campo min-h-11 flex-1 sm:max-w-xs" autoFocus required maxLength={120}
                  placeholder="Nombre del sujeto" value={nombre} onChange={(e) => setNombre(e.target.value)} />
                <button className="boton min-h-11" disabled={pendiente || !nombre.trim()}>
                  {pendiente ? "Creando…" : `Crear con ${marcadas.length} foto${marcadas.length === 1 ? "" : "s"}`}
                </button>
                <button type="button" className="boton-sec min-h-11" onClick={() => setCreando(false)}>Volver</button>
              </form>
            ) : (
              <>
                <p className="mr-auto text-sm">
                  <strong>{marcadas.length}</strong> foto{marcadas.length === 1 ? "" : "s"} seleccionada{marcadas.length === 1 ? "" : "s"}
                </p>
                <button type="button" className="boton min-h-11" disabled={pendiente || !marcadas.length}
                  onClick={() => setCreando(true)}>
                  Crear sujeto con {marcadas.length || 0} foto{marcadas.length === 1 ? "" : "s"}
                </button>
                <select
                  className="campo min-h-11 w-auto max-w-[15rem]"
                  aria-label="Añadir las fotos seleccionadas a un sujeto"
                  disabled={pendiente || !marcadas.length || !sujetos.length}
                  value=""
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) return;
                    start(async () => {
                      const r = await asignarFotos(id, marcadas);
                      setAviso(r.mensaje ?? null);
                      if (r.ok) setMarcadas([]);
                      router.refresh();
                    });
                  }}
                >
                  <option value="">{sujetos.length ? "Añadir a sujeto…" : "Aún no hay sujetos"}</option>
                  {sujetos.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
                <button type="button" className="boton-sec min-h-11" onClick={salir}>Cancelar</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
