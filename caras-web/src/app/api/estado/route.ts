import { inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { usuarioActual } from "@/lib/sesion";

/** Estado de análisis de varias fotos: ?ids=a,b,c */
export async function GET(req: Request) {
  const u = await usuarioActual();
  if (!u) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const ids = (new URL(req.url).searchParams.get("ids") ?? "")
    .split(",")
    .filter((x) => /^[0-9a-f-]{36}$/i.test(x))
    .slice(0, 200);
  if (!ids.length) return NextResponse.json({});
  const filas = await db
    .select({ id: schema.fotos.id, estado: schema.fotos.estado })
    .from(schema.fotos)
    .where(inArray(schema.fotos.id, ids));
  return NextResponse.json(Object.fromEntries(filas.map((f) => [f.id, f.estado])));
}
