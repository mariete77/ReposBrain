"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ENLACES = [
  { href: "/", texto: "Buscar", activo: (p: string) => p === "/" },
  { href: "/proyectos", texto: "Proyectos", activo: (p: string) => p.startsWith("/proyectos") || p.startsWith("/fotos") || p.startsWith("/sujetos") },
  { href: "/rasgos", texto: "Rasgos", activo: (p: string) => p.startsWith("/rasgos") },
];

export function Navegacion() {
  const ruta = usePathname();
  return (
    <ul className="flex items-center gap-1 rounded-full border border-borde bg-superficie/70 p-1 text-sm">
      {ENLACES.map((e) => {
        const activo = e.activo(ruta);
        return (
          <li key={e.href}>
            <Link href={e.href} aria-current={activo ? "page" : undefined}
              className={`block rounded-full px-3.5 py-1.5 transition ${activo ? "bg-acento text-acento-texto" : "text-suave hover:bg-chip hover:text-texto"}`}>
              {e.texto}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
