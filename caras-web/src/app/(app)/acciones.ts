"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { RasgosFoto, TipoRasgo } from "@/db/schema";
import { borrar } from "@/lib/almacen";
import { analizarVarias, marcarPendientes, rasgosActivos } from "@/lib/analisis";
import { registrar } from "@/lib/auditoria";
import { confianzaMedia, motivoProhibido, normalizar, valoresPermitidos } from "@/lib/rasgos";
import { exigirUsuario } from "@/lib/sesion";

export type Resultado = { ok: boolean; mensaje?: string };

const texto = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const esUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/* ─────────────── Proyectos ─────────────── */

export async function crearProyecto(_: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  const nombre = texto(fd, "nombre", 120);
  if (!nombre) return { ok: false, mensaje: "Ponle un nombre al proyecto." };
  const [p] = await db
    .insert(schema.proyectos)
    .values({ nombre, descripcion: texto(fd, "descripcion", 500) || null })
    .returning({ id: schema.proyectos.id });
  await registrar({ userId: u.id, accion: "crear_proyecto", objeto: p.id });
  revalidatePath("/proyectos");
  redirect(`/proyectos/${p.id}`);
}

export async function editarProyecto(id: string, _: Resultado | null, fd: FormData): Promise<Resultado> {
  await exigirUsuario();
  if (!esUuid(id)) return { ok: false };
  const nombre = texto(fd, "nombre", 120);
  if (!nombre) return { ok: false, mensaje: "El nombre no puede estar vacío." };
  await db
    .update(schema.proyectos)
    .set({ nombre, descripcion: texto(fd, "descripcion", 500) || null })
    .where(eq(schema.proyectos.id, id));
  revalidatePath(`/proyectos/${id}`);
  return { ok: true, mensaje: "Guardado." };
}

export async function borrarProyecto(id: string) {
  const u = await exigirUsuario();
  if (!esUuid(id)) return;
  const fotos = await db
    .select({ a: schema.fotos.claveImagen, b: schema.fotos.claveMiniatura })
    .from(schema.fotos)
    .where(eq(schema.fotos.proyectoId, id));
  for (const f of fotos) {
    await borrar(f.a);
    await borrar(f.b);
  }
  await db.delete(schema.proyectos).where(eq(schema.proyectos.id, id)); // borra sus fotos en cascada
  await registrar({ userId: u.id, accion: "borrar_proyecto", objeto: id, detalle: { fotos: fotos.length } });
  revalidatePath("/proyectos");
  redirect("/proyectos");
}

/* ─────────────── Fotos ─────────────── */

export async function guardarFoto(id: string, _: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  if (!esUuid(id)) return { ok: false };
  const [foto] = await db.select().from(schema.fotos).where(eq(schema.fotos.id, id));
  if (!foto) return { ok: false, mensaje: "La foto no existe." };

  const defs = await rasgosActivos();
  const rasgos: RasgosFoto = { ...foto.rasgos };
  for (const d of defs) {
    const permitidos = valoresPermitidos(d);
    const antes = foto.rasgos[d.clave];
    if (d.tipo === "multiple") {
      const v = fd.getAll(`r.${d.clave}`).map(String).filter((x) => permitidos.includes(x));
      const igual = Array.isArray(antes?.v) && antes.v.length === v.length && v.every((x) => (antes.v as string[]).includes(x));
      if (!igual || !antes) rasgos[d.clave] = { v, c: 1, src: "manual" };
    } else {
      const v = String(fd.get(`r.${d.clave}`) ?? "");
      if (!permitidos.includes(v)) continue;
      if (antes?.v !== v) rasgos[d.clave] = { v, c: 1, src: "manual" };
    }
  }
  await db
    .update(schema.fotos)
    .set({
      nombre: texto(fd, "nombre", 120) || foto.nombre,
      notas: texto(fd, "notas", 2000) || null,
      descripcion: texto(fd, "descripcion", 400) || null,
      revisada: fd.get("revisada") === "on",
      rasgos,
      confianzaMedia: confianzaMedia(rasgos),
    })
    .where(eq(schema.fotos.id, id));
  await registrar({ userId: u.id, accion: "editar_foto", objeto: id });
  revalidatePath(`/fotos/${id}`);
  return { ok: true, mensaje: "Cambios guardados." };
}

export async function borrarFoto(id: string) {
  const u = await exigirUsuario();
  if (!esUuid(id)) return;
  const [foto] = await db.select().from(schema.fotos).where(eq(schema.fotos.id, id));
  if (!foto) return;
  await borrar(foto.claveImagen);
  await borrar(foto.claveMiniatura);
  await db.delete(schema.fotos).where(eq(schema.fotos.id, id));
  await registrar({ userId: u.id, accion: "borrar_foto", objeto: id });
  redirect(`/proyectos/${foto.proyectoId}`);
}

/** Vuelve a analizar fotos (respeta lo corregido a mano). */
export async function reanalizar(ids: string[]): Promise<Resultado> {
  const u = await exigirUsuario();
  const validos = ids.filter(esUuid).slice(0, 500);
  if (!validos.length) return { ok: false };
  await marcarPendientes(validos);
  await registrar({ userId: u.id, accion: "reanalizar", detalle: { n: validos.length } });
  after(() => analizarVarias(validos));
  return { ok: true, mensaje: `${validos.length} foto(s) en cola.` };
}

export async function reanalizarProyecto(proyectoId: string): Promise<Resultado> {
  await exigirUsuario();
  if (!esUuid(proyectoId)) return { ok: false };
  const filas = await db.select({ id: schema.fotos.id }).from(schema.fotos).where(eq(schema.fotos.proyectoId, proyectoId));
  return reanalizar(filas.map((f) => f.id));
}

/* ─────────────── Catálogo de rasgos ─────────────── */

function leerOpciones(fd: FormData): string[] {
  return [
    ...new Set(
      texto(fd, "opciones", 1000)
        .split(/[,\n]/)
        .map(normalizar)
        .filter((x) => x && x !== "no_visible" && x.length <= 40),
    ),
  ].slice(0, 30);
}

export async function crearRasgo(_: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  const nombre = texto(fd, "nombre", 60);
  const clave = normalizar(texto(fd, "clave", 40) || nombre).slice(0, 40);
  const tipo = texto(fd, "tipo") as TipoRasgo;
  const ayuda = texto(fd, "ayuda", 300) || null;
  const opciones = tipo === "si_no" ? [] : leerOpciones(fd);

  if (!nombre || !clave) return { ok: false, mensaje: "Falta el nombre." };
  if (!["opciones", "si_no", "multiple"].includes(tipo)) return { ok: false, mensaje: "Tipo no válido." };
  if (tipo !== "si_no" && opciones.length < 2) return { ok: false, mensaje: "Pon al menos dos valores, separados por comas." };
  const prohibido = motivoProhibido({ clave, nombre, opciones, ayuda });
  if (prohibido) return { ok: false, mensaje: `No se puede crear: ${prohibido}` };

  const [existe] = await db.select({ id: schema.rasgos.id }).from(schema.rasgos).where(eq(schema.rasgos.clave, clave));
  if (existe) return { ok: false, mensaje: `Ya hay un rasgo con la clave "${clave}".` };

  await db.insert(schema.rasgos).values({ clave, nombre, tipo, opciones, ayuda, orden: 500 });
  await registrar({ userId: u.id, accion: "crear_rasgo", objeto: clave });
  revalidatePath("/rasgos");
  return { ok: true, mensaje: `Rasgo "${nombre}" creado. Las fotos nuevas ya lo tendrán; para las antiguas, pulsa "Re-analizar".` };
}

export async function editarRasgo(id: number, _: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  const [r] = await db.select().from(schema.rasgos).where(eq(schema.rasgos.id, id));
  if (!r) return { ok: false };
  const nombre = texto(fd, "nombre", 60) || r.nombre;
  const ayuda = texto(fd, "ayuda", 300) || null;
  const opciones = r.tipo === "si_no" ? [] : leerOpciones(fd);
  if (r.tipo !== "si_no" && opciones.length < 2) return { ok: false, mensaje: "Pon al menos dos valores." };
  const prohibido = motivoProhibido({ clave: r.clave, nombre, opciones, ayuda });
  if (prohibido) return { ok: false, mensaje: `No se puede guardar: ${prohibido}` };
  const orden = Number(fd.get("orden"));
  await db
    .update(schema.rasgos)
    .set({ nombre, ayuda, opciones, orden: Number.isFinite(orden) ? orden : r.orden })
    .where(eq(schema.rasgos.id, id));
  await registrar({ userId: u.id, accion: "editar_rasgo", objeto: r.clave });
  revalidatePath("/rasgos");
  return { ok: true, mensaje: "Guardado." };
}

export async function activarRasgo(id: number, activo: boolean) {
  await exigirUsuario();
  await db.update(schema.rasgos).set({ activo }).where(eq(schema.rasgos.id, id));
  revalidatePath("/rasgos");
}

export async function reanalizarTodas(): Promise<Resultado> {
  await exigirUsuario();
  const filas = await db.select({ id: schema.fotos.id }).from(schema.fotos);
  return reanalizar(filas.map((f) => f.id));
}

/** Para la galería: re-analizar las que dieron error. */
export async function reintentarErrores(ids: string[]): Promise<Resultado> {
  await exigirUsuario();
  const filas = await db
    .select({ id: schema.fotos.id, estado: schema.fotos.estado })
    .from(schema.fotos)
    .where(inArray(schema.fotos.id, ids.filter(esUuid)));
  return reanalizar(filas.filter((f) => f.estado === "error").map((f) => f.id));
}
