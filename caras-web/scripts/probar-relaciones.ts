/**
 * Pruebas de las reglas puras de las relaciones entre sujetos (fase 2).
 *   npx tsx scripts/probar-relaciones.ts
 */
import assert from "node:assert/strict";
import { normalizar } from "../src/lib/rasgos";
import { TIPOS_RELACION_INICIALES, ordenarPar } from "../src/lib/relaciones-catalogo";

let pruebas = 0;
function prueba(nombre: string, fn: () => void) {
  fn();
  pruebas++;
  console.log(`✓ ${nombre}`);
}

prueba("el par se guarda siempre con el uuid menor primero", () => {
  const a = "11111111-1111-1111-1111-111111111111";
  const b = "99999999-9999-9999-9999-999999999999";
  assert.deepEqual(ordenarPar(a, b), [a, b]);
  assert.deepEqual(ordenarPar(b, a), [a, b]);
});

prueba("A–B y B–A dan el mismo par (una sola relación, no dirigida)", () => {
  const a = "aaaaaaaa-0000-0000-0000-000000000000";
  const b = "bbbbbbbb-0000-0000-0000-000000000000";
  assert.equal(ordenarPar(a, b).join(), ordenarPar(b, a).join());
});

prueba("uuid iguales no se ordenan al revés (el check de BD los rechaza)", () => {
  const a = "cccccccc-cccc-cccc-cccc-cccccccccccc";
  assert.deepEqual(ordenarPar(a, a), [a, a]);
});

prueba("los tipos iniciales vienen en el orden pedido", () => {
  assert.deepEqual(
    TIPOS_RELACION_INICIALES.map((t) => t.clave),
    ["conocido", "socio_companero", "familiar", "consorte"],
  );
  assert.deepEqual(
    TIPOS_RELACION_INICIALES.map((t) => t.nombre),
    ["Conocido", "Socio / compañero", "Familiar", "Consorte"],
  );
  // Claves únicas y orden creciente (así salen en pantalla).
  assert.equal(new Set(TIPOS_RELACION_INICIALES.map((t) => t.clave)).size, TIPOS_RELACION_INICIALES.length);
  const ordenes = TIPOS_RELACION_INICIALES.map((t) => t.orden);
  assert.deepEqual(ordenes, [...ordenes].sort((x, y) => x - y));
});

prueba("la clave de un tipo nuevo sale normalizada", () => {
  assert.equal(normalizar("Socio / compañero"), "socio_companero");
  assert.equal(normalizar("  Vecino  "), "vecino");
  assert.equal(normalizar("Ex pareja"), "ex_pareja");
});

console.log(`\n${pruebas} pruebas OK`);
