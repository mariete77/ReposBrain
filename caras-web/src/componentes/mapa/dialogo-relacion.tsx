"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { crearRelacion } from "@/app/(app)/acciones";
import { colorDeTipo } from "@/lib/mapa";
import type { TipoMapa } from "./tipos";

/**
 * Diálogo (<dialog> nativo) que se abre al arrastrar de un sujeto a otro:
 * el usuario elige tipo y nota y se crea la relación con la acción de siempre.
 * Si ya existía, aquí sale el mensaje y no se cierra.
 */
export function DialogoRelacion({
  par,
  nombres,
  tipos,
  onCerrar,
  onCreada,
}: {
  par: { a: string; b: string };
  nombres: Map<string, string>;
  tipos: TipoMapa[];
  onCerrar: () => void;
  onCreada: (datos: { id: string; tipoId: number; nota: string | null }) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [tipoId, setTipoId] = useState(String(tipos[0]?.id ?? ""));
  const [nota, setNota] = useState("");
  const [aviso, setAviso] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [pendiente, start] = useTransition();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  const a = nombres.get(par.a) ?? "Sujeto";
  const b = nombres.get(par.b) ?? "Sujeto";
  const tipo = tipos.find((t) => String(t.id) === tipoId);

  return (
    <dialog
      ref={dialogo}
      className="dialogo-mapa"
      aria-labelledby="titulo-nueva-relacion"
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <form
        className="tarjeta max-h-[86dvh] w-full space-y-4 overflow-y-auto p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tipo) return;
          start(async () => {
            const r = await crearRelacion(par.a, par.b, tipo.id, nota);
            if (r.ok && r.id) onCreada({ id: r.id, tipoId: tipo.id, nota: nota.trim() || null });
            else setAviso({ ok: false, mensaje: r.mensaje ?? "No se pudo crear la relación." });
          });
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="titulo-nueva-relacion" className="titulo-display text-xl">
              Nueva relación
            </h2>
            <p className="mt-1 text-sm text-suave">
              <span className="font-medium text-texto">{a}</span> y <span className="font-medium text-texto">{b}</span>
            </p>
          </div>
          <button type="button" className="boton-sec min-h-11 min-w-11 px-3" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>

        {tipos.length === 0 ? (
          <p className="text-sm text-suave">
            No hay tipos de relación activos. Actívalos o crea uno en{" "}
            <Link href="/rasgos" className="underline">
              Rasgos
            </Link>
            .
          </p>
        ) : (
          <>
            <div>
              <label className="etiqueta" htmlFor="relacion-tipo">
                Tipo de relación
              </label>
              <select
                id="relacion-tipo"
                className="campo min-h-11"
                value={tipoId}
                onChange={(e) => setTipoId(e.target.value)}
                autoFocus
              >
                {tipos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
              {tipo && (
                <p className="mt-2 flex items-center gap-2 text-xs text-suave">
                  <span
                    aria-hidden
                    className="inline-block h-1 w-8 rounded-full"
                    style={{ background: colorDeTipo(tipo.color) }}
                  />
                  Así se dibujará la línea en el mapa
                </p>
              )}
            </div>
            <div>
              <label className="etiqueta" htmlFor="relacion-nota">
                Nota (opcional)
              </label>
              <textarea
                id="relacion-nota"
                className="campo"
                rows={3}
                maxLength={1000}
                placeholder="p. ej. pareja desde 2019"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </div>
            {aviso && (
              <p className="text-sm text-peligro" role="alert">
                {aviso.mensaje}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button className="boton min-h-11" disabled={pendiente || !tipo}>
                {pendiente ? "Añadiendo…" : "Añadir relación"}
              </button>
              <button type="button" className="boton-sec min-h-11" onClick={onCerrar}>
                Cancelar
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}
