"use client";

import { useRef } from "react";

/** 6 casillas para el código. Avanza solo, admite pegar el código entero y borrar hacia atrás. */
export function CodigoOtp({ valor, onCambio, deshabilitado }: { valor: string; onCambio: (v: string) => void; deshabilitado?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digitos = Array.from({ length: 6 }, (_, i) => valor[i] ?? "");

  function poner(i: number, texto: string) {
    const limpio = texto.replace(/\D/g, "");
    if (!limpio) return;
    const nuevo = (valor.slice(0, i) + limpio).slice(0, 6);
    onCambio(nuevo);
    refs.current[Math.min(nuevo.length, 5)]?.focus();
  }

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="Código de 6 dígitos">
      {digitos.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={d}
          disabled={deshabilitado}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          aria-label={`Dígito ${i + 1}`}
          maxLength={i === 0 ? 6 : 1}
          className="titulo-display aspect-[4/5] w-full min-w-0 rounded-xl border border-borde bg-superficie text-center text-2xl outline-none transition focus:border-acento focus:ring-4 focus:ring-acento/15 sm:text-3xl"
          onChange={(e) => poner(i, e.target.value)}
          onPaste={(e) => { e.preventDefault(); poner(0, e.clipboardData.getData("text")); }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              const hasta = d ? i : Math.max(0, i - 1);
              onCambio(valor.slice(0, hasta));
              refs.current[hasta]?.focus();
            } else if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}
