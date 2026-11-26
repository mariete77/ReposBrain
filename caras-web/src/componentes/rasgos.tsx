"use client";

import { useActionState, useState, useTransition } from "react";
import { activarRasgo, crearRasgo, editarRasgo, reanalizarTodas } from "@/app/(app)/acciones";
import type { TipoRasgo } from "@/db/schema";
import { etiqueta } from "@/lib/rasgos";

const TIPOS: Record<TipoRasgo, string> = {
  opciones: "Un valor de una lista",
  si_no: "Sí / no",
  multiple: "Varios valores de una lista",
};

export function FormNuevoRasgo() {
  const [estado, enviar, pendiente] = useActionState(crearRasgo, null);
  const [tipo, setTipo] = useState<TipoRasgo>("opciones");
  return (
    <form action={enviar} className="space-y-3">
      <div>
        <label className="etiqueta" htmlFor="n-nombre">Nombre</label>
        <input id="n-nombre" name="nombre" required maxLength={60} className="campo" placeholder="p. ej. Forma de la cara" />
      </div>
      <div>
        <label className="etiqueta" htmlFor="n-tipo">Tipo</label>
        <select id="n-tipo" name="tipo" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoRasgo)}>
          {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {tipo !== "si_no" && (
        <div>
          <label className="etiqueta" htmlFor="n-opciones">Valores (separados por comas)</label>
          <textarea id="n-opciones" name="opciones" rows={2} className="campo" placeholder="ovalada, redonda, cuadrada, alargada" />
          {tipo === "opciones" && <p className="mt-1 text-xs text-suave">Se añade “no visible” automáticamente.</p>}
        </div>
      )}
      <div>
        <label className="etiqueta" htmlFor="n-ayuda">Indicación para la IA (opcional)</label>
        <input id="n-ayuda" name="ayuda" maxLength={300} className="campo" placeholder="Qué mirar exactamente" />
      </div>
      <button className="boton w-full" disabled={pendiente}>Crear rasgo</button>
      {estado?.mensaje && <p className={`text-sm ${estado.ok ? "text-acento" : "text-peligro"}`}>{estado.mensaje}</p>}
    </form>
  );
}

type Rasgo = { id: number; clave: string; nombre: string; tipo: TipoRasgo; opciones: string[]; ayuda: string | null; activo: boolean; orden: number };

export function FilaRasgo({ rasgo }: { rasgo: Rasgo }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, enviar, guardando] = useActionState(editarRasgo.bind(null, rasgo.id), null);
  const [pendiente, start] = useTransition();
  const valores = rasgo.tipo === "si_no" ? ["si", "no"] : rasgo.opciones;
  return (
    <li className={`tarjeta p-3 ${rasgo.activo ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{rasgo.nombre} {!rasgo.activo && <span className="text-xs text-suave">(desactivado)</span>}</p>
          <p className="truncate text-xs text-suave">{TIPOS[rasgo.tipo]} · {valores.map(etiqueta).join(", ")}</p>
        </div>
        <button className="boton-sec" onClick={() => setAbierto((v) => !v)}>{abierto ? "Cerrar" : "Editar"}</button>
        <button className="boton-sec" disabled={pendiente} onClick={() => start(() => activarRasgo(rasgo.id, !rasgo.activo))}>
          {rasgo.activo ? "Desactivar" : "Activar"}
        </button>
      </div>
      {abierto && (
        <form action={enviar} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="etiqueta">Nombre</label>
            <input name="nombre" defaultValue={rasgo.nombre} maxLength={60} className="campo" />
          </div>
          <div>
            <label className="etiqueta">Orden</label>
            <input name="orden" type="number" defaultValue={rasgo.orden} className="campo" />
          </div>
          {rasgo.tipo !== "si_no" && (
            <div className="sm:col-span-2">
              <label className="etiqueta">Valores (separados por comas)</label>
              <textarea name="opciones" rows={2} defaultValue={rasgo.opciones.join(", ")} className="campo" />
              <p className="mt-1 text-xs text-suave">Si quitas un valor, las fotos que lo tenían dejarán de salir en ese filtro.</p>
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="etiqueta">Indicación para la IA</label>
            <input name="ayuda" defaultValue={rasgo.ayuda ?? ""} maxLength={300} className="campo" />
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button className="boton" disabled={guardando}>Guardar</button>
            {estado?.mensaje && <span className={`text-sm ${estado.ok ? "text-acento" : "text-peligro"}`}>{estado.mensaje}</span>}
          </div>
        </form>
      )}
    </li>
  );
}

export function BotonReanalizarTodas() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      {msg && <span className="text-sm text-suave">{msg}</span>}
      <button className="boton-sec" disabled={pendiente}
        onClick={() => {
          if (confirm("Se volverán a analizar TODAS las fotos con los rasgos actuales (lo corregido a mano se respeta). ¿Seguir?"))
            start(async () => setMsg((await reanalizarTodas()).mensaje ?? null));
        }}>
        Re-analizar todas las fotos
      </button>
    </div>
  );
}
