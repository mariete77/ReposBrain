"use client";

import { createContext } from "react";

/**
 * Acciones que los nodos y aristas del mapa piden al lienzo. Van por contexto
 * para que los componentes de React Flow no tengan que re-renderizarse cada
 * vez que cambia una posición.
 */
export type AccionesMapa = {
  /** Sujeto que hay que centrar y resaltar (?foco=) o null. */
  foco: string | null;
  abrirFotos: (sujetoId: string) => void;
  irAFicha: (sujetoId: string) => void;
  abrirArista: (relacionId: string) => void;
  /** Relación que ya está abierta en el panel, para marcarla. */
  aristaAbierta: string | null;
};

const sinNada = () => {};

export const CtxMapa = createContext<AccionesMapa>({
  foco: null,
  abrirFotos: sinNada,
  irAFicha: sinNada,
  abrirArista: sinNada,
  aristaAbierta: null,
});
