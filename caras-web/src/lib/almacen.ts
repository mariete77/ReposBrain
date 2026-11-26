import "server-only";
import { GetObjectCommand, DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Dónde se guardan las fotos. ALMACEN=local | r2
 *   local → .data/fotos (desarrollo)
 *   r2    → Cloudflare R2 privado (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
 *           R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_JURISDICCION=eu)
 * Las claves son UUID: nunca el nombre original del fichero.
 */
const DIR_LOCAL = path.join(process.cwd(), ".data", "fotos");

function usaR2() {
  return process.env.ALMACEN === "r2";
}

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
  if (usaR2()) {
    const r = await s3().send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: clave }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  return readFile(rutaLocal(clave));
}

export async function borrar(clave: string): Promise<void> {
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
