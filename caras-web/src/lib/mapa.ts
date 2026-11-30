/**
 * Reglas puras del mapa de relaciones (fase 3). Sin React y sin BD: las usa el
 * componente cliente y las prueba scripts/probar-mapa.ts.
 *
 * El mapa lo dibuja el usuario: aquí solo hay matemáticas de colocación,
 * colores por tipo y valores estables (semilla, rotación) para que el trazo a
 * mano no "tiemble" entre renders.
 */

/** Tamaño fijo de la tarjeta de un sujeto, en coordenadas del lienzo. */
export const ANCHO_NODO = 156;
export const ALTO_NODO = 200;

/** Hueco mínimo entre tarjetas para que no se pisen. */
const HUECO_X = 28;
const HUECO_Y = 32;

/** Separación base de la espiral en la que caen los sujetos sin colocar. */
const PASO_ESPIRAL = 190;

/** Cuántos colores tiene la paleta de tipos (variables --mapa-tipo-1..6). */
export const N_COLORES = 6;

export type Posicion = { x: number; y: number };
export type Colocable = { id: string; x: number | null; y: number | null };

/** Hash FNV-1a de 32 bits: mismo texto → mismo número, siempre. */
export function semilla(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Rotación estable de la tarjeta, entre −1.5° y 1.5°. */
export function rotacion(id: string): number {
  const r = semilla(`${id}:giro`) / 0xffffffff; // 0..1
  return Math.round((r * 3 - 1.5) * 100) / 100;
}

/**
 * Color del trazo de un tipo de relación. La paleta son seis variables CSS
 * derivadas de los tokens, así que funciona en claro y en oscuro.
 */
export function colorDeTipo(indice: number): string {
  const n = ((Math.trunc(indice) % N_COLORES) + N_COLORES) % N_COLORES;
  return `var(--mapa-tipo-${n + 1})`;
}

/**
 * Coloca en una espiral (ángulo áureo) los sujetos que todavía no tienen
 * posición y separa los que se solapen. Los que ya estaban colocados no se
 * mueven; los demás se apartan de ellos. Es determinista: mismos datos, mismo
 * dibujo.
 */
export function distribuir(colocables: Colocable[]): Map<string, Posicion> {
  const fijas = colocables.filter((c) => Number.isFinite(c.x) && Number.isFinite(c.y));
  const libres = colocables.filter((c) => !(Number.isFinite(c.x) && Number.isFinite(c.y)));

  const salida = new Map<string, Posicion>();
  for (const c of fijas) salida.set(c.id, { x: c.x as number, y: c.y as number });

  // Espiral de ángulo áureo alrededor del origen. El origen es el centro de la
  // primera tarjeta, así que se descuenta medio nodo.
  const angulo = 2.399963229728653; // 137.5°
  const nuevas = new Map<string, Posicion>();
  libres.forEach((c, i) => {
    const r = PASO_ESPIRAL * Math.sqrt(i);
    const a = i * angulo;
    nuevas.set(c.id, { x: Math.cos(a) * r - ANCHO_NODO / 2, y: Math.sin(a) * r - ALTO_NODO / 2 });
  });

  // Relajación sencilla: aparta los pares que se solapan moviendo solo los que
  // no ha colocado el usuario.
  const ids = [...nuevas.keys()];
  for (let vuelta = 0; vuelta < 12; vuelta++) {
    let choques = 0;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = nuevas.get(ids[i]) as Posicion;
        const b = nuevas.get(ids[j]) as Posicion;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const sx = ANCHO_NODO + HUECO_X - Math.abs(dx);
        const sy = ALTO_NODO + HUECO_Y - Math.abs(dy);
        if (sx <= 0 || sy <= 0) continue; // no se tocan
        choques++;
        if (sx < sy) {
          const signo = dx === 0 ? (semilla(ids[i] + ids[j]) % 2 ? 1 : -1) : Math.sign(dx);
          a.x -= (signo * sx) / 2;
          b.x += (signo * sx) / 2;
        } else {
          const signo = dy === 0 ? (semilla(ids[j] + ids[i]) % 2 ? 1 : -1) : Math.sign(dy);
          a.y -= (signo * sy) / 2;
          b.y += (signo * sy) / 2;
        }
      }
    }
    // Y que no se suban encima de las tarjetas que ya tenían sitio.
    for (const id of ids) {
      const a = nuevas.get(id) as Posicion;
      for (const c of fijas) {
        const b = salida.get(c.id) as Posicion;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const sx = ANCHO_NODO + HUECO_X - Math.abs(dx);
        const sy = ALTO_NODO + HUECO_Y - Math.abs(dy);
        if (sx <= 0 || sy <= 0) continue;
        choques++;
        if (sx < sy) a.x -= Math.sign(dx || 1) * sx;
        else a.y -= Math.sign(dy || 1) * sy;
      }
    }
    if (!choques) break;
  }

  for (const [id, p] of nuevas) salida.set(id, p);
  return salida;
}

/** ¿Se solapan dos tarjetas? (para las pruebas y el propio reparto) */
export function seSolapan(a: Posicion, b: Posicion): boolean {
  return (
    Math.abs(b.x - a.x) < ANCHO_NODO + HUECO_X - 0.5 && Math.abs(b.y - a.y) < ALTO_NODO + HUECO_Y - 0.5
  );
}

/**
 * Punto medio por el que pasa la etiqueta de una arista, desplazado un poco
 * para no quedar justo encima de la línea.
 */
export function puntoEtiqueta(a: Posicion, b: Posicion): Posicion {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
