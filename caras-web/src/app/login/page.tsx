"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authCliente } from "@/lib/auth-cliente";
import { CodigoOtp } from "@/componentes/codigo-otp";
import { Retrato, RETRATOS } from "@/componentes/retrato";

type Paso = "clave" | "codigo";

function Mosaico() {
  return (
    <div className="escalonado grid grid-cols-3 gap-3">
      {RETRATOS.map((p, i) => (
        <figure key={i} className={`tarjeta relative overflow-hidden p-2.5 ${i % 2 ? "mt-6" : ""}`}>
          <Retrato r={p.r} className="mx-auto h-auto w-4/5" />
          <figcaption className="mt-2 flex flex-wrap gap-1">
            {p.etiquetas.map((e) => (
              <span key={e} className="rounded-full bg-chip px-2 py-0.5 text-[11px] text-suave">{e}</span>
            ))}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function Login() {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>("clave");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [espera, setEspera] = useState(0);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function enviarCodigo() {
    const { error } = await authCliente.twoFactor.sendOtp({});
    if (error) throw new Error(error.status === 429 ? "Demasiados envíos. Espera unos minutos." : "No se pudo enviar el código.");
    setEspera(30);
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
      await authCliente.signOut();
      setError("Esta cuenta no tiene activado el código por email. Contacta con el administrador.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setCargando(false);
    }
  }

  async function verificar(c = codigo) {
    if (c.length !== 6) return;
    setError(null);
    setCargando(true);
    try {
      const { error } = await authCliente.twoFactor.verifyOtp({ code: c, trustDevice: false });
      if (error) {
        setError(error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "Código incorrecto o caducado.");
        setCodigo("");
        return;
      }
      router.replace("/");
      router.refresh();
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="fondo-halo grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      {/* Panel visual (escritorio) */}
      <section className="relative hidden h-svh overflow-hidden border-r border-borde px-12 py-10 lg:flex lg:flex-col lg:justify-between" aria-hidden>
        <p className="titulo-display flex items-center gap-2 text-2xl"><span className="grid size-8 place-items-center rounded-xl bg-acento text-sm text-acento-texto">S</span>Sujetos</p>
        <div className="max-w-xl py-6">
          <h2 className="titulo-display text-5xl leading-[1.05] xl:text-6xl">
            Cada rasgo,<br />
            <em className="text-acento">a un clic.</em>
          </h2>
          <p className="mt-4 max-w-md text-suave">
            Sube tus fotos, deja que la IA describa lo que se ve y encuentra al instante las que tienen barba, ojos azules o gafas.
          </p>
          <div className="mt-8 max-w-md">
            <Mosaico />
          </div>
        </div>
        <p className="text-xs text-suave">Catálogo privado · Datos alojados en la UE</p>
      </section>

      {/* Formulario */}
      <section className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <p className="titulo-display mb-6 flex items-center gap-2 text-xl lg:hidden">
          <span className="grid size-8 place-items-center rounded-xl bg-acento text-sm text-acento-texto" aria-hidden>S</span>Sujetos
        </p>
        <div className="mb-8 flex items-end gap-2 lg:hidden" aria-hidden>
          {RETRATOS.slice(0, 3).map((p, i) => (
            <div key={i} className={`tarjeta w-20 p-2 ${i === 1 ? "-translate-y-3" : ""}`}><Retrato r={p.r} /></div>
          ))}
        </div>

        <div className="aparece w-full max-w-sm">
                    <h1 className="titulo-display mt-1 text-3xl lg:text-4xl">
            {paso === "clave" ? "Hola de nuevo" : "Revisa tu email"}
          </h1>
          <p className="mt-2 text-sm text-suave">
            {paso === "clave"
              ? "Entra con tu email y contraseña. Después te enviaremos un código."
              : <>Hemos enviado un código de 6 dígitos a <b className="text-texto">{email}</b>. Caduca en 5 minutos.</>}
          </p>

          {/* Indicador de pasos */}
          <ol className="mt-6 flex items-center gap-3 text-xs" aria-label="Pasos">
            {["Contraseña", "Código"].map((t, i) => {
              const activo = (paso === "clave" ? 0 : 1) >= i;
              return (
                <li key={t} className="flex items-center gap-2" aria-current={(paso === "clave" ? 0 : 1) === i ? "step" : undefined}>
                  <span className={`grid size-6 place-items-center rounded-full border text-[11px] transition ${activo ? "border-acento bg-acento text-acento-texto" : "border-borde text-suave"}`}>{i + 1}</span>
                  <span className={activo ? "" : "text-suave"}>{t}</span>
                  {i === 0 && <span className={`h-px w-8 transition ${paso === "codigo" ? "bg-acento" : "bg-borde"}`} />}
                </li>
              );
            })}
          </ol>

          {paso === "clave" ? (
            <form onSubmit={entrar} className="mt-6 space-y-4">
              <div>
                <label className="etiqueta" htmlFor="email">Email</label>
                <input id="email" type="email" autoComplete="username" required className="campo py-3" placeholder="nombre@universidad.es"
                  value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="etiqueta" htmlFor="clave">Contraseña</label>
                <div className="relative">
                  <input id="clave" type={verClave ? "text" : "password"} autoComplete="current-password" required className="campo py-3 pr-20"
                    value={clave} onChange={(e) => setClave(e.target.value)} />
                  <button type="button" className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs text-suave hover:bg-chip"
                    aria-pressed={verClave} onClick={() => setVerClave((v) => !v)}>
                    {verClave ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
              </div>
              <button className="boton w-full py-3" disabled={cargando}>
                {cargando ? "Comprobando…" : "Continuar →"}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); verificar(); }} className="mt-6 space-y-4">
              <CodigoOtp valor={codigo} deshabilitado={cargando}
                onCambio={(v) => { setCodigo(v); if (v.length === 6) verificar(v); }} />
              <button className="boton w-full py-3" disabled={cargando || codigo.length !== 6}>
                {cargando ? "Verificando…" : "Entrar"}
              </button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" className="text-suave underline-offset-4 hover:underline"
                  onClick={() => { setPaso("clave"); setCodigo(""); setError(null); }}>
                  ← Volver
                </button>
                <button type="button" className="text-acento underline-offset-4 hover:underline disabled:text-suave disabled:no-underline"
                  disabled={cargando || espera > 0} onClick={() => enviarCodigo().catch((e) => setError(e.message))}>
                  {espera > 0 ? `Reenviar en ${espera} s` : "Reenviar código"}
                </button>
              </div>
            </form>
          )}

          <p role="alert" aria-live="polite" className="mt-4 min-h-5 text-sm text-peligro">{error}</p>

          <p className="mt-6 flex items-center gap-2 text-xs text-suave">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            Acceso protegido con doble verificación.
          </p>
        </div>
      </section>
    </main>
  );
}
