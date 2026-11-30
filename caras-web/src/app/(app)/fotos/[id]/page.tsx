import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { rasgosActivos } from "@/lib/analisis";
import { registrar } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/sesion";
import { FormFoto } from "@/componentes/form-foto";
import { RefrescoPendientes } from "@/componentes/refresco-pendientes";
import { SelectorSujeto } from "@/componentes/sujetos";

export default async function Foto({ params }: PageProps<"/fotos/[id]">) {
  const u = await exigirUsuario();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [foto] = await db
    .select({ f: schema.fotos, proyecto: schema.proyectos.nombre, sujeto: schema.sujetos.nombre })
    .from(schema.fotos)
    .innerJoin(schema.proyectos, eq(schema.proyectos.id, schema.fotos.proyectoId))
    .leftJoin(schema.sujetos, eq(schema.sujetos.id, schema.fotos.sujetoId))
    .where(eq(schema.fotos.id, id));
  if (!foto) notFound();
  const defs = await rasgosActivos();
  const sujetos = await db
    .select({ id: schema.sujetos.id, nombre: schema.sujetos.nombre })
    .from(schema.sujetos)
    .where(eq(schema.sujetos.proyectoId, foto.f.proyectoId))
    .orderBy(asc(schema.sujetos.nombre));
  await registrar({ userId: u.id, accion: "ver_foto", objeto: id });
  const f = foto.f;
  const enCurso = f.estado === "pendiente" || f.estado === "analizando";

  return (
    <div className="space-y-4">
      <RefrescoPendientes ids={enCurso ? [f.id] : []} />
      <nav className="text-sm text-suave">
        <Link href={`/proyectos/${f.proyectoId}`} className="hover:underline">← {foto.proyecto}</Link>
        {foto.f.sujetoId && (
          <>
            <span aria-hidden> · </span>
            <Link href={`/sujetos/${foto.f.sujetoId}`} className="hover:underline">Sujeto: {foto.sujeto}</Link>
          </>
        )}
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="tarjeta overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/imagen/${f.id}`} alt={f.nombre} width={f.ancho ?? undefined} height={f.alto ?? undefined}
            className="h-auto max-h-[80vh] w-full object-contain" />
          <div className="space-y-1 border-t border-borde p-3 text-xs text-suave">
            {enCurso && <p>Analizando con IA…</p>}
            {f.estado === "error" && <p className="text-peligro">Error al analizar: {f.error}</p>}
            {f.analizadaEn && (
              <p>
                Analizada el {f.analizadaEn.toLocaleString("es-ES", { timeZone: "Europe/Madrid" })} con {f.modelo} (prompt {f.versionPrompt})
                {f.confianzaMedia != null && ` · confianza media ${Math.round(f.confianzaMedia * 100)} %`}
              </p>
            )}
            {f.modelo === "simulado" && <p>Modo simulado: la IA no está configurada todavía, los rasgos se rellenan a mano.</p>}
          </div>
        </div>
        <div className="space-y-4">
          <SelectorSujeto fotoId={f.id} actual={f.sujetoId} sujetos={sujetos} />
          <FormFoto foto={f} defs={defs} />
        </div>
      </div>
    </div>
  );
}
