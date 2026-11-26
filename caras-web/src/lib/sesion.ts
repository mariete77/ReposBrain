import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** Comprueba la sesión en el servidor. Se llama en cada página, acción y ruta protegida. */
export async function usuarioActual() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s?.user ?? null;
}

export async function exigirUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  return u;
}
