/**
 * Crea (o actualiza la contraseña de) la cuenta del cliente y activa el código por email.
 *
 *   npm run crear-usuario -- --email cliente@uni.es --nombre "Nombre"
 *
 * La contraseña se pide por la terminal (no queda en el historial). También se
 * puede pasar con la variable CARAS_CLAVE para automatizar.
 */
import "./cargar-env";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { eq } from "drizzle-orm";

function arg(nombre: string) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function pedirClave(): Promise<string> {
  if (process.env.CARAS_CLAVE) return process.env.CARAS_CLAVE;
  const rl = createInterface({ input: stdin, output: stdout });
  const a = await rl.question("Contraseña (mín. 12 caracteres): ");
  const b = await rl.question("Repítela: ");
  rl.close();
  if (a !== b) throw new Error("Las contraseñas no coinciden.");
  return a;
}

async function main() {
  const email = arg("email")?.toLowerCase();
  const nombre = arg("nombre") ?? "Cliente";
  if (!email) throw new Error("Uso: npm run crear-usuario -- --email cliente@uni.es --nombre \"Nombre\"");
  const clave = await pedirClave();
  if (clave.length < 12) throw new Error("La contraseña debe tener al menos 12 caracteres.");

  // Permite el alta SOLO dentro de este script.
  process.env.CARAS_PERMITIR_ALTA = "1";
  const { db, schema } = await import("../src/db");
  const { auth } = await import("../src/lib/auth");
  const ctx = await auth.$context;

  let [u] = await db.select().from(schema.user).where(eq(schema.user.email, email));
  if (!u) {
    await auth.api.signUpEmail({ body: { email, password: clave, name: nombre } });
    [u] = await db.select().from(schema.user).where(eq(schema.user.email, email));
    console.log(`✓ Cuenta creada: ${email}`);
  } else {
    const hash = await ctx.password.hash(clave);
    await db.update(schema.account).set({ password: hash }).where(eq(schema.account.userId, u.id));
    await db.delete(schema.session).where(eq(schema.session.userId, u.id));
    console.log(`✓ Contraseña actualizada y sesiones cerradas: ${email}`);
  }
  await db
    .update(schema.user)
    .set({ twoFactorEnabled: true, emailVerified: true, name: nombre })
    .where(eq(schema.user.id, u.id));
  console.log("✓ Código por email activado: se pedirá en cada entrada.");
  process.exit(0);
}

main().catch((e) => {
  console.error("✗", e instanceof Error ? e.message : e);
  process.exit(1);
});
