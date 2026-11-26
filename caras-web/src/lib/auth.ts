import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { db, schema } from "@/db";
import { registrar } from "./auditoria";
import { enviarEmail, htmlCodigo } from "./email";

/**
 * Acceso: contraseña + código de 6 dígitos por email EN CADA ENTRADA.
 * - Sin registro público (la cuenta la crea `npm run crear-usuario`).
 * - Sin "recordar este dispositivo": el código se pide siempre.
 * - Límites de intentos guardados en la BD (sirven en serverless).
 */
export const auth = betterAuth({
  appName: "Sujetos",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      twoFactor: schema.twoFactor,
      rateLimit: schema.rateLimit,
    },
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: process.env.CARAS_PERMITIR_ALTA !== "1",
    minPasswordLength: 12,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
  },
  session: {
    expiresIn: 60 * 60 * 8, // 8 h
    updateAge: 60 * 30,
    cookieCache: { enabled: false },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 300, max: 5 },
      "/two-factor/send-otp": { window: 300, max: 5 },
      "/two-factor/verify-otp": { window: 300, max: 10 },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
  },
  plugins: [
    twoFactor({
      issuer: "Sujetos",
      otpOptions: {
        period: 5,
        digits: 6,
        allowedAttempts: 5,
        storeOTP: "hashed",
        async sendOTP({ user, otp }) {
          await enviarEmail({
            para: user.email,
            asunto: `Tu código de acceso a Sujetos: ${otp}`,
            texto: `Tu código para entrar en Sujetos es ${otp}. Caduca en 5 minutos.`,
            html: htmlCodigo(otp),
          });
        },
      },
      accountLockout: { enabled: true, maxFailedAttempts: 5, durationSeconds: 15 * 60 },
    }),
    nextCookies(),
  ],
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const ip = ctx.request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
      if (ctx.path === "/two-factor/verify-otp" && ctx.context.newSession) {
        const u = ctx.context.newSession.user;
        await registrar({ userId: u.id, accion: "entrada", ip });
        if (process.env.CARAS_AVISO_ENTRADA !== "0") {
          await enviarEmail({
            para: u.email,
            asunto: "Nuevo acceso a Sujetos",
            texto: `Se ha entrado en tu cuenta de Sujetos el ${new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}${ip ? ` desde la IP ${ip}` : ""}. Si no has sido tú, cambia la contraseña.`,
          }).catch((e) => console.error("Aviso de entrada no enviado:", e));
        }
      }
      if (ctx.path === "/sign-in/email" && ctx.context.returned instanceof Error) {
        await registrar({ accion: "entrada_fallida", objeto: String(ctx.body?.email ?? ""), ip });
      }
    }),
  },
});

export type Sesion = typeof auth.$Infer.Session;
