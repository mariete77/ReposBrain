import type { RasgosFoto, TipoRasgo, ValorRasgo } from "@/db/schema";

export const NO_VISIBLE = "no_visible";

export type DefRasgo = {
  clave: string;
  nombre: string;
  tipo: TipoRasgo;
  opciones: string[];
  ayuda?: string | null;
};

/** Catálogo inicial. El cliente puede añadir, editar o desactivar rasgos desde /rasgos. */
export const RASGOS_INICIALES: (DefRasgo & { orden: number })[] = [
  { clave: "genero", nombre: "Género (aparente)", tipo: "opciones", opciones: ["hombre", "mujer", "no_claro"], orden: 10,
    ayuda: "Presentación de género aparente en la foto. Si hay duda, no_claro." },
  { clave: "edad", nombre: "Edad aproximada", tipo: "opciones", opciones: ["nino", "adolescente", "18_30", "31_45", "46_60", "mas_60"], orden: 20 },
  { clave: "pelo_longitud", nombre: "Largo del pelo", tipo: "opciones", opciones: ["rapado", "corto", "medio", "largo"], orden: 30 },
  { clave: "pelo_color", nombre: "Color del pelo", tipo: "opciones", opciones: ["negro", "castano_oscuro", "castano_claro", "rubio", "pelirrojo", "canoso", "blanco", "tenido"], orden: 40 },
  { clave: "calvicie", nombre: "Calvicie", tipo: "opciones", opciones: ["ninguna", "entradas", "coronilla", "total"], orden: 50,
    ayuda: "Si lleva gorro o la cabeza tapada, no_visible." },
  { clave: "vello_facial", nombre: "Vello facial", tipo: "opciones", opciones: ["ninguno", "barba_incipiente", "bigote", "perilla", "barba_corta", "barba_larga"], orden: 60 },
  { clave: "color_ojos", nombre: "Color de ojos", tipo: "opciones", opciones: ["marron", "azul", "verde", "gris", "avellana"], orden: 70,
    ayuda: "Solo si los ojos se ven con claridad; con gafas de sol o lejos, no_visible." },
  { clave: "gafas", nombre: "Gafas", tipo: "opciones", opciones: ["ninguna", "graduadas", "de_sol"], orden: 80 },
  { clave: "cejas", nombre: "Cejas", tipo: "opciones", opciones: ["finas", "normales", "pobladas"], orden: 90 },
  { clave: "pecas", nombre: "Pecas", tipo: "si_no", opciones: [], orden: 100 },
  { clave: "marcas", nombre: "Marcas en la piel", tipo: "multiple", opciones: ["cicatriz", "tatuaje", "lunar_visible", "piercing", "arrugas_marcadas"], orden: 110,
    ayuda: "Solo marcas claramente visibles en la cara o el cuello." },
  { clave: "accesorios", nombre: "Accesorios", tipo: "multiple", opciones: ["gorro_o_sombrero", "pendientes", "collar", "panuelo", "auriculares", "mascarilla"], orden: 120 },
];

/** Valores permitidos de un rasgo (para la IA y para validar). */
export function valoresPermitidos(def: DefRasgo): string[] {
  if (def.tipo === "si_no") return ["si", "no", NO_VISIBLE];
  if (def.tipo === "opciones") return [...def.opciones, NO_VISIBLE];
  return def.opciones;
}

/**
 * Categorías que NO se pueden inferir de una cara (AI Act art. 5.1.g y RGPD art. 9):
 * origen racial o étnico, religión, orientación sexual, opiniones políticas,
 * afiliación sindical, salud/discapacidad. También emociones y juicios de valor.
 */
const PROHIBIDAS = [
  "raza", "racial", "etnia", "etnic", "origen", "nacionalidad", "color_de_piel", "color_piel", "tono_de_piel", "tono_piel",
  "religion", "creencia", "orientacion", "sexual", "gay", "lesbiana", "politic", "ideologia", "sindic",
  "salud", "enfermedad", "discapacidad", "minusvalia", "emocion", "estado_de_animo", "animo", "felicidad", "tristeza",
  "atractivo", "belleza", "guapo", "feo", "confiable", "peligros", "criminal", "inteligencia", "personalidad",
];

export function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Devuelve el motivo si el rasgo toca una categoría prohibida, o null si está bien. */
export function motivoProhibido(def: { clave: string; nombre: string; opciones: string[]; ayuda?: string | null }): string | null {
  const textos = [def.clave, def.nombre, def.ayuda ?? "", ...def.opciones].map(normalizar);
  for (const t of textos) {
    for (const p of PROHIBIDAS) {
      if (t.includes(p)) {
        return `"${t}" entra en una categoría que la ley no permite inferir de una cara (origen étnico, religión, orientación, ideología, salud, emociones o juicios de valor).`;
      }
    }
  }
  return null;
}

/** Valida y limpia lo que devuelve la IA: solo rasgos del catálogo y valores permitidos. */
export function limpiarRespuestaIa(defs: DefRasgo[], bruto: unknown): RasgosFoto {
  const salida: RasgosFoto = {};
  const obj = (bruto && typeof bruto === "object" ? (bruto as Record<string, unknown>) : {}) as Record<string, unknown>;
  for (const def of defs) {
    const permitidos = valoresPermitidos(def);
    const entrada = obj[def.clave] as { v?: unknown; c?: unknown } | undefined;
    const c = typeof entrada?.c === "number" && entrada.c >= 0 && entrada.c <= 1 ? entrada.c : 0.5;
    if (def.tipo === "multiple") {
      const lista = Array.isArray(entrada?.v) ? entrada!.v : [];
      const v = lista.map((x) => normalizar(String(x))).filter((x) => permitidos.includes(x));
      salida[def.clave] = { v: [...new Set(v)], c: entrada ? c : 0, src: "ia" };
    } else {
      const v = normalizar(String(entrada?.v ?? ""));
      salida[def.clave] = permitidos.includes(v) ? { v, c, src: "ia" } : { v: NO_VISIBLE, c: 0, src: "ia" };
    }
  }
  return salida;
}

/** Al re-analizar, lo corregido a mano se respeta. */
export function fusionarRasgos(anteriores: RasgosFoto, nuevos: RasgosFoto): RasgosFoto {
  const r: RasgosFoto = { ...nuevos };
  for (const [k, val] of Object.entries(anteriores)) {
    if (val.src === "manual") r[k] = val;
  }
  return r;
}

export function confianzaMedia(r: RasgosFoto): number | null {
  const vals = Object.values(r).map((x: ValorRasgo) => x.c);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

/** Texto bonito para un valor guardado ("castano_oscuro" → "castaño oscuro"). */
const ETIQUETAS: Record<string, string> = {
  si: "sí", no: "no", no_visible: "no visible", no_claro: "no claro", nino: "niño", mas_60: "más de 60",
  "18_30": "18-30", "31_45": "31-45", "46_60": "46-60",
  castano_oscuro: "castaño oscuro", castano_claro: "castaño claro", tenido: "teñido", marron: "marrón",
  de_sol: "de sol", panuelo: "pañuelo", lunar_visible: "lunar visible", gorro_o_sombrero: "gorro o sombrero",
};
export function etiqueta(v: string): string {
  return ETIQUETAS[v] ?? v.replace(/_/g, " ");
}
