import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { leer, urlFirmada } from "@/lib/almacen";
import { usuarioActual } from "@/lib/sesion";

/** Sirve la foto SOLO con sesión. ?t=m → miniatura. Con R2 redirige a una URL firmada de 2 min. */
export async function GET(req: Request, ctx: RouteContext<"/api/imagen/[id]">) {
  const u = await usuarioActual();
  if (!u) return new NextResponse("No autorizado", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("No encontrado", { status: 404 });

  const [foto] = await db
    .select({ img: schema.fotos.claveImagen, mini: schema.fotos.claveMiniatura })
    .from(schema.fotos)
    .where(eq(schema.fotos.id, id));
  if (!foto) return new NextResponse("No encontrado", { status: 404 });

  const clave = new URL(req.url).searchParams.get("t") === "m" ? foto.mini : foto.img;
  const firmada = await urlFirmada(clave);
  if (firmada) return NextResponse.redirect(firmada, { headers: { "Cache-Control": "private, no-store" } });

  const datos = await leer(clave);
  return new NextResponse(new Uint8Array(datos), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
