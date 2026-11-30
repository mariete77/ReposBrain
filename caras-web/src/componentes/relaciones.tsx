"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import {
  activarTipoRelacion,
  borrarRelacion,
  crearRelacion,
  crearTipoRelacion,
  editarNotaRelacion,
  renombrarTipoRelacion,
} from "@/app/(app)/acciones";
import { Retrato, RETRATOS } from "./retrato";

/* ─────────────── Relacionados de un sujeto ─────────────── */

export type RelacionDeGrupo = {
  id: string;
  nota: string | null;
  otro: { id: string; nombre: string; fotoId: string | null };
};

/** Relaciones agrupadas por tipo, ya ordenadas en el servidor. */
export type GrupoRelaciones = {
  tipoId: number;
  tipo: string;
  activo: boolean;
  relaciones: RelacionDeGrupo[];
};

type Opcion = { id: string; nombre: string };

/** Miniatura redonda: la primera foto del sujeto o un retrato si no tiene. */
function Miniatura({ fotoId }: { fotoId: string | null }) {
  if (!fotoId) {
    return (
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-chip" aria-hidden>
        <Retrato r={RETRATOS[1].r} className="w-9" />
      </span>
    );
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={`/api/imagen/${fotoId}?t=m`}
      alt=""
      loading="lazy"
      decoding="async"
      className="size-11 shrink-0 rounded-full bg-chip object-cover object-top"
    />
  );
}

function FilaRelacion({ relacion }: { relacion: RelacionDeGrupo }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [estado, enviar, guardando] = useActionState(editarNotaRelacion.bind(null, relacion.id), null);
  const [pendiente, start] = useTransition();

  return (
    <li className="py-2">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Miniatura fotoId={relacion.otro.fotoId} />
          <div className="min-w-0 flex-1">
            <Link href={`/sujetos/${relacion.otro.id}`} className="font-medium break-words hover:underline">
              {relacion.otro.nombre}
            </Link>
            {relacion.nota && !editando && <p className="text-xs break-words text-suave">{relacion.nota}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
          <button
            type="button"
            className="boton-sec min-h-11 px-3"
            aria-expanded={editando}
            onClick={() => setEditando((v) => !v)}
          >
            {editando ? "Cerrar" : relacion.nota ? "Cambiar nota" : "Nota"}
          </button>
          <button
            type="button"
            className="boton-peligro min-h-11 px-3"
            disabled={pendiente}
            onClick={() => {
              if (confirm(`¿Quitar la relación con "${relacion.otro.nombre}"?`)) {
                start(async () => {
                  await borrarRelacion(relacion.id);
                  router.refresh();
                });
              }
            }}
          >
            Quitar
          </button>
        </div>
      </div>
      {editando && (
        <form action={enviar} className="mt-2 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label className="etiqueta" htmlFor={`nota-${relacion.id}`}>
              Nota de la relación (opcional)
            </label>
            <input
              id={`nota-${relacion.id}`}
              name="nota"
              maxLength={1000}
              defaultValue={relacion.nota ?? ""}
              className="campo min-h-11"
              placeholder="p. ej. comparten piso desde 2021"
            />
          </div>
          <button className="boton min-h-11" disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar nota"}
          </button>
          {estado?.mensaje && (
            <p className={`w-full text-sm ${estado.ok ? "text-suave" : "text-peligro"}`}>{estado.mensaje}</p>
          )}
        </form>
      )}
    </li>
  );
}

export function Relacionados({
  sujetoId,
  grupos,
  otros,
  tipos,
}: {
  sujetoId: string;
  grupos: GrupoRelaciones[];
  otros: Opcion[];
  tipos: { id: number; nombre: string }[];
}) {
  const router = useRouter();
  const [aviso, setAviso] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [pendiente, start] = useTransition();
  const [otro, setOtro] = useState("");
  const [tipo, setTipo] = useState(String(tipos[0]?.id ?? ""));
  const [nota, setNota] = useState("");

  return (
    <section className="space-y-4" aria-labelledby="relacionados">
      <div>
        <h2 id="relacionados" className="titulo-display text-2xl">Relacionados</h2>
        <p className="text-xs text-suave">Las relaciones las creas tú a mano: la app no las deduce de las fotos.</p>
      </div>

      {grupos.length === 0 ? (
        <p className="tarjeta p-6 text-sm text-suave">Sin relaciones todavía</p>
      ) : (
        <div className="space-y-3">
          {grupos.map((g) => (
            <section key={g.tipoId} className="tarjeta p-4">
              <h3 className="font-medium">
                {g.tipo}
                {!g.activo && <span className="ml-1 text-xs text-suave">(tipo desactivado)</span>}
              </h3>
              <ul className="mt-1 divide-y divide-borde">
                {g.relaciones.map((r) => (
                  <FilaRelacion key={r.id} relacion={r} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <details className="tarjeta p-4" open={!grupos.length && otros.length > 0}>
        <summary className="min-h-11 cursor-pointer content-center font-medium">Añadir relación</summary>
        {otros.length === 0 || tipos.length === 0 ? (
          <p className="mt-3 text-sm text-suave">
            {otros.length === 0
              ? "No hay otros sujetos en este proyecto. Crea alguno en la pestaña Sujetos del proyecto."
              : "No hay tipos de relación activos. Actívalos o crea uno en Rasgos."}
          </p>
        ) : (
          <form
            className="mt-3 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!otro || !tipo) return;
              start(async () => {
                const r = await crearRelacion(sujetoId, otro, Number(tipo), nota);
                setAviso(r.mensaje ? { ok: r.ok, mensaje: r.mensaje } : null);
                if (r.ok) {
                  setOtro("");
                  setNota("");
                  router.refresh();
                }
              });
            }}
          >
            <div>
              <label className="etiqueta" htmlFor="rel-otro">Sujeto</label>
              <select id="rel-otro" className="campo min-h-11" required value={otro}
                onChange={(e) => setOtro(e.target.value)}>
                <option value="">Elige un sujeto…</option>
                {otros.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="etiqueta" htmlFor="rel-tipo">Tipo de relación</label>
              <select id="rel-tipo" className="campo min-h-11" required value={tipo}
                onChange={(e) => setTipo(e.target.value)}>
                {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="etiqueta" htmlFor="rel-nota">Nota (opcional)</label>
              <textarea id="rel-nota" name="nota" rows={2} maxLength={1000} className="campo"
                placeholder="p. ej. pareja desde 2019" value={nota} onChange={(e) => setNota(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button className="boton min-h-11" disabled={pendiente || !otro || !tipo}>
                {pendiente ? "Añadiendo…" : "Añadir relación"}
              </button>
              {aviso && <p className={`text-sm ${aviso.ok ? "text-suave" : "text-peligro"}`}>{aviso.mensaje}</p>}
            </div>
          </form>
        )}
      </details>
    </section>
  );
}

/* ─────────────── Catálogo de tipos de relación (/rasgos) ─────────────── */

type TipoRelacion = { id: number; clave: string; nombre: string; activo: boolean };

function FilaTipoRelacion({ tipo }: { tipo: TipoRelacion }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, enviar, guardando] = useActionState(renombrarTipoRelacion.bind(null, tipo.id), null);
  const [pendiente, start] = useTransition();
  return (
    <li className={`tarjeta p-3 ${tipo.activo ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {tipo.nombre} {!tipo.activo && <span className="text-xs text-suave">(desactivado)</span>}
          </p>
          <p className="truncate text-xs text-suave">{tipo.clave}</p>
        </div>
        <button className="boton-sec min-h-11" onClick={() => setAbierto((v) => !v)}>
          {abierto ? "Cerrar" : "Renombrar"}
        </button>
        <button className="boton-sec min-h-11" disabled={pendiente}
          onClick={() => start(() => activarTipoRelacion(tipo.id, !tipo.activo))}>
          {tipo.activo ? "Desactivar" : "Activar"}
        </button>
      </div>
      {abierto && (
        <form action={enviar} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label className="etiqueta" htmlFor={`tipo-${tipo.id}`}>Nombre</label>
            <input id={`tipo-${tipo.id}`} name="nombre" defaultValue={tipo.nombre} maxLength={60}
              className="campo min-h-11" />
          </div>
          <button className="boton min-h-11" disabled={guardando}>Guardar</button>
          {estado?.mensaje && <p className={`text-sm ${estado.ok ? "text-suave" : "text-peligro"}`}>{estado.mensaje}</p>}
        </form>
      )}
    </li>
  );
}

export function TiposRelacion({ tipos }: { tipos: TipoRelacion[] }) {
  const [estado, enviar, pendiente] = useActionState(crearTipoRelacion, null);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="min-w-0 space-y-3">
        <h2 className="text-xl font-semibold">Tipos de relación</h2>
        <p className="text-sm text-suave">
          Los tipos con los que describes cómo se relacionan dos sujetos. Si desactivas uno, deja de salir al
          añadir relaciones nuevas, pero las que ya existen se siguen viendo.
        </p>
        <ul className="space-y-2">
          {tipos.map((t) => <FilaTipoRelacion key={t.id} tipo={t} />)}
        </ul>
      </section>
      <aside className="tarjeta h-fit min-w-0 space-y-3 p-4">
        <h3 className="font-medium">Nuevo tipo de relación</h3>
        <form action={enviar} className="space-y-3">
          <div>
            <label className="etiqueta" htmlFor="tipo-nombre">Nombre</label>
            <input id="tipo-nombre" name="nombre" required maxLength={60} className="campo min-h-11"
              placeholder="p. ej. Vecino" />
          </div>
          <button className="boton min-h-11 w-full" disabled={pendiente}>Crear tipo</button>
          {estado?.mensaje && (
            <p className={`text-sm ${estado.ok ? "text-acento" : "text-peligro"}`}>{estado.mensaje}</p>
          )}
        </form>
      </aside>
    </div>
  );
}
