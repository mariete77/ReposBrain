/**
 * Pruebas de las reglas puras del mapa de relaciones (fase 3).
 *   npx tsx scripts/probar-mapa.ts
 */
import assert from "node:assert/strict";
import { colorDeTipo, distribuir, rotacion, seSolapan, semilla, ANCHO_NODO, ALTO_NODO } from "../src/lib/mapa";

let pruebas = 0;
function prueba(nombre: string, fn: () => void) {
  fn();
  pruebas++;
  console.log(`✓ ${nombre}`);
}

const uuid = (n: number) => `${String(n).padStart(8, "0")}-0000-0000-0000-000000000000`;

prueba("la semilla es estable y reparte (mismo texto → mismo número)", () => {
  assert.equal(semilla("abc"), semilla("abc"));
  assert.notEqual(semilla("abc"), semilla("abd"));
  const valores = new Set(Array.from({ length: 200 }, (_, i) => semilla(uuid(i))));
  assert.equal(valores.size, 200, "sin colisiones en 200 uuids");
});

prueba("el giro de cada tarjeta queda entre −1,5° y 1,5° y no cambia", () => {
  for (let i = 0; i < 50; i++) {
    const g = rotacion(uuid(i));
    assert.ok(g >= -1.5 && g <= 1.5, `giro fuera de rango: ${g}`);
    assert.equal(g, rotacion(uuid(i)));
  }
});

prueba("los colores de tipo dan la vuelta a la paleta de seis", () => {
  assert.equal(colorDeTipo(0), "var(--mapa-tipo-1)");
  assert.equal(colorDeTipo(5), "var(--mapa-tipo-6)");
  assert.equal(colorDeTipo(6), "var(--mapa-tipo-1)");
  assert.equal(colorDeTipo(-1), "var(--mapa-tipo-6)");
});

prueba("los sujetos sin posición caen en espiral sin solaparse", () => {
  const sitio = distribuir(Array.from({ length: 9 }, (_, i) => ({ id: uuid(i), x: null, y: null })));
  assert.equal(sitio.size, 9);
  const puntos = [...sitio.values()];
  for (let i = 0; i < puntos.length; i++) {
    assert.ok(Number.isFinite(puntos[i].x) && Number.isFinite(puntos[i].y));
    for (let j = i + 1; j < puntos.length; j++) {
      assert.ok(!seSolapan(puntos[i], puntos[j]), `se solapan ${i} y ${j}`);
    }
  }
});

prueba("respeta las posiciones ya guardadas", () => {
  const fija = { id: uuid(1), x: 120, y: -40 };
  const sitio = distribuir([fija, { id: uuid(2), x: null, y: null }, { id: uuid(3), x: null, y: null }]);
  assert.deepEqual(sitio.get(fija.id), { x: 120, y: -40 });
  const libre = sitio.get(uuid(2))!;
  assert.ok(!seSolapan(libre, { x: 120, y: -40 }), "la tarjeta nueva no se sube encima de la colocada");
});

prueba("el reparto es determinista: mismos datos, mismo dibujo", () => {
  const entrada = Array.from({ length: 6 }, (_, i) => ({ id: uuid(i), x: null, y: null }));
  const a = distribuir(entrada);
  const b = distribuir(entrada);
  for (const [id, p] of a) assert.deepEqual(b.get(id), p);
});

prueba("el tamaño de la tarjeta coincide con el del nodo en pantalla", () => {
  // El nodo mide 156×200; si cambia, se cambia en un solo sitio (lib/mapa).
  assert.equal(ANCHO_NODO, 156);
  assert.equal(ALTO_NODO, 200);
});

console.log(`\n${pruebas} pruebas OK`);
