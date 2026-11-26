"use client";

import { useRouter } from "next/navigation";
import { authCliente } from "@/lib/auth-cliente";

export function BotonSalir() {
  const router = useRouter();
  return (
    <button
      className="text-sm text-suave hover:underline"
      onClick={async () => {
        await authCliente.signOut();
        router.replace("/login");
        router.refresh();
      }}
    >
      Salir
    </button>
  );
}
