"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { borrarProyecto, reanalizarProyecto } from "@/app/(app)/acciones";
import { FormProyecto } from "./form-proyecto";

export function AccionesProyecto({ proyecto }: { proyecto: { id: string; nombre: string; descripcion: string | null } }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="boton-sec" onClick={() => setEditando((v) => !v)}>Editar</button>
      <button className="boton-sec" disabled={pendiente}
        onClick={() => start(async () => { const r = await reanalizarProyecto(proyecto.id); setMsg(r.mensaje ?? null); router.refresh(); })}>
        Re-analizar todas
      </button>
      <button className="boton-peligro" disabled={pendiente}
        onClick={() => {
          if (confirm(`¿Borrar "${proyecto.nombre}" y TODAS sus fotos? No se puede deshacer.`)) start(() => borrarProyecto(proyecto.id));
        }}>
        Borrar
      </button>
      {msg && <span className="text-sm text-suave">{msg}</span>}
      {editando && (
        <div className="tarjeta w-full p-4 sm:w-80">
          <FormProyecto proyecto={proyecto} />
        </div>
      )}
    </div>
  );
}
