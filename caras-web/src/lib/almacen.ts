import "server-only";
import { GetObjectCommand, DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * Dónde se guardan las fotos. ALMACEN=bd | local | r2
 *   bd    → dentro de Postgres/Neon, tabla `imagenes` (por defecto; ~340 KB por foto)
 *   local → .data/fotos (desarrollo)
 *   r2    → Cloudflare R2 privado (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
 *           R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_JURISDICCION=eu)
 * Las claves son UUID: nunca el nombre original del fichero.
 */
const DIR_LOCAL = path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "fotos");

const modo = () => process.env.ALMACEN ?? "bd";
const usaR2 = () => modo() === "r2";
const usaBd = () => modo() === "bd";

let _s3: S3Client | null = null;
function s3(): S3Client {
  if (_s3) return _s3;
  const cuenta = process.env.R2_ACCOUNT_ID;
  const eu = process.env.R2_JURISDICCION === "eu" ? ".eu" : "";
  _s3 = new S3Client({
    region: "auto",
    endpoint: `https://${cuenta}${eu}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    },
  });
  return _s3;
}

function rutaLocal(clave: string) {
  if (!/^[a-z0-9_-]+\.jpg$/i.test(clave)) throw new Error("Clave no válida");
  return path.join(DIR_LOCAL, clave);
}

export async function guardar(clave: string, datos: Buffer): Promise<void> {
  if (usaBd()) {
    await db.insert(schema.imagenes).values({ clave, datos, bytes: datos.length })
      .onConflictDoUpdate({ target: schema.imagenes.clave, set: { datos, bytes: datos.length } });
    return;
  }
  if (usaR2()) {
    await s3().send(
      new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: clave, Body: datos, ContentType: "image/jpeg" }),
    );
    return;
  }
  await mkdir(DIR_LOCAL, { recursive: true });
  await writeFile(rutaLocal(clave), datos);
}

export async function leer(clave: string): Promise<Buffer> {
  if (usaBd()) {
    const [fila] = await db.select({ datos: schema.imagenes.datos }).from(schema.imagenes).where(eq(schema.imagenes.clave, clave));
    if (!fila) throw new Error("Imagen no encontrada");
    return Buffer.from(fila.datos);
  }
  if (usaR2()) {
    const r = await s3().send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: clave }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  return readFile(rutaLocal(clave));
}

export async function borrar(clave: string): Promise<void> {
  if (usaBd()) {
    await db.delete(schema.imagenes).where(eq(schema.imagenes.clave, clave));
    return;
  }
  if (usaR2()) {
    await s3().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: clave }));
    return;
  }
  await rm(rutaLocal(clave), { force: true });
}

/** Con R2 devuelve una URL firmada de 2 minutos; en local, null (se sirve por la ruta protegida). */
export async function urlFirmada(clave: string): Promise<string | null> {
  if (!usaR2()) return null;
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: clave }), { expiresIn: 120 });
}
