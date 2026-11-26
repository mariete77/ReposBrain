import Link from "next/link";
import { exigirUsuario } from "@/lib/sesion";
import { BotonSalir } from "@/componentes/boton-salir";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const u = await exigirUsuario();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-borde bg-superficie/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <Link href="/" className="text-lg font-semibold">Caras</Link>
          <Link href="/" className="text-sm hover:underline">Buscar</Link>
          <Link href="/proyectos" className="text-sm hover:underline">Proyectos</Link>
          <Link href="/rasgos" className="text-sm hover:underline">Rasgos</Link>
          <span className="ml-auto hidden text-sm text-suave sm:inline">{u.email}</span>
          <BotonSalir />
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
