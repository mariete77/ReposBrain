import type { RasgosFoto, ValorRasgo } from "@/db/schema";
import { NO_VISIBLE, type DefRasgo } from "./rasgos";

/**
 * Cómo se combinan los rasgos de las fotos de un sujeto (función pura, sin BD):
 *  - En "opciones"/"si_no", si alguna foto lo tiene corregido a mano, gana ese valor (el de mayor
 *    confianza si hay varios; en empate, el primero).
 *  - Si no, en "opciones" y "si_no" gana el valor visible de mayor confianza; si
 *    todas las fotos lo dan por no visible (o no lo traen), el combinado es
 *    "no_visible".
 *  - En "multiple" se unen los valores de cada foto: los corregidos a mano siempre
 *    y los de la IA si su confianza es ≥ 0.6.
 * Nada de esto compara caras: solo agrega lo que ya está en cada foto.
 */

/** Confianza mínima para que un valor de un rasgo múltiple cuente en el combinado. */
export const C_MINIMA_MULTIPLE = 0.6;

const primeroMayorC = (vals: ValorRasgo[]): ValorRasgo =>
  vals.reduce((mejor, v) => (v.c > mejor.c ? v : mejor));

const confianzaMaxima = (vals: ValorRasgo[]): number =>
  vals.reduce((max, v) => Math.max(max, Number.isFinite(v.c) ? v.c : 0), 0);

function listaDe(v: string | string[]): string[] {
  return Array.isArray(v) ? v : v ? [v] : [];
}

function combinarRasgo(valores: ValorRasgo[], tipo: DefRasgo["tipo"]): ValorRasgo {
  const manuales = valores.filter((v) => v.src === "manual");

  if (tipo === "multiple") {
    // Cada foto aporta lo suyo: una corrección manual vale para SU foto y no
    // borra lo que la IA ve en las demás (cicatriz en una + tatuaje en otra).
    const usadas = valores.filter((v) => v.src === "manual" || v.c >= C_MINIMA_MULTIPLE);
    const union = [...new Set(usadas.flatMap((v) => listaDe(v.v)))];
    const c = usadas.length ? usadas.reduce((suma, v) => suma + v.c, 0) / usadas.length : confianzaMaxima(valores);
    return { v: union, c, src: manuales.length ? "manual" : "ia" };
  }

  if (manuales.length) {
    const elegido = primeroMayorC(manuales);
    return { v: elegido.v, c: elegido.c, src: "manual" };
  }

  const visibles = valores.filter((v) => typeof v.v === "string" && v.v !== NO_VISIBLE);
  if (visibles.length) {
    const elegido = primeroMayorC(visibles);
    return { v: elegido.v, c: elegido.c, src: "ia" };
  }
  return { v: NO_VISIBLE, c: confianzaMaxima(valores), src: "ia" };
}

/** Rasgos combinados de un sujeto a partir de los de sus fotos. */
export function combinarRasgos(fotos: RasgosFoto[], defs: DefRasgo[]): RasgosFoto {
  const salida: RasgosFoto = {};
  for (const def of defs) {
    const valores = fotos.map((f) => f?.[def.clave]).filter((v): v is ValorRasgo => !!v);
    if (!valores.length) continue; // ninguna foto trae este rasgo: no se inventa nada
    salida[def.clave] = combinarRasgo(valores, def.tipo);
  }
  return salida;
}

/** Texto legible de un valor combinado ("barba corta", "cicatriz, lunar visible"). */
export function textoValor(valor: ValorRasgo | undefined, etiqueta: (v: string) => string): string | null {
  const v = valor?.v;
  if (v == null) return null;
  const lista = listaDe(v).filter((x) => x !== NO_VISIBLE);
  return lista.length ? lista.map(etiqueta).join(", ") : null;
}
