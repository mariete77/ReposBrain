"use server";

import { and, eq, inArray } from "drizzle-orm";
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
import { ordenarPar } from "@/lib/relaciones-catalogo";
import { recalcularSujeto, recalcularSujetos } from "@/lib/sujetos";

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
  // Si la foto está en un sujeto, sus rasgos combinados cambian con ella.
  if (foto.sujetoId) await recalcularSujeto(foto.sujetoId);
  await registrar({ userId: u.id, accion: "editar_foto", objeto: id });
  revalidatePath(`/fotos/${id}`);
  if (foto.sujetoId) revalidatePath(`/sujetos/${foto.sujetoId}`);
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
  // La foto ya no cuenta para los rasgos combinados de su sujeto.
  if (foto.sujetoId) await recalcularSujeto(foto.sujetoId);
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

/* ─────────────── Sujetos (agrupación SIEMPRE manual) ─────────────── */

/**
 * Crea un sujeto en un proyecto y le asigna fotos de ese mismo proyecto.
 * La app nunca propone ni agrupa fotos sola: los ids los elige el usuario.
 */
export async function crearSujeto(proyectoId: string, nombre: string, fotoIds: string[] = []) {
  const u = await exigirUsuario();
  if (!esUuid(proyectoId)) return;
  const limpio = nombre.trim().slice(0, 120);
  if (!limpio) return;
  const [proyecto] = await db
    .select({ id: schema.proyectos.id })
    .from(schema.proyectos)
    .where(eq(schema.proyectos.id, proyectoId));
  if (!proyecto) return;

  const [sujeto] = await db
    .insert(schema.sujetos)
    .values({ proyectoId, nombre: limpio, rasgos: {} })
    .returning({ id: schema.sujetos.id });

  const ids = [...new Set(fotoIds.filter(esUuid))].slice(0, 500);
  if (ids.length) {
    await db
      .update(schema.fotos)
      .set({ sujetoId: sujeto.id })
      .where(and(inArray(schema.fotos.id, ids), eq(schema.fotos.proyectoId, proyectoId)));
    await recalcularSujeto(sujeto.id);
  }

  await registrar({ userId: u.id, accion: "crear_sujeto", objeto: sujeto.id, detalle: { proyecto: proyectoId, fotos: ids.length } });
  revalidatePath(`/proyectos/${proyectoId}`);
  redirect(`/sujetos/${sujeto.id}`);
}

export async function editarSujeto(id: string, _: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  if (!esUuid(id)) return { ok: false, mensaje: "Sujeto no válido." };
  const nombre = texto(fd, "nombre", 120);
  if (!nombre) return { ok: false, mensaje: "El nombre no puede estar vacío." };
  const [sujeto] = await db
    .update(schema.sujetos)
    .set({ nombre, notas: texto(fd, "notas", 2000) || null })
    .where(eq(schema.sujetos.id, id))
    .returning({ proyectoId: schema.sujetos.proyectoId });
  if (!sujeto) return { ok: false, mensaje: "El sujeto no existe." };
  await registrar({ userId: u.id, accion: "editar_sujeto", objeto: id });
  revalidatePath(`/sujetos/${id}`);
  revalidatePath(`/proyectos/${sujeto.proyectoId}`);
  return { ok: true, mensaje: "Guardado." };
}

/** Borra el sujeto; sus fotos NO se borran: quedan sueltas en el proyecto. */
export async function borrarSujeto(id: string) {
  const u = await exigirUsuario();
  if (!esUuid(id)) return;
  const [sujeto] = await db.select().from(schema.sujetos).where(eq(schema.sujetos.id, id));
  if (!sujeto) return;
  await db.update(schema.fotos).set({ sujetoId: null }).where(eq(schema.fotos.sujetoId, id));
  await db.delete(schema.sujetos).where(eq(schema.sujetos.id, id));
  await registrar({ userId: u.id, accion: "borrar_sujeto", objeto: id, detalle: { proyecto: sujeto.proyectoId } });
  revalidatePath(`/proyectos/${sujeto.proyectoId}`);
  redirect(`/proyectos/${sujeto.proyectoId}?ver=sujetos`);
}

/** Asigna al sujeto las fotos indicadas (solo fotos de su mismo proyecto). */
export async function asignarFotos(sujetoId: string, fotoIds: string[]): Promise<Resultado> {
  const u = await exigirUsuario();
  if (!esUuid(sujetoId)) return { ok: false, mensaje: "Sujeto no válido." };
  const [sujeto] = await db.select().from(schema.sujetos).where(eq(schema.sujetos.id, sujetoId));
  if (!sujeto) return { ok: false, mensaje: "El sujeto no existe." };
  const ids = [...new Set(fotoIds.filter(esUuid))].slice(0, 500);
  if (!ids.length) return { ok: false, mensaje: "No has elegido ninguna foto." };

  // Sujetos de los que hay que recalcular rasgos: el destino y los de origen.
  const antes = await db
    .select({ id: schema.fotos.id, sujetoId: schema.fotos.sujetoId })
    .from(schema.fotos)
    .where(and(inArray(schema.fotos.id, ids), eq(schema.fotos.proyectoId, sujeto.proyectoId)));
  if (!antes.length) return { ok: false, mensaje: "Esas fotos no son de este proyecto." };

  await db
    .update(schema.fotos)
    .set({ sujetoId })
    .where(and(inArray(schema.fotos.id, antes.map((f) => f.id)), eq(schema.fotos.proyectoId, sujeto.proyectoId)));
  await recalcularSujetos([sujetoId, ...antes.map((f) => f.sujetoId)]);

  await registrar({ userId: u.id, accion: "asignar_fotos_sujeto", objeto: sujetoId, detalle: { fotos: antes.length } });
  revalidatePath(`/sujetos/${sujetoId}`);
  revalidatePath(`/proyectos/${sujeto.proyectoId}`);
  return { ok: true, mensaje: `${antes.length} foto(s) añadida(s) al sujeto.` };
}

/** Saca una foto de su sujeto (la foto sigue en el proyecto). */
export async function quitarFoto(fotoId: string): Promise<Resultado> {
  return cambiarSujetoDeFoto(fotoId, null);
}

/** Cambia (o quita con null) el sujeto de una foto, siempre a mano. */
export async function cambiarSujetoDeFoto(fotoId: string, sujetoId: string | null): Promise<Resultado> {
  const u = await exigirUsuario();
  if (!esUuid(fotoId)) return { ok: false, mensaje: "Foto no válida." };
  const [foto] = await db.select().from(schema.fotos).where(eq(schema.fotos.id, fotoId));
  if (!foto) return { ok: false, mensaje: "La foto no existe." };
  const destino = sujetoId && esUuid(sujetoId) ? sujetoId : null;
  if (destino) {
    const [sujeto] = await db.select().from(schema.sujetos).where(eq(schema.sujetos.id, destino));
    if (!sujeto || sujeto.proyectoId !== foto.proyectoId) {
      return { ok: false, mensaje: "Ese sujeto no es de este proyecto." };
    }
  }
  if (foto.sujetoId === destino) return { ok: true };

  await db.update(schema.fotos).set({ sujetoId: destino }).where(eq(schema.fotos.id, fotoId));
  await recalcularSujetos([foto.sujetoId, destino]);

  await registrar({
    userId: u.id,
    accion: destino ? "asignar_fotos_sujeto" : "quitar_foto_sujeto",
    objeto: destino ?? foto.sujetoId,
    detalle: { foto: fotoId },
  });
  revalidatePath(`/fotos/${fotoId}`);
  revalidatePath(`/proyectos/${foto.proyectoId}`);
  for (const s of [foto.sujetoId, destino]) if (s) revalidatePath(`/sujetos/${s}`);
  return { ok: true };
}

/* ─────────────── Relaciones entre sujetos (siempre a mano) ─────────────── */

/** Vuelve a pintar las fichas de los dos sujetos de una relación. */
async function revalidarRelacion(sujetoA: string, sujetoB: string) {
  revalidatePath(`/sujetos/${sujetoA}`);
  revalidatePath(`/sujetos/${sujetoB}`);
}

/**
 * Crea una relación entre dos sujetos del MISMO proyecto. La app nunca la
 * propone: el usuario elige los dos sujetos y el tipo.
 */
export async function crearRelacion(
  sujetoId: string,
  otroSujetoId: string,
  tipoId: number,
  nota?: string,
): Promise<Resultado & { id?: string }> {
  const u = await exigirUsuario();
  if (!esUuid(sujetoId) || !esUuid(otroSujetoId)) return { ok: false, mensaje: "Sujeto no válido." };
  if (sujetoId === otroSujetoId) return { ok: false, mensaje: "Un sujeto no se puede relacionar consigo mismo." };
  if (!Number.isInteger(tipoId)) return { ok: false, mensaje: "Tipo de relación no válido." };

  const sujetos = await db
    .select({ id: schema.sujetos.id, proyectoId: schema.sujetos.proyectoId })
    .from(schema.sujetos)
    .where(inArray(schema.sujetos.id, [sujetoId, otroSujetoId]));
  if (sujetos.length !== 2) return { ok: false, mensaje: "Alguno de los sujetos no existe." };
  if (sujetos[0].proyectoId !== sujetos[1].proyectoId) {
    return { ok: false, mensaje: "Los dos sujetos tienen que ser del mismo proyecto." };
  }

  const [tipo] = await db
    .select({ id: schema.tiposRelacion.id })
    .from(schema.tiposRelacion)
    .where(and(eq(schema.tiposRelacion.id, tipoId), eq(schema.tiposRelacion.activo, true)));
  if (!tipo) return { ok: false, mensaje: "Ese tipo de relación no existe o está desactivado." };

  const [a, b] = ordenarPar(sujetoId, otroSujetoId);
  const [yaEsta] = await db
    .select({ id: schema.relaciones.id })
    .from(schema.relaciones)
    .where(and(eq(schema.relaciones.sujetoA, a), eq(schema.relaciones.sujetoB, b), eq(schema.relaciones.tipoId, tipoId)));
  if (yaEsta) return { ok: false, mensaje: "Ya están relacionados así" };

  let nueva: { id: string } | undefined;
  try {
    [nueva] = await db
      .insert(schema.relaciones)
      .values({
        proyectoId: sujetos[0].proyectoId,
        sujetoA: a,
        sujetoB: b,
        tipoId,
        nota: nota?.trim().slice(0, 1000) || null,
      })
      .returning({ id: schema.relaciones.id });
  } catch (e) {
    // Carrera con otra pestaña: el unique lo frena.
    if ((e as { code?: string }).code === "23505") return { ok: false, mensaje: "Ya están relacionados así" };
    throw e;
  }

  await registrar({ userId: u.id, accion: "crear_relacion", objeto: nueva?.id ?? null, detalle: { a, b, tipo: tipoId } });
  await revalidarRelacion(a, b);
  return { ok: true, mensaje: "Relación añadida.", id: nueva?.id };
}

export async function editarNotaRelacion(id: string, _: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  if (!esUuid(id)) return { ok: false, mensaje: "Relación no válida." };
  const [rel] = await db
    .update(schema.relaciones)
    .set({ nota: texto(fd, "nota", 1000) || null })
    .where(eq(schema.relaciones.id, id))
    .returning({ a: schema.relaciones.sujetoA, b: schema.relaciones.sujetoB });
  if (!rel) return { ok: false, mensaje: "La relación no existe." };
  await registrar({ userId: u.id, accion: "editar_nota_relacion", objeto: id });
  await revalidarRelacion(rel.a, rel.b);
  return { ok: true, mensaje: "Nota guardada." };
}

export async function borrarRelacion(id: string): Promise<Resultado> {
  const u = await exigirUsuario();
  if (!esUuid(id)) return { ok: false, mensaje: "Relación no válida." };
  const [rel] = await db
    .delete(schema.relaciones)
    .where(eq(schema.relaciones.id, id))
    .returning({ a: schema.relaciones.sujetoA, b: schema.relaciones.sujetoB });
  if (!rel) return { ok: false, mensaje: "La relación no existe." };
  await registrar({ userId: u.id, accion: "borrar_relacion", objeto: id, detalle: { a: rel.a, b: rel.b } });
  await revalidarRelacion(rel.a, rel.b);
  return { ok: true, mensaje: "Relación quitada." };
}

/* ─────────────── Mapa de relaciones ─────────────── */

/**
 * Guarda dónde ha dejado el usuario un sujeto en el mapa. Se llama al soltar
 * el nodo, no en cada movimiento, y NO va a auditoría: colocar una tarjeta no
 * cambia los datos del proyecto. Las posiciones son solo del mapa.
 */
export async function guardarPosicionSujeto(id: string, x: number, y: number): Promise<Resultado> {
  await exigirUsuario();
  if (!esUuid(id)) return { ok: false, mensaje: "Sujeto no válido." };
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, mensaje: "Posición no válida." };
  const limitar = (v: number) => Math.round(Math.min(100000, Math.max(-100000, v)) * 100) / 100;
  const [sujeto] = await db
    .update(schema.sujetos)
    .set({ mapaX: limitar(x), mapaY: limitar(y) })
    .where(eq(schema.sujetos.id, id))
    .returning({ id: schema.sujetos.id });
  if (!sujeto) return { ok: false, mensaje: "El sujeto no existe." };
  return { ok: true };
}

/* ─────────────── Catálogo de tipos de relación ─────────────── */

export async function crearTipoRelacion(_: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  const nombre = texto(fd, "nombre", 60);
  const clave = normalizar(nombre).slice(0, 40);
  if (!nombre || !clave) return { ok: false, mensaje: "Falta el nombre." };

  const [existe] = await db
    .select({ id: schema.tiposRelacion.id })
    .from(schema.tiposRelacion)
    .where(eq(schema.tiposRelacion.clave, clave));
  if (existe) return { ok: false, mensaje: `Ya hay un tipo de relación con la clave "${clave}".` };

  await db.insert(schema.tiposRelacion).values({ clave, nombre, orden: 500 });
  await registrar({ userId: u.id, accion: "crear_tipo_relacion", objeto: clave });
  revalidatePath("/rasgos");
  return { ok: true, mensaje: `Tipo "${nombre}" creado.` };
}

export async function renombrarTipoRelacion(id: number, _: Resultado | null, fd: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  const nombre = texto(fd, "nombre", 60);
  if (!nombre) return { ok: false, mensaje: "El nombre no puede estar vacío." };
  const [tipo] = await db
    .update(schema.tiposRelacion)
    .set({ nombre })
    .where(eq(schema.tiposRelacion.id, id))
    .returning({ clave: schema.tiposRelacion.clave });
  if (!tipo) return { ok: false, mensaje: "Ese tipo no existe." };
  await registrar({ userId: u.id, accion: "renombrar_tipo_relacion", objeto: tipo.clave });
  revalidatePath("/rasgos");
  return { ok: true, mensaje: "Guardado." };
}

export async function activarTipoRelacion(id: number, activo: boolean) {
  const u = await exigirUsuario();
  const [tipo] = await db
    .update(schema.tiposRelacion)
    .set({ activo })
    .where(eq(schema.tiposRelacion.id, id))
    .returning({ clave: schema.tiposRelacion.clave });
  if (!tipo) return;
  await registrar({ userId: u.id, accion: "activar_tipo_relacion", objeto: tipo.clave, detalle: { activo } });
  revalidatePath("/rasgos");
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
