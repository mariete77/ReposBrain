# Sujetos (web)

Catálogo privado de fotos para uso docente. El cliente sube fotos, les pone nombre
("Foto 1"…), una IA describe los rasgos físicos visibles y luego se filtra:
**Barba + Ojos azules + Hombre** → todas las fotos que lo cumplen.

- **Solo describe rasgos**, no reconoce ni identifica personas.
- **Rasgos ampliables** desde la pantalla *Rasgos*, sin tocar código. Se bloquean
  las categorías que la ley no permite inferir (origen étnico, color de piel,
  religión, orientación, ideología, salud, emociones…).
- **Acceso:** contraseña + código de 6 dígitos por email **en cada entrada**. Sin registro
  público, 5 intentos máximo, aviso por email en cada acceso, sesiones de 8 h.
- **Fotos:** se re-codifican al subirlas (se quitan EXIF y GPS), se sirven solo con
  sesión y no aparecen en buscadores.

## Stack

Next.js 16 · Neon (Postgres) + Drizzle · Better Auth (2FA por email) · sharp ·
fotos dentro de Neon (o Cloudflare R2) · IA de visión por API compatible con OpenAI.

## Desarrollo local (sin cuentas)

```bash
npm install
cp .env.example .env.local        # y rellena BETTER_AUTH_SECRET
npm run db:local                  # terminal 1: Postgres local en :5433 (Ctrl+C para cerrar)
npm run migrar                    # crea las tablas y los rasgos iniciales
npm run crear-usuario -- --email cliente@uni.es --nombre "Nombre"
npm run dev                       # terminal 2: http://localhost:3000
```

Con `EMAIL_PROVEEDOR=consola`, el código de acceso sale en la terminal de `npm run dev`.
Con `VISION_PROVEEDOR=simulado`, no se envían fotos a ninguna IA y los rasgos se rellenan a mano.

## Pasar a producción

1. **Neon:** proyecto en región UE (Frankfurt). Pon su `DATABASE_URL` y ejecuta `npm run migrar`.
2. **Email:** `EMAIL_PROVEEDOR=smtp` (Gmail con contraseña de aplicación), `emailjs` o `resend`.
3. **IA:** `VISION_PROVEEDOR=openai`, `VISION_BASE_URL`, `VISION_API_KEY` y `VISION_MODELO`.
   Para fotos reales, usa un proveedor con contrato de tratamiento de datos, sin
   entrenamiento con tus datos y con procesamiento en la UE (p. ej. Gemini en Vertex AI, región europe-west).
   En uso: Gemini de pago (AI Studio), `VISION_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `VISION_MODELO=gemini-3.8-flash` (~9 s/foto). El plan gratuito no se puede usar con usuarios en la UE.
   El gateway de opencode Zen solo vale para pruebas.
4. **Fotos:** por defecto (`ALMACEN=bd`) se guardan dentro de Neon (~340 KB por foto; 500 fotos ≈ 170 MB). Si el catálogo crece mucho, `ALMACEN=r2` con un bucket privado en jurisdicción UE.
5. **Vercel:** plan Pro (el gratuito no permite uso comercial). Añade todas las variables de `.env.example`.
6. Crea la cuenta del cliente con `npm run crear-usuario` apuntando a la `DATABASE_URL` de Neon.

## Estructura

| Ruta | Qué hace |
|---|---|
| `src/db/schema.ts` | Tablas: auth, `rasgos` (catálogo), `proyectos`, `fotos` (rasgos en JSONB con índice GIN), `auditoria` |
| `src/lib/auth.ts` | Contraseña + código por email, límites de intentos, aviso de acceso |
| `src/lib/vision.ts` | Prompt generado desde el catálogo y llamada a la IA |
| `src/lib/rasgos.ts` | Catálogo inicial, validación de la respuesta y categorías prohibidas |
| `src/lib/filtros.ts` | Filtros (OR dentro de un rasgo, AND entre rasgos) |
| `src/app/api/subir` | Subida de una foto → re-codifica → guarda → analiza en segundo plano |
| `src/app/api/imagen/[id]` | Sirve la foto solo con sesión (R2: URL firmada de 2 min) |

Lo corregido a mano nunca se sobrescribe al re-analizar. Cada análisis guarda el
modelo y la versión del prompt.
