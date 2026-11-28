import "server-only";
import { type DefRasgo, valoresPermitidos } from "./rasgos";

/**
 * Motor de visión. Habla con cualquier API compatible con OpenAI
 * (/chat/completions con imágenes): Gemini (endpoint OpenAI de Google o
 * Vertex AI en región UE), OpenAI/Azure, opencode Zen para desarrollo…
 *
 *   VISION_PROVEEDOR=openai | simulado
 *   VISION_BASE_URL=https://…/v1          (sin /chat/completions)
 *   VISION_API_KEY=…
 *   VISION_MODELO=…
 *
 * Con "simulado" (o sin clave) no se llama a nadie: todo sale "no visible".
 * Sirve para probar la web sin gastar ni enviar fotos fuera.
 */
export const VERSION_PROMPT = "v1-2026-11";

export function construirPrompt(defs: DefRasgo[]): string {
  const lineas = defs.map((d) => {
    const vals = valoresPermitidos(d).join(" | ");
    const tipo = d.tipo === "multiple" ? "lista con 0 o más de" : "uno de";
    const ayuda = d.ayuda ? ` — ${d.ayuda}` : "";
    return `- "${d.clave}" (${d.nombre}): ${tipo} [${vals}]${ayuda}`;
  });
  return [
    "Eres un asistente que describe rasgos físicos VISIBLES de la persona principal de la foto, para un catálogo docente.",
    "Responde SOLO con un objeto JSON, sin markdown, con esta forma:",
    '{"rasgos": {"<clave>": {"v": <valor>, "c": <confianza 0-1>}}, "descripcion": "<una frase en español>"}',
    "",
    "Rasgos (usa EXACTAMENTE estas claves y estos valores):",
    ...lineas,
    "",
    "Reglas:",
    '- Si un rasgo no se ve con claridad, usa "no_visible" (o lista vacía) y confianza baja. Mejor "no_visible" que inventar.',
    "- c es tu confianza real entre 0 y 1.",
    "- NO describas ni deduzcas origen étnico o racial, color de piel, religión, orientación sexual, ideología, salud, discapacidad ni emociones. No identifiques a la persona.",
    "- La descripción: rasgos físicos visibles, neutra, máximo 30 palabras.",
  ].join("\n");
}

export type ResultadoVision = {
  rasgos: unknown;
  descripcion: string | null;
  modelo: string;
  bruto: unknown;
};

export function visionConfigurada(): boolean {
  return (process.env.VISION_PROVEEDOR ?? "simulado") !== "simulado" && !!process.env.VISION_API_KEY;
}

export async function analizarImagen(jpeg: Buffer, defs: DefRasgo[]): Promise<ResultadoVision> {
  if (!visionConfigurada()) {
    return { rasgos: {}, descripcion: null, modelo: "simulado", bruto: null };
  }
  const base = (process.env.VISION_BASE_URL ?? "").replace(/\/+$/, "");
  const modelo = process.env.VISION_MODELO ?? "";
  if (!base || !modelo) throw new Error("Faltan VISION_BASE_URL o VISION_MODELO.");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.VISION_API_KEY}`,
    Accept: "application/json",
  };
  // El gateway de opencode (Cloudflare) rechaza clientes sin UA de navegador.
  if (base.includes("opencode.ai")) {
    headers["User-Agent"] =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    headers["x-opencode-session"] = process.env.VISION_SESION ?? "caras-dev";
  }

  const esOpenRouter = base.includes("openrouter.ai");
  if (esOpenRouter) headers["X-Title"] = "Sujetos";

  const cuerpo = {
    model: modelo,
    // OpenRouter: solo proveedores que no guardan ni entrenan con las fotos.
    ...(esOpenRouter ? { provider: { data_collection: "deny", zdr: true } } : {}),
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: construirPrompt(defs) },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpeg.toString("base64")}` } },
        ],
      },
    ],
  };

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const txt = (await res.text()).slice(0, 300);
    throw new Error(`La IA respondió ${res.status}: ${txt}`);
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[]; model?: string };
  const texto = json.choices?.[0]?.message?.content ?? "";
  const m = texto.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("La IA no devolvió JSON.");
  const datos = JSON.parse(m[0]) as { rasgos?: unknown; descripcion?: unknown };
  return {
    rasgos: datos.rasgos ?? {},
    descripcion: typeof datos.descripcion === "string" ? datos.descripcion.slice(0, 400) : null,
    modelo: json.model ?? modelo,
    bruto: datos,
  };
}
