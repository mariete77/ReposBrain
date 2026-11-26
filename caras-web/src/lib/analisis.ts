import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import sharp from "sharp";
import { db, schema } from "@/db";
import { leer } from "./almacen";
import { confianzaMedia, type DefRasgo, fusionarRasgos, limpiarRespuestaIa } from "./rasgos";
import { analizarImagen, VERSION_PROMPT } from "./vision";

const FORMATOS = new Set(["jpeg", "png", "webp", "heif", "avif"]);

/**
 * Re-codifica la imagen: comprueba que es una imagen de verdad (no la extensión),
 * corrige la orientación y quita TODOS los metadatos (EXIF, GPS…).
 */
export async function procesarImagen(entrada: Buffer) {
  const meta = await sharp(entrada, { limitInputPixels: 60_000_000 })
    .metadata()
    .catch(() => null);
  if (!meta?.format || !FORMATOS.has(meta.format)) {
    throw new Error("El fichero no es una imagen JPG, PNG, WebP o HEIC.");
  }
  const base = sharp(entrada, { limitInputPixels: 60_000_000 }).rotate();
  const { data: imagen, info } = await base
    .clone()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  const miniatura = await base
    .clone()
    .resize({ width: 480, height: 480, fit: "cover", position: "attention" })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  return { imagen, miniatura, ancho: info.width, alto: info.height };
}

export async function rasgosActivos(): Promise<DefRasgo[]> {
  return db
    .select({
      clave: schema.rasgos.clave,
      nombre: schema.rasgos.nombre,
      tipo: schema.rasgos.tipo,
      opciones: schema.rasgos.opciones,
      ayuda: schema.rasgos.ayuda,
    })
    .from(schema.rasgos)
    .where(eq(schema.rasgos.activo, true))
    .orderBy(asc(schema.rasgos.orden), asc(schema.rasgos.id));
}

export async function analizarFoto(id: string): Promise<void> {
  const [foto] = await db.select().from(schema.fotos).where(eq(schema.fotos.id, id));
  if (!foto) return;
  await db.update(schema.fotos).set({ estado: "analizando", error: null }).where(eq(schema.fotos.id, id));
  try {
    const defs = await rasgosActivos();
    const jpeg = await leer(foto.claveImagen);
    const r = await analizarImagen(jpeg, defs);
    const nuevos = limpiarRespuestaIa(defs, r.rasgos);
    const rasgos = fusionarRasgos(foto.rasgos, nuevos);
    await db
      .update(schema.fotos)
      .set({
        estado: "hecho",
        rasgos,
        descripcion: r.descripcion ?? foto.descripcion,
        modelo: r.modelo,
        versionPrompt: VERSION_PROMPT,
        respuestaIa: r.bruto,
        confianzaMedia: confianzaMedia(rasgos),
        analizadaEn: new Date(),
      })
      .where(eq(schema.fotos.id, id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.update(schema.fotos).set({ estado: "error", error: msg.slice(0, 500) }).where(eq(schema.fotos.id, id));
  }
}

/** Analiza varias fotos con poca concurrencia para no saturar la API. */
export async function analizarVarias(ids: string[], concurrencia = Number(process.env.VISION_CONCURRENCIA ?? 2)) {
  const cola = [...ids];
  const trabajadores = Array.from({ length: Math.max(1, concurrencia) }, async () => {
    while (cola.length) {
      const id = cola.shift()!;
      await analizarFoto(id);
    }
  });
  await Promise.all(trabajadores);
}

export async function marcarPendientes(ids: string[]) {
  if (!ids.length) return;
  await db.update(schema.fotos).set({ estado: "pendiente", error: null }).where(inArray(schema.fotos.id, ids));
}
