import { db, schema } from "@/db";

export async function registrar(e: {
  userId?: string | null;
  accion: string;
  objeto?: string | null;
  detalle?: unknown;
  ip?: string | null;
}) {
  try {
    await db.insert(schema.auditoria).values({
      userId: e.userId ?? null,
      accion: e.accion,
      objeto: e.objeto ?? null,
      detalle: e.detalle ?? null,
      ip: e.ip ?? null,
    });
  } catch (err) {
    console.error("No se pudo registrar en auditoría:", err);
  }
}
