"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import {
  asignarFotos,
  borrarSujeto,
  cambiarSujetoDeFoto,
  crearSujeto,
  editarSujeto,
  quitarFoto,
} from "@/app/(app)/acciones";

/* ── Crear un sujeto desde cero ── */

export function NuevoSujeto({ proyectoId }: { proyectoId: string }) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [pendiente, start] = useTransition();

  if (!abierto) {
    return (
      <button type="button" className="boton min-h-11" onClick={() => setAbierto(true)}>
        Nuevo sujeto
      </button>
    );
  }
  return (
    <form
      className="tarjeta flex w-full flex-wrap items-end gap-2 p-3 sm:w-auto"
      onSubmit={(e) => {
        e.preventDefault();
        if (!nombre.trim()) return;
        start(async () => { await crearSujeto(proyectoId, nombre, []); });
      }}
    >
      <div className="min-w-0 flex-1">
        <label className="etiqueta" htmlFor="sujeto-nombre">Nombre del sujeto</label>
        <input id="sujeto-nombre" className="campo min-h-11" autoFocus required maxLength={120}
          placeholder="p. ej. Persona 1" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>
      <button className="boton min-h-11" disabled={pendiente || !nombre.trim()}>
        {pendiente ? "Creando…" : "Crear"}
      </button>
      <button type="button" className="boton-sec min-h-11" onClick={() => setAbierto(false)}>Cancelar</button>
      <p className="w-full text-xs text-suave">
        Para empezar con fotos ya subidas, usa «Seleccionar» en la pestaña Fotos.
      </p>
    </form>
  );
}

/* ── Nombre y notas del sujeto ── */

export function FormSujeto({ sujeto }: { sujeto: { id: string; nombre: string; notas: string | null } }) {
  const [estado, enviar, guardando] = useActionState(editarSujeto.bind(null, sujeto.id), null);
  return (
    <form action={enviar} className="tarjeta space-y-3 p-4">
      <div>
        <label className="etiqueta" htmlFor="nombre">Nombre del sujeto</label>
        <input id="nombre" name="nombre" required maxLength={120} className="campo" defaultValue={sujeto.nombre} />
      </div>
      <div>
        <label className="etiqueta" htmlFor="notas">Notas (opcional)</label>
        <textarea id="notas" name="notas" rows={3} maxLength={2000} className="campo" defaultValue={sujeto.notas ?? ""}
          placeholder="Por qué estas fotos son de la misma persona" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
        {estado?.mensaje && <p className={`text-sm ${estado.ok ? "text-suave" : "text-peligro"}`}>{estado.mensaje}</p>}
      </div>
    </form>
  );
}

/* ── Borrar el sujeto (las fotos se quedan en el proyecto) ── */

export function BorrarSujeto({ sujeto }: { sujeto: { id: string; nombre: string } }) {
  const [pendiente, start] = useTransition();
  return (
    <button type="button" className="boton-peligro min-h-11" disabled={pendiente}
      onClick={() => {
        if (confirm(`¿Borrar el sujeto "${sujeto.nombre}"? Sus fotos NO se borran: quedarán sueltas en el proyecto.`)) {
          start(() => borrarSujeto(sujeto.id));
        }
      }}>
      {pendiente ? "Borrando…" : "Borrar sujeto"}
    </button>
  );
}

/* ── Fotos que ya están en el sujeto ── */

export function FotosSujeto({
  fotos,
}: {
  fotos: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  if (!fotos.length) {
    return (
      <p className="tarjeta p-6 text-sm text-suave">
        Este sujeto todavía no tiene fotos. Añádelas abajo o desde «Seleccionar» en la pestaña Fotos del proyecto.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {aviso && <p className="text-sm text-suave">{aviso}</p>}
      <ul className="escalonado grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {fotos.map((f) => (
          <li key={f.id} className="tarjeta overflow-hidden">
            <Link href={`/fotos/${f.id}`} className="group block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/imagen/${f.id}?t=m`} alt="" loading="lazy" decoding="async"
                className="aspect-[4/5] w-full bg-chip object-cover object-top transition duration-500 group-hover:scale-[1.03]" />
              <p className="truncate px-3 pt-2 text-sm font-medium">{f.nombre}</p>
            </Link>
            <div className="p-2">
              <button type="button" className="boton-sec min-h-11 w-full" disabled={pendiente}
                onClick={() =>
                  start(async () => {
                    const r = await quitarFoto(f.id);
                    setAviso(r.mensaje ?? (r.ok ? `“${f.nombre}” ya no está en el sujeto.` : null));
                    router.refresh();
                  })
                }>
                Quitar del sujeto
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Añadir fotos sueltas del proyecto ── */

export function AnadirFotos({
  sujetoId,
  fotos,
}: {
  sujetoId: string;
  fotos: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  if (!fotos.length) {
    return (
      <p className="tarjeta p-6 text-sm text-suave">
        No quedan fotos sueltas en este proyecto: todas están ya en algún sujeto.
      </p>
    );
  }

  return (
    <div className="tarjeta space-y-3 p-4">
      <fieldset>
        <legend className="etiqueta">
          Fotos sueltas del proyecto ({fotos.length})
        </legend>
        <ul className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 xl:grid-cols-4">
          {fotos.map((f) => {
            const marcada = marcadas.includes(f.id);
            return (
              <li key={f.id}>
                <label className={`block cursor-pointer overflow-hidden rounded-xl border transition ${marcada ? "border-acento ring-2 ring-acento" : "border-borde hover:border-acento/60"}`}>
                  <input type="checkbox" className="sr-only" checked={marcada}
                    onChange={() => setMarcadas((m) => (m.includes(f.id) ? m.filter((x) => x !== f.id) : [...m, f.id]))}
                    aria-label={`Añadir ${f.nombre}`} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/imagen/${f.id}?t=m`} alt="" loading="lazy" decoding="async"
                    className="aspect-[4/5] w-full bg-chip object-cover object-top" />
                  <p className="truncate p-1.5 text-[11px]">{f.nombre}</p>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="boton min-h-11" disabled={pendiente || !marcadas.length}
          onClick={() =>
            start(async () => {
              const r = await asignarFotos(sujetoId, marcadas);
              setAviso(r.mensaje ?? null);
              if (r.ok) setMarcadas([]);
              router.refresh();
            })
          }>
          {pendiente ? "Añadiendo…" : `Añadir ${marcadas.length || 0} foto${marcadas.length === 1 ? "" : "s"}`}
        </button>
        {marcadas.length > 0 && (
          <button type="button" className="boton-sec min-h-11" onClick={() => setMarcadas([])}>Quitar selección</button>
        )}
        {aviso && <p className="text-sm text-suave">{aviso}</p>}
      </div>
    </div>
  );
}

/* ── Sujeto de una foto (página de la foto) ── */

export function SelectorSujeto({
  fotoId,
  actual,
  sujetos,
}: {
  fotoId: string;
  actual: string | null;
  sujetos: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  return (
    <div>
      <label className="etiqueta" htmlFor="sujeto-de-la-foto">Sujeto</label>
      <select
        id="sujeto-de-la-foto"
        className="campo min-h-11"
        disabled={pendiente}
        defaultValue={actual ?? ""}
        onChange={(e) => {
          const destino = e.target.value || null;
          start(async () => {
            const r = await cambiarSujetoDeFoto(fotoId, destino);
            setError(r.ok ? null : r.mensaje ?? "No se pudo cambiar.");
            router.refresh();
          });
        }}
      >
        <option value="">Sin sujeto (suelta)</option>
        {sujetos.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <p className="mt-1 text-xs text-suave">Solo agrupas tú: la app no compara caras.</p>
      {error && <p className="text-sm text-peligro">{error}</p>}
    </div>
  );
}
