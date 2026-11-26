import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { after, NextResponse } from "next/server";
import { db, schema } from "@/db";
import { guardar } from "@/lib/almacen";
import { analizarFoto, procesarImagen } from "@/lib/analisis";
import { registrar } from "@/lib/auditoria";
import { usuarioActual } from "@/lib/sesion";

export const maxDuration = 300;

const MAX_BYTES = 4 * 1024 * 1024; // el navegador reduce la foto antes de subirla

/** Sube UNA foto (multipart: archivo, nombre, proyecto). Se analiza después de responder. */
export async function POST(req: Request) {
  const u = await usuarioActual();
  if (!u) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const form = await req.formData();
  const archivo = form.get("archivo");
  const proyectoId = String(form.get("proyecto") ?? "");
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 120);

  if (!(archivo instanceof File)) return NextResponse.json({ error: "Falta la foto" }, { status: 400 });
  if (archivo.size > MAX_BYTES) return NextResponse.json({ error: "La foto pesa demasiado" }, { status: 413 });
  if (!/^[0-9a-f-]{36}$/i.test(proyectoId)) return NextResponse.json({ error: "Proyecto no válido" }, { status: 400 });
  const [proyecto] = await db.select({ id: schema.proyectos.id }).from(schema.proyectos).where(eq(schema.proyectos.id, proyectoId));
  if (!proyecto) return NextResponse.json({ error: "El proyecto no existe" }, { status: 404 });

  let procesada;
  try {
    procesada = await procesarImagen(Buffer.from(await archivo.arrayBuffer()));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Imagen no válida" }, { status: 415 });
  }

  const uid = randomUUID();
  const claveImagen = `${uid}.jpg`;
  const claveMiniatura = `${uid}_m.jpg`;
  await guardar(claveImagen, procesada.imagen);
  await guardar(claveMiniatura, procesada.miniatura);

  const [foto] = await db
    .insert(schema.fotos)
    .values({
      proyectoId,
      nombre: nombre || "Sin nombre",
      claveImagen,
      claveMiniatura,
      ancho: procesada.ancho,
      alto: procesada.alto,
    })
    .returning({ id: schema.fotos.id });

  await registrar({ userId: u.id, accion: "subir_foto", objeto: foto.id });
  after(() => analizarFoto(foto.id));

  return NextResponse.json({ id: foto.id });
}
