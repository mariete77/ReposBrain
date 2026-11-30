/**
 * Pruebas de las reglas de combinación de rasgos de un sujeto (función pura).
 *   npx tsx scripts/probar-combinar.ts
 */
import assert from "node:assert/strict";
import { combinarRasgos } from "../src/lib/combinar";
import type { DefRasgo } from "../src/lib/rasgos";

const defs: DefRasgo[] = [
  { clave: "vello_facial", nombre: "Vello facial", tipo: "opciones", opciones: ["ninguno", "barba_corta", "barba_larga"] },
  { clave: "pecas", nombre: "Pecas", tipo: "si_no", opciones: [] },
  { clave: "marcas", nombre: "Marcas", tipo: "multiple", opciones: ["cicatriz", "tatuaje", "lunar_visible"] },
];

let pruebas = 0;
function prueba(nombre: string, fn: () => void) {
  fn();
  pruebas++;
  console.log(`✓ ${nombre}`);
}

/* ── opciones: gana el valor visible de mayor confianza ── */
prueba("opciones: gana el valor visible de mayor confianza", () => {
  const r = combinarRasgos(
    [
      { vello_facial: { v: "barba_corta", c: 0.7, src: "ia" } },
      { vello_facial: { v: "barba_larga", c: 0.9, src: "ia" } },
    ],
    defs,
  );
  assert.deepEqual(r.vello_facial, { v: "barba_larga", c: 0.9, src: "ia" });
});

prueba("opciones: no_visible se ignora si otra foto ve un valor", () => {
  const r = combinarRasgos(
    [
      { vello_facial: { v: "no_visible", c: 0.95, src: "ia" } },
      { vello_facial: { v: "barba_corta", c: 0.4, src: "ia" } },
    ],
    defs,
  );
  assert.deepEqual(r.vello_facial, { v: "barba_corta", c: 0.4, src: "ia" });
});

prueba("opciones: si todas son no_visible, queda no_visible con la mayor c", () => {
  const r = combinarRasgos(
    [
      { vello_facial: { v: "no_visible", c: 0.6, src: "ia" } },
      { vello_facial: { v: "no_visible", c: 0.8, src: "ia" } },
    ],
    defs,
  );
  assert.deepEqual(r.vello_facial, { v: "no_visible", c: 0.8, src: "ia" });
});

prueba("opciones: una sola foto no_visible da c 0 si no hay confianza", () => {
  const r = combinarRasgos([{ vello_facial: { v: "no_visible", c: 0, src: "ia" } }], defs);
  assert.deepEqual(r.vello_facial, { v: "no_visible", c: 0, src: "ia" });
});

prueba("rasgo que no trae ninguna foto: no aparece en el combinado", () => {
  const r = combinarRasgos([{ pecas: { v: "si", c: 0.9, src: "ia" } }], defs);
  assert.equal("vello_facial" in r, false);
  assert.equal("marcas" in r, false);
  assert.deepEqual(r.pecas, { v: "si", c: 0.9, src: "ia" });
});

/* ── lo manual manda ── */
prueba("manual gana sobre ia aunque la ia tenga más confianza", () => {
  const r = combinarRasgos(
    [
      { vello_facial: { v: "barba_larga", c: 0.95, src: "ia" } },
      { vello_facial: { v: "bigote", c: 0.3, src: "manual" } },
    ],
    defs,
  );
  assert.deepEqual(r.vello_facial, { v: "bigote", c: 0.3, src: "manual" });
});

prueba("entre varios manuales gana el de mayor c", () => {
  const r = combinarRasgos(
    [
      { pecas: { v: "si", c: 0.4, src: "manual" } },
      { pecas: { v: "no", c: 0.9, src: "manual" } },
    ],
    defs,
  );
  assert.deepEqual(r.pecas, { v: "no", c: 0.9, src: "manual" });
});

prueba("empate de manuales: gana el primero", () => {
  const r = combinarRasgos(
    [
      { pecas: { v: "si", c: 1, src: "manual" } },
      { pecas: { v: "no", c: 1, src: "manual" } },
    ],
    defs,
  );
  assert.deepEqual(r.pecas, { v: "si", c: 1, src: "manual" });
});

prueba("empate de ia: gana el primero", () => {
  const r = combinarRasgos(
    [
      { vello_facial: { v: "ninguno", c: 0.5, src: "ia" } },
      { vello_facial: { v: "barba_corta", c: 0.5, src: "ia" } },
    ],
    defs,
  );
  assert.deepEqual(r.vello_facial, { v: "ninguno", c: 0.5, src: "ia" });
});

/* ── múltiples ── */
prueba("multiple: une los valores con c >= 0,6 y promedia su confianza", () => {
  const r = combinarRasgos(
    [
      { marcas: { v: ["cicatriz", "lunar_visible"], c: 0.8, src: "ia" } },
      { marcas: { v: ["tatuaje"], c: 0.6, src: "ia" } },
      { marcas: { v: ["tatuaje"], c: 0.5, src: "ia" } }, // se queda fuera
    ],
    defs,
  );
  assert.deepEqual(r.marcas, { v: ["cicatriz", "lunar_visible", "tatuaje"], c: 0.7, src: "ia" });
});

prueba("multiple: sin valores por encima del umbral → lista vacía y la mayor c vista", () => {
  const r = combinarRasgos(
    [
      { marcas: { v: ["cicatriz"], c: 0.3, src: "ia" } },
      { marcas: { v: [], c: 0.55, src: "ia" } },
    ],
    defs,
  );
  assert.deepEqual(r.marcas, { v: [], c: 0.55, src: "ia" });
});

prueba("multiple: lo manual se suma a lo que la IA ve en otras fotos", () => {
  const r = combinarRasgos(
    [
      { marcas: { v: ["tatuaje"], c: 0.9, src: "ia" } },
      { marcas: { v: ["cicatriz"], c: 1, src: "manual" } },
      { marcas: { v: ["lunar_visible"], c: 0.4, src: "ia" } }, // por debajo del umbral
    ],
    defs,
  );
  assert.deepEqual(r.marcas, { v: ["tatuaje", "cicatriz"], c: 0.95, src: "manual" });
});

prueba("sin fotos: combinado vacío", () => {
  assert.deepEqual(combinarRasgos([], defs), {});
});

console.log(`\n${pruebas} pruebas correctas`);
