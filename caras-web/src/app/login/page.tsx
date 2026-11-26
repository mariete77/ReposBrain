"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authCliente } from "@/lib/auth-cliente";

type Paso = "clave" | "codigo";

export default function Login() {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>("clave");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviarCodigo() {
    const { error } = await authCliente.twoFactor.sendOtp({});
    if (error) throw new Error(error.message ?? "No se pudo enviar el código.");
    setAviso(`Te hemos enviado un código a ${email}. Caduca en 5 minutos.`);
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const { data, error } = await authCliente.signIn.email({ email, password: clave });
      if (error) {
        setError(error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "Email o contraseña incorrectos.");
        return;
      }
      if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
        await enviarCodigo();
        setPaso("codigo");
        return;
      }
      // Sin 2FA activada no se deja entrar: la cuenta debe crearse con el script.
      await authCliente.signOut();
      setError("Esta cuenta no tiene activado el código por email. Contacta con el administrador.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setCargando(false);
    }
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const { error } = await authCliente.twoFactor.verifyOtp({ code: codigo.trim(), trustDevice: false });
      if (error) {
        setError(error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "Código incorrecto o caducado.");
        return;
      }
      router.replace("/");
      router.refresh();
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="tarjeta w-full max-w-sm p-6 shadow-sm">
        <h1 className="text-2xl font-semibold">Caras</h1>
        <p className="mt-1 text-sm text-suave">
          {paso === "clave" ? "Acceso privado." : "Paso 2 de 2: código de verificación."}
        </p>

        {paso === "clave" ? (
          <form onSubmit={entrar} className="mt-6 space-y-4">
            <div>
              <label className="etiqueta" htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="username" required className="campo"
                value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="etiqueta" htmlFor="clave">Contraseña</label>
              <input id="clave" type="password" autoComplete="current-password" required className="campo"
                value={clave} onChange={(e) => setClave(e.target.value)} />
            </div>
            <button className="boton w-full" disabled={cargando}>{cargando ? "Comprobando…" : "Continuar"}</button>
          </form>
        ) : (
          <form onSubmit={verificar} className="mt-6 space-y-4">
            {aviso && <p className="rounded-lg bg-chip p-3 text-sm">{aviso}</p>}
            <div>
              <label className="etiqueta" htmlFor="codigo">Código de 6 dígitos</label>
              <input id="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                required autoFocus className="campo text-center text-2xl tracking-[0.5em]"
                value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} />
            </div>
            <button className="boton w-full" disabled={cargando || codigo.length !== 6}>
              {cargando ? "Verificando…" : "Entrar"}
            </button>
            <button type="button" className="w-full text-sm text-suave underline" disabled={cargando}
              onClick={() => enviarCodigo().catch((e) => setError(e.message))}>
              Reenviar código
            </button>
          </form>
        )}

        {error && <p role="alert" className="mt-4 text-sm text-peligro">{error}</p>}
      </div>
    </main>
  );
}
