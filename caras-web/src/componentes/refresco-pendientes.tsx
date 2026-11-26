"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Mientras haya fotos analizándose, pregunta su estado cada 3 s y refresca al terminar. */
export function RefrescoPendientes({ ids }: { ids: string[] }) {
  const router = useRouter();
  const clave = ids.join(",");
  useEffect(() => {
    if (!clave) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/estado?ids=${clave}`);
      if (!r.ok) return;
      const estados = (await r.json()) as Record<string, string>;
      if (Object.values(estados).some((e) => e === "hecho" || e === "error")) router.refresh();
    }, 3000);
    return () => clearInterval(t);
  }, [clave, router]);
  return null;
}
