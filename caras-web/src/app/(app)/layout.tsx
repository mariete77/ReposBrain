import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { BotonSalir } from "@/componentes/boton-salir";
import { Navegacion } from "@/componentes/navegacion";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const u = await exigirUsuario();
  const inicial = (u.name || u.email).trim().charAt(0).toUpperCase();
  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-20 border-b border-borde/70 bg-fondo/80 backdrop-blur-md">
        <nav aria-label="Principal" className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href="/" className="titulo-display flex items-center gap-2 text-xl">
            <span className="grid size-8 place-items-center rounded-xl bg-acento text-sm text-acento-texto" aria-hidden>S</span>
            Sujetos
          </Link>
          <div className="order-last w-full sm:order-none sm:ml-6 sm:w-auto">
            <Navegacion />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-right text-xs leading-tight text-suave md:block">
              {u.name}<br />{u.email}
            </span>
            <span className="grid size-9 place-items-center rounded-full bg-chip font-medium" aria-hidden>{inicial}</span>
            <BotonSalir />
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
