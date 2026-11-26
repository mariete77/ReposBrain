
/**
 * Envío de emails intercambiable. EMAIL_PROVEEDOR:
 *   consola  → lo escribe en la terminal (desarrollo)
 *   smtp     → cualquier SMTP; p. ej. Gmail con "contraseña de aplicación"
 *              (SMTP_HOST=smtp.gmail.com SMTP_PORT=465 SMTP_USER SMTP_PASS)
 *   resend   → RESEND_API_KEY (necesita dominio verificado para EMAIL_FROM)
 *   emailjs  → API REST desde el servidor con clave privada
 *              (EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY;
 *               la plantilla debe usar {{to_email}}, {{subject}} y {{message}})
 */
type Email = { para: string; asunto: string; texto: string; html?: string };

export async function enviarEmail(e: Email): Promise<void> {
  const proveedor = process.env.EMAIL_PROVEEDOR ?? "consola";
  const desde = process.env.EMAIL_FROM ?? "Sujetos <no-responder@localhost>";

  switch (proveedor) {
    case "smtp": {
      const nodemailer = await import("nodemailer");
      const puerto = Number(process.env.SMTP_PORT ?? 465);
      const t = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: puerto,
        secure: puerto === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await t.sendMail({ from: desde, to: e.para, subject: e.asunto, text: e.texto, html: e.html });
      return;
    }
    case "resend": {
      const { Resend } = await import("resend");
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: desde, to: e.para, subject: e.asunto, text: e.texto, html: e.html,
      });
      if (error) throw new Error(`Resend: ${error.message}`);
      return;
    }
    case "emailjs": {
      const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: process.env.EMAILJS_SERVICE_ID,
          template_id: process.env.EMAILJS_TEMPLATE_ID,
          user_id: process.env.EMAILJS_PUBLIC_KEY,
          accessToken: process.env.EMAILJS_PRIVATE_KEY,
          template_params: { to_email: e.para, subject: e.asunto, message: e.texto },
        }),
      });
      if (!res.ok) throw new Error(`EmailJS ${res.status}: ${await res.text()}`);
      return;
    }
    default: {
      if (process.env.NODE_ENV === "production") {
        throw new Error("EMAIL_PROVEEDOR=consola no se permite en producción.");
      }
      console.log(`\n📧 [email de desarrollo] para ${e.para}\n   ${e.asunto}\n   ${e.texto}\n`);
    }
  }
}

export function htmlCodigo(codigo: string): string {
  return `<div style="font-family:system-ui,sans-serif;max-width:420px">
  <p>Tu código para entrar en <b>Sujetos</b> es:</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:16px 0">${codigo}</p>
  <p style="color:#666">Caduca en 5 minutos y solo sirve una vez. Si no has intentado entrar, cambia tu contraseña.</p>
</div>`;
}
