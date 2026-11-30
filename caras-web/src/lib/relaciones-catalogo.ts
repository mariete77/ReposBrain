/**
 * Tipos de relación iniciales. El cliente puede añadir, renombrar o desactivar
 * tipos desde /rasgos; aquí solo van los que vienen de serie.
 *
 * Regla de la app: las relaciones las crea SIEMPRE el usuario a mano. Nada de
 * IA, nada de deducciones a partir de las fotos.
 */
export type DefTipoRelacion = { clave: string; nombre: string; orden: number };

export const TIPOS_RELACION_INICIALES: DefTipoRelacion[] = [
  { clave: "conocido", nombre: "Conocido", orden: 10 },
  { clave: "socio_companero", nombre: "Socio / compañero", orden: 20 },
  { clave: "familiar", nombre: "Familiar", orden: 30 },
  { clave: "consorte", nombre: "Consorte", orden: 40 },
];

/**
 * Relación no dirigida: el par se guarda siempre con el uuid menor primero,
 * comparando el texto, para que A–B y B–A sean la misma fila.
 */
export function ordenarPar(a: string, b: string): [string, string] {
  return a <= b ? [a, b] : [b, a];
}
