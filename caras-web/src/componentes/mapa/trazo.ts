import rough from "roughjs";
import type { Options, PathInfo } from "roughjs/bin/core";

/**
 * Trazo a mano con roughjs, sin tocar el DOM: se genera el `d` de los paths y
 * los pinta React dentro de un <svg>. Con `seed` fijo el dibujo es siempre el
 * mismo, así que no tiembla en cada render.
 */
const generador = rough.generator();

export type Trazo = Pick<PathInfo, "d" | "stroke" | "strokeWidth" | "fill">;

const BASE: Options = {
  stroke: "currentColor",
  strokeWidth: 1.6,
  roughness: 1.1,
  bowing: 0.9,
  disableMultiStroke: false,
  preserveVertices: true,
};

/** Borde dibujado a mano de una tarjeta de w×h. */
export function trazoRect(w: number, h: number, seed: number, opciones: Options = {}): Trazo[] {
  const margen = 1;
  return generador.toPaths(
    generador.rectangle(margen, margen, w - margen * 2, h - margen * 2, { ...BASE, seed, ...opciones }),
  );
}

/** Línea (o polilínea) dibujada a mano entre varios puntos. */
export function trazoLinea(puntos: [number, number][], seed: number, opciones: Options = {}): Trazo[] {
  return generador.toPaths(
    generador.linearPath(
      puntos.map(([x, y]) => [x, y] as [number, number]),
      { ...BASE, seed, ...opciones },
    ),
  );
}
