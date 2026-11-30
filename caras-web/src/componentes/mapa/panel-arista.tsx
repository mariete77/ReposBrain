"use client";

import { useState, useTransition } from "react";
import { borrarRelacion, editarNotaRelacion } from "@/app/(app)/acciones";
import { colorDeTipo } from "@/lib/mapa";
import type { RelacionMapa } from "./tipos";

/**
 * Panel de una arista: tipo, nota editable y quitar. Se abre al pulsar la
 * línea o la píldora del tipo. Las relaciones no son dirigidas, así que los
 * dos sujetos se nombran de igual a igual.
 */
export function PanelArista({
  relacion,
  nombres,
  onCerrar,
  onNota,
  onQuitada,
}: {
  relacion: RelacionMapa;
  nombres: Map<string, string>;
  onCerrar: () => void;
  onNota: (id: string, nota: string | null) => void;
  onQuitada: (id: string) => void;
}) {
  const [nota, setNota] = useState(relacion.nota ?? "");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, start] = useTransition();
  const a = nombres.get(relacion.a) ?? "Sujeto";
  const b = nombres.get(relacion.b) ?? "Sujeto";

  return (
    <section className="tarjeta PanelArista" aria-labelledby={`arista-${relacion.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-suave">Relación</p>
          <h2 id={`arista-${relacion.id}`} className="flex min-w-0 items-center gap-2 font-medium">
            <span aria-hidden className="inline-block h-1 w-6 shrink-0 rounded-full" style={{ background: colorDeTipo(relacion.color) }} />
            <span className="truncate">{relacion.tipo}</span>
          </h2>
          <p className="mt-1 text-sm break-words text-suave">
            {a} — {b}
            {!relacion.tipoActivo && <span className="ml-1 text-xs">(tipo desactivado)</span>}
          </p>
        </div>
        <button type="button" className="boton-sec min-h-11 min-w-11 shrink-0 px-3" onClick={onCerrar} aria-label="Cerrar el panel">
          ✕
        </button>
      </div>

      <label className="etiqueta mt-4" htmlFor={`nota-${relacion.id}`}>
        Nota (opcional)
      </label>
      <textarea
        id={`nota-${relacion.id}`}
        className="campo"
        rows={2}
        maxLength={1000}
        value={nota}
        placeholder="p. ej. comparten piso desde 2021"
        onChange={(e) => setNota(e.target.value)}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="boton min-h-11"
          disabled={pendiente || nota === (relacion.nota ?? "")}
          onClick={() =>
            start(async () => {
              const fd = new FormData();
              fd.set("nota", nota);
              const r = await editarNotaRelacion(relacion.id, null, fd);
              setMensaje({ ok: r.ok, texto: r.mensaje ?? (r.ok ? "Nota guardada." : "No se pudo guardar.") });
              if (r.ok) onNota(relacion.id, nota.trim() || null);
            })
          }
        >
          {pendiente ? "Guardando…" : "Guardar nota"}
        </button>
        <button
          type="button"
          className="boton-peligro min-h-11"
          disabled={pendiente}
          onClick={() => {
            if (!confirm(`¿Quitar la relación "${relacion.tipo}" entre ${a} y ${b}?`)) return;
            start(async () => {
              const r = await borrarRelacion(relacion.id);
              if (r.ok) onQuitada(relacion.id);
              else setMensaje({ ok: false, texto: r.mensaje ?? "No se pudo quitar." });
            });
          }}
        >
          Quitar relación
        </button>
      </div>
      {mensaje && (
        <p className={`mt-2 text-sm ${mensaje.ok ? "text-suave" : "text-peligro"}`} role="status">
          {mensaje.texto}
        </p>
      )}
    </section>
  );
}
