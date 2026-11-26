"use client";

import { useActionState } from "react";
import { crearProyecto, editarProyecto } from "@/app/(app)/acciones";

export function FormProyecto({ proyecto }: { proyecto?: { id: string; nombre: string; descripcion: string | null } }) {
  const accion = proyecto ? editarProyecto.bind(null, proyecto.id) : crearProyecto;
  const [estado, enviar, pendiente] = useActionState(accion, null);
  return (
    <form action={enviar} className="space-y-3">
      <div>
        <label className="etiqueta" htmlFor="nombre">Nombre</label>
        <input id="nombre" name="nombre" required maxLength={120} className="campo" defaultValue={proyecto?.nombre}
          placeholder="p. ej. Anatomía – grupo A" />
      </div>
      <div>
        <label className="etiqueta" htmlFor="descripcion">Descripción (opcional)</label>
        <textarea id="descripcion" name="descripcion" rows={2} maxLength={500} className="campo" defaultValue={proyecto?.descripcion ?? ""} />
      </div>
      <button className="boton w-full" disabled={pendiente}>{proyecto ? "Guardar" : "Crear proyecto"}</button>
      {estado?.mensaje && <p className={`text-sm ${estado.ok ? "text-suave" : "text-peligro"}`}>{estado.mensaje}</p>}
    </form>
  );
}
