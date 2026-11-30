/**
 * Datos que la página del mapa pasa al lienzo (todo serializable).
 * Las relaciones las crea siempre el usuario: aquí no hay nada deducido.
 */
import type { Edge, Node } from "@xyflow/react";

export type SujetoMapa = {
  id: string;
  nombre: string;
  /** Todas sus fotos, en orden; la primera es la que se ve en la tarjeta. */
  fotos: string[];
  /** Posición guardada en el mapa; null = todavía sin colocar. */
  x: number | null;
  y: number | null;
};

export type TipoMapa = {
  id: number;
  nombre: string;
  activo: boolean;
  /** Índice de la paleta (0-5) → variable --mapa-tipo-N. */
  color: number;
};

export type RelacionMapa = {
  id: string;
  a: string;
  b: string;
  tipoId: number;
  tipo: string;
  tipoActivo: boolean;
  nota: string | null;
  color: number;
};

/** Datos de un nodo del lienzo. */
export type DatosNodo = {
  nombre: string;
  fotoId: string | null;
  totalFotos: number;
};

/** Datos de una arista. */
export type DatosArista = {
  tipo: string;
  nota: string | null;
  /** Color CSS del trazo (var(--mapa-tipo-N)). */
  color: string;
};

/** Nodo y arista tal y como los entiende React Flow en este mapa. */
export type NodoMapa = Node<DatosNodo, "sujeto">;
export type AristaMapa = Edge<DatosArista, "relacion">;
