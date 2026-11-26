"use client";

import { useActionState, useTransition } from "react";
import { borrarFoto, guardarFoto, reanalizar } from "@/app/(app)/acciones";
import type { RasgosFoto } from "@/db/schema";
import { etiqueta, NO_VISIBLE, valoresPermitidos, type DefRasgo } from "@/lib/rasgos";

type FotoForm = {
  id: string;
  nombre: string;
  descripcion: string | null;
  notas: string | null;
  revisada: boolean;
  rasgos: RasgosFoto;
};

function Confianza({ c, src }: { c?: number; src?: string }) {
  if (src === "manual") return <span className="text-xs text-acento">corregido</span>;
  if (c == null) return null;
  const pct = Math.round(c * 100);
  return <span className={`text-xs ${pct < 60 ? "text-peligro" : "text-suave"}`}>IA {pct} %</span>;
}

export function FormFoto({ foto, defs }: { foto: FotoForm; defs: DefRasgo[] }) {
  const [estado, enviar, guardando] = useActionState(guardarFoto.bind(null, foto.id), null);
  const [pendiente, start] = useTransition();

  return (
    <form action={enviar} className="tarjeta space-y-4 p-4">
      <div>
        <label className="etiqueta" htmlFor="nombre">Nombre</label>
        <input id="nombre" name="nombre" className="campo" defaultValue={foto.nombre} maxLength={120} />
      </div>

      <div className="space-y-3">
        {defs.map((d) => {
          const val = foto.rasgos[d.clave];
          const actual = val?.v;
          return (
            <div key={d.clave}>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-medium">{d.nombre}</span>
                <Confianza c={val?.c} src={val?.src} />
              </div>
              {d.tipo === "multiple" ? (
                <div className="flex flex-wrap gap-2">
                  {d.opciones.map((o) => (
                    <label key={o} className="chip cursor-pointer has-[:checked]:border-acento has-[:checked]:bg-acento has-[:checked]:text-acento-texto">
                      <input type="checkbox" name={`r.${d.clave}`} value={o} className="sr-only"
                        defaultChecked={Array.isArray(actual) && actual.includes(o)} />
                      {etiqueta(o)}
                    </label>
                  ))}
                </div>
              ) : (
                <select name={`r.${d.clave}`} className="campo" defaultValue={typeof actual === "string" ? actual : NO_VISIBLE}>
                  {valoresPermitidos(d).map((o) => <option key={o} value={o}>{etiqueta(o)}</option>)}
                </select>
              )}
            </div>
          );
        })}
      </div>

      <div>
        <label className="etiqueta" htmlFor="descripcion">Descripción</label>
        <textarea id="descripcion" name="descripcion" rows={2} maxLength={400} className="campo" defaultValue={foto.descripcion ?? ""} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="notas">Notas para clase</label>
        <textarea id="notas" name="notas" rows={3} maxLength={2000} className="campo" defaultValue={foto.notas ?? ""} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="revisada" defaultChecked={foto.revisada} /> Rasgos revisados
      </label>

      <div className="flex flex-wrap gap-2">
        <button className="boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="boton-sec" disabled={pendiente}
          onClick={() => start(async () => { await reanalizar([foto.id]); })}>
          Re-analizar con IA
        </button>
        <button type="button" className="boton-peligro ml-auto" disabled={pendiente}
          onClick={() => { if (confirm("¿Borrar esta foto? No se puede deshacer.")) start(() => borrarFoto(foto.id)); }}>
          Borrar
        </button>
      </div>
      <p className="text-xs text-suave">Lo que corrijas a mano se respeta al re-analizar.</p>
      {estado?.mensaje && <p className={`text-sm ${estado.ok ? "text-acento" : "text-peligro"}`}>{estado.mensaje}</p>}
    </form>
  );
}
