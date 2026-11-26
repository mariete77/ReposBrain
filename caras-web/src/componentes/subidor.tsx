"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Item = { archivo: File; nombre: string; estado: "lista" | "subiendo" | "ok" | "error"; error?: string };

/** Reduce la foto en el navegador (máx. 2048 px, JPEG) para subir rápido y no pasar el límite. */
async function reducir(archivo: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return await new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("toBlob"))), "image/jpeg", 0.9));
  } catch {
    return archivo; // formatos que el navegador no abre (p. ej. HEIC): se envía tal cual y lo procesa el servidor
  }
}

function nombreSugerido(f: File, i: number, base: number) {
  const sinExt = f.name.replace(/\.[^.]+$/, "");
  return /^(img|dsc|pxl|photo|image|whatsapp)[\s_-]?\d*/i.test(sinExt) || sinExt.length > 60 ? `Foto ${base + i}` : sinExt;
}

export function Subidor({ proyectoId, totalActual }: { proyectoId: string; totalActual: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [encima, setEncima] = useState(false);

  function anadir(lista: FileList | null) {
    if (!lista) return;
    const nuevos = [...lista].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    setItems((prev) => [
      ...prev,
      ...nuevos.map((archivo, i) => ({ archivo, nombre: nombreSugerido(archivo, i, totalActual + prev.length + 1), estado: "lista" as const })),
    ]);
  }

  async function subir() {
    setSubiendo(true);
    for (let i = 0; i < items.length; i++) {
      if (items[i].estado === "ok") continue;
      setItems((p) => p.map((x, j) => (j === i ? { ...x, estado: "subiendo" } : x)));
      try {
        const fd = new FormData();
        fd.append("archivo", await reducir(items[i].archivo), "foto.jpg");
        fd.append("nombre", items[i].nombre);
        fd.append("proyecto", proyectoId);
        const r = await fetch("/api/subir", { method: "POST", body: fd });
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `Error ${r.status}`);
        setItems((p) => p.map((x, j) => (j === i ? { ...x, estado: "ok" } : x)));
      } catch (e) {
        setItems((p) => p.map((x, j) => (j === i ? { ...x, estado: "error", error: (e as Error).message } : x)));
      }
    }
    setSubiendo(false);
    router.refresh();
    setItems((p) => p.filter((x) => x.estado !== "ok"));
  }

  return (
    <div className="tarjeta p-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => { e.preventDefault(); setEncima(false); anadir(e.dataTransfer.files); }}
        className={`rounded-lg border-2 border-dashed p-6 text-center transition ${encima ? "border-acento bg-acento/5" : "border-borde"}`}
      >
        <p className="text-sm">Arrastra fotos aquí o</p>
        <button type="button" className="boton-sec mt-2" onClick={() => input.current?.click()}>Elegir fotos</button>
        <input ref={input} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => { anadir(e.target.files); e.target.value = ""; }} />
        <p className="mt-2 text-xs text-suave">Se quitan los datos de ubicación y de la cámara al guardarlas.</p>
      </div>

      {items.length > 0 && (
        <div className="mt-4 space-y-2">
          {items.map((it, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className="campo" value={it.nombre} disabled={subiendo} aria-label="Nombre de la foto"
                onChange={(e) => setItems((p) => p.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))} />
              <span className="w-28 shrink-0 text-xs text-suave">
                {it.estado === "lista" && it.archivo.name.slice(0, 18)}
                {it.estado === "subiendo" && "Subiendo…"}
                {it.estado === "ok" && "✓ Subida"}
                {it.estado === "error" && <span className="text-peligro">{it.error}</span>}
              </span>
              {!subiendo && (
                <button type="button" className="text-suave" aria-label="Quitar" onClick={() => setItems((p) => p.filter((_, j) => j !== i))}>✕</button>
              )}
            </div>
          ))}
          <button type="button" className="boton w-full" disabled={subiendo} onClick={subir}>
            {subiendo ? "Subiendo…" : `Subir ${items.length} foto${items.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}
    </div>
  );
}
